-- ============================================================================
-- Migration: 010d_test001_fixes.sql
-- Fixes found in the first browser test (Test_001):
--   B4  overpayment / cash customer must pay in full (rejected inside the RPC)
--   B5  duplicated opening-stock journal entries (opening stock is now idempotent)
--   B6  opening entries numbered from document_sequences instead of timestamps
-- Idempotent: safe to re-run. Requires 010 and 010c to be applied first.
-- ============================================================================

DO $$
BEGIN
    IF to_regprocedure('public._set_item_opening_stock_core(uuid, uuid, numeric, numeric, uuid, text)') IS NULL THEN
        RAISE EXCEPTION 'شغّل 010c أولاً (الدالة _set_item_opening_stock_core غير موجودة)';
    END IF;
    IF to_regprocedure('public._save_invoice_core(jsonb)') IS NULL THEN
        RAISE EXCEPTION 'شغّل 010 أولاً (الدالة _save_invoice_core غير موجودة)';
    END IF;
END;
$$;

-- ----------------------------------------------------------------------------
-- 1. OPENING STOCK: idempotent, standard items only, locked after any movement
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._set_item_opening_stock_core(
    p_company_id uuid,
    p_item_id uuid,
    p_qty numeric,
    p_unit_cost numeric,
    p_warehouse_id uuid DEFAULT NULL,
    p_bin_location text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id uuid := auth.uid();
    v_item public.items%ROWTYPE;
    v_wh_id uuid := p_warehouse_id;
    v_inv_acc uuid;
    v_eq_acc uuid;
    v_entry_id uuid;
    v_total numeric(14, 2);
BEGIN
    IF NOT public.has_company_role(p_company_id, ARRAY['owner', 'admin', 'accountant']) THEN
        RAISE EXCEPTION 'Unauthorized';
    END IF;
    IF p_qty < 0 OR p_unit_cost < 0 THEN
        RAISE EXCEPTION 'Quantity and cost must be non-negative';
    END IF;

    SELECT * INTO v_item
    FROM public.items
    WHERE id = p_item_id AND company_id = p_company_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Item not found';
    END IF;
    IF v_item.item_type = 'bundle' THEN
        RAISE EXCEPTION 'الطقم لا يملك رصيداً افتتاحياً؛ رصيده يُحسب تلقائياً من مكوناته';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.stock_movements
        WHERE company_id = p_company_id
          AND item_id = p_item_id
          AND movement_type <> 'opening'
    ) THEN
        RAISE EXCEPTION 'لا يمكن تعديل الرصيد الافتتاحي بعد وجود حركات على الصنف؛ استخدم التسويات المخزنية';
    END IF;

    IF v_wh_id IS NULL THEN
        SELECT id INTO v_wh_id
        FROM public.warehouses
        WHERE company_id = p_company_id
        ORDER BY is_default DESC, created_at ASC
        LIMIT 1;
    END IF;

    -- Reset any previous opening effect for this item (no other movements exist)
    DELETE FROM public.journal_entries
    WHERE company_id = p_company_id
      AND source_type = 'opening_stock'
      AND source_id = p_item_id;

    DELETE FROM public.stock_movements
    WHERE company_id = p_company_id
      AND item_id = p_item_id
      AND movement_type = 'opening';

    DELETE FROM public.item_warehouse_stock
    WHERE company_id = p_company_id AND item_id = p_item_id;

    UPDATE public.items
    SET current_stock = p_qty,
        avg_cost = p_unit_cost,
        purchase_price = CASE WHEN p_unit_cost > 0 THEN p_unit_cost ELSE purchase_price END,
        default_warehouse_id = COALESCE(v_wh_id, default_warehouse_id),
        bin_location = COALESCE(NULLIF(trim(p_bin_location), ''), bin_location),
        updated_at = now()
    WHERE id = p_item_id AND company_id = p_company_id;

    IF v_wh_id IS NOT NULL THEN
        INSERT INTO public.item_warehouse_stock (company_id, item_id, warehouse_id, current_stock, bin_location)
        VALUES (p_company_id, p_item_id, v_wh_id, p_qty, NULLIF(trim(p_bin_location), ''));
    END IF;

    IF p_qty > 0 THEN
        INSERT INTO public.stock_movements (
            company_id, item_id, warehouse_id, movement_type, qty_in, qty_out, unit_cost, notes, created_by
        )
        VALUES (
            p_company_id, p_item_id, v_wh_id, 'opening', p_qty, 0, p_unit_cost, 'رصيد افتتاحي للمخزون', v_user_id
        );
    END IF;

    v_total := ROUND(p_qty * p_unit_cost, 2);
    IF v_total > 0 THEN
        SELECT id INTO v_inv_acc FROM public.accounts
        WHERE company_id = p_company_id AND system_key = 'inventory' LIMIT 1;
        SELECT id INTO v_eq_acc FROM public.accounts
        WHERE company_id = p_company_id AND system_key = 'opening_equity' LIMIT 1;

        IF v_inv_acc IS NULL OR v_eq_acc IS NULL THEN
            RAISE EXCEPTION 'Required system accounts are missing';
        END IF;

        INSERT INTO public.journal_entries (company_id, entry_no, source_type, source_id, description, created_by)
        VALUES (
            p_company_id,
            public.get_next_document_number(p_company_id, 'journal_opening_stock', 'OPN-STK'),
            'opening_stock',
            p_item_id,
            'رصيد افتتاحي للصنف: ' || v_item.name_ar,
            v_user_id
        )
        RETURNING id INTO v_entry_id;

        INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
        VALUES
            (p_company_id, v_entry_id, v_inv_acc, v_total, 0, 'مخزون أول المدة - ' || v_item.name_ar),
            (p_company_id, v_entry_id, v_eq_acc, 0, v_total, 'مقابل أرصدة افتتاحية');
    END IF;
END;
$$;

REVOKE ALL ON FUNCTION public._set_item_opening_stock_core(uuid, uuid, numeric, numeric, uuid, text)
    FROM PUBLIC, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 2. INVOICE WRAPPER: reject overpayment & partial payment for cash customers
--    (the exception rolls back the whole transaction, including the core work)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.save_invoice_rpc(p_payload jsonb)
RETURNS public.invoices
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_company uuid := NULLIF(p_payload->>'company_id', '')::uuid;
    v_type text := p_payload->>'invoice_type';
    v_invoice_id uuid := NULLIF(p_payload->>'invoice_id', '')::uuid;
    v_payload jsonb := p_payload;
    v_line jsonb;
    v_inv public.invoices;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;
    IF v_company IS NULL
       OR NOT public.has_company_role(v_company, ARRAY['owner', 'admin', 'accountant', 'cashier']) THEN
        RAISE EXCEPTION 'Unauthorized';
    END IF;
    IF v_type IS NULL OR v_type NOT IN (
        'sale', 'sale_return', 'quote', 'purchase', 'purchase_return', 'purchase_order'
    ) THEN
        RAISE EXCEPTION 'Invalid invoice type';
    END IF;

    PERFORM public._assert_company_ref('invoices', v_invoice_id, v_company);
    PERFORM public._assert_company_ref('contacts', NULLIF(p_payload->>'contact_id', '')::uuid, v_company);
    PERFORM public._assert_company_ref('contacts', NULLIF(p_payload->>'broker_contact_id', '')::uuid, v_company);
    PERFORM public._assert_company_ref('warehouses', NULLIF(p_payload->>'warehouse_id', '')::uuid, v_company);
    PERFORM public._assert_company_ref('safes', NULLIF(p_payload->>'safe_id', '')::uuid, v_company);
    PERFORM public._assert_company_ref('sales_reps', NULLIF(p_payload->>'sales_rep_id', '')::uuid, v_company);

    FOR v_line IN SELECT * FROM jsonb_array_elements(COALESCE(p_payload->'items', '[]'::jsonb))
    LOOP
        PERFORM public._assert_company_ref('items', NULLIF(v_line->>'item_id', '')::uuid, v_company);
        PERFORM public._assert_company_ref('units', NULLIF(v_line->>'unit_id', '')::uuid, v_company);
        PERFORM public._assert_company_ref('tax_rates', NULLIF(v_line->>'tax_rate_id', '')::uuid, v_company);
    END LOOP;

    IF v_invoice_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM public.invoices
        WHERE id = v_invoice_id AND company_id = v_company AND invoice_type = v_type
    ) THEN
        RAISE EXCEPTION 'Invoice type cannot be changed';
    END IF;

    -- Temporary: WHT on returns is not modelled yet (handled with invoice engine v2)
    IF v_type IN ('sale_return', 'purchase_return') THEN
        v_payload := jsonb_set(v_payload, '{wht_rate}', '0'::jsonb);
    END IF;

    v_inv := public._save_invoice_core(v_payload);

    IF v_inv.status = 'posted' AND v_type NOT IN ('quote', 'purchase_order') THEN
        IF v_inv.remaining_amount < 0 THEN
            RAISE EXCEPTION 'المدفوع أكبر من إجمالي الفاتورة؛ سجّل الزيادة بسند قبض أو دفع منفصل';
        END IF;
        IF v_inv.contact_id IS NULL AND v_inv.remaining_amount <> 0 THEN
            RAISE EXCEPTION 'الفاتورة النقدية المباشرة يجب أن تُسدَّد بالكامل (المدفوع = الإجمالي)';
        END IF;
    END IF;

    RETURN v_inv;
END;
$$;

REVOKE ALL ON FUNCTION public.save_invoice_rpc(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_invoice_rpc(jsonb) TO authenticated;
