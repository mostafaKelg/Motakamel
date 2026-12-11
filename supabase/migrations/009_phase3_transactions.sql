-- ============================================================================
-- Al Motkamel (البرنامج المحاسبي المتكامل SaaS)
-- Migration: 009_phase3_transactions.sql
-- Phase 3: Invoices, Cash Vouchers, Sequences, Audit Logs, Tax & Costing RPCs
-- ============================================================================

-- 1. DOCUMENT SEQUENCES (Independent per-company numbering)
CREATE TABLE IF NOT EXISTS public.document_sequences (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    doc_type text NOT NULL,
    prefix text NOT NULL,
    next_number integer NOT NULL DEFAULT 1 CHECK (next_number >= 1),
    UNIQUE (company_id, doc_type)
);

ALTER TABLE public.document_sequences ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.get_next_document_number(
    p_company_id uuid,
    p_doc_type text,
    p_default_prefix text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_num integer;
    v_prefix text;
BEGIN
    INSERT INTO public.document_sequences (company_id, doc_type, prefix, next_number)
    VALUES (p_company_id, p_doc_type, p_default_prefix, 2)
    ON CONFLICT (company_id, doc_type) DO UPDATE
    SET next_number = public.document_sequences.next_number + 1
    RETURNING next_number - 1, prefix INTO v_num, v_prefix;

    RETURN v_prefix || '-' || lpad(v_num::text, 4, '0');
END;
$$;

-- 2. AUDIT LOGS (Tracking posted invoice edits & sensitive actions)
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    table_name text NOT NULL,
    record_id uuid NOT NULL,
    action text NOT NULL,
    old_data jsonb,
    new_data jsonb,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_company ON public.audit_logs(company_id, created_at DESC);
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- 3. INVOICES & INVOICE ITEMS
CREATE TABLE IF NOT EXISTS public.invoices (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    invoice_no text NOT NULL,
    invoice_type text NOT NULL CHECK (
        invoice_type IN ('sale', 'sale_return', 'quote', 'purchase', 'purchase_return', 'purchase_order')
    ),
    status text NOT NULL DEFAULT 'posted' CHECK (status IN ('draft', 'posted')),
    invoice_date date NOT NULL DEFAULT CURRENT_DATE,
    contact_id uuid REFERENCES public.contacts(id) ON DELETE RESTRICT,
    warehouse_id uuid REFERENCES public.warehouses(id) ON DELETE RESTRICT,
    safe_id uuid REFERENCES public.safes(id) ON DELETE RESTRICT,
    sales_rep_id uuid REFERENCES public.sales_reps(id) ON DELETE SET NULL,
    broker_contact_id uuid REFERENCES public.contacts(id) ON DELETE SET NULL,
    tax_mode text NOT NULL DEFAULT 'exclusive' CHECK (tax_mode IN ('exclusive', 'inclusive')),
    subtotal numeric(14, 2) NOT NULL DEFAULT 0,
    discount_amount numeric(14, 2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
    extra_amount numeric(14, 2) NOT NULL DEFAULT 0 CHECK (extra_amount >= 0),
    tax_amount numeric(14, 2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
    wht_rate numeric(6, 3) NOT NULL DEFAULT 0 CHECK (wht_rate >= 0 AND wht_rate <= 100),
    wht_amount numeric(14, 2) NOT NULL DEFAULT 0 CHECK (wht_amount >= 0),
    total_amount numeric(14, 2) NOT NULL DEFAULT 0,
    paid_amount numeric(14, 2) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
    remaining_amount numeric(14, 2) NOT NULL DEFAULT 0,
    notes text,
    created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (company_id, invoice_no)
);

CREATE INDEX IF NOT EXISTS idx_invoices_company_type_date
    ON public.invoices(company_id, invoice_type, invoice_date DESC);
CREATE INDEX IF NOT EXISTS idx_invoices_contact ON public.invoices(company_id, contact_id);
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_invoices_updated_at
    BEFORE UPDATE ON public.invoices
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE IF NOT EXISTS public.invoice_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    invoice_id uuid NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
    item_id uuid NOT NULL REFERENCES public.items(id) ON DELETE RESTRICT,
    unit_id uuid REFERENCES public.units(id) ON DELETE SET NULL,
    qty numeric(14, 3) NOT NULL CHECK (qty > 0),
    unit_price numeric(14, 2) NOT NULL CHECK (unit_price >= 0),
    discount_amount numeric(14, 2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
    tax_rate_id uuid REFERENCES public.tax_rates(id) ON DELETE SET NULL,
    tax_rate numeric(6, 3) NOT NULL DEFAULT 0,
    tax_amount numeric(14, 2) NOT NULL DEFAULT 0,
    line_total numeric(14, 2) NOT NULL DEFAULT 0,
    cost_price numeric(14, 4) NOT NULL DEFAULT 0,
    sort_order integer NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_invoice_items_invoice ON public.invoice_items(invoice_id);
ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;

-- 4. CASH TRANSACTIONS (Receipts, Payments, Expenses, Revenues, Transfers)
CREATE TABLE IF NOT EXISTS public.cash_transactions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    voucher_no text NOT NULL,
    voucher_type text NOT NULL CHECK (
        voucher_type IN ('receipt', 'payment', 'expense', 'revenue', 'transfer')
    ),
    voucher_date date NOT NULL DEFAULT CURRENT_DATE,
    safe_id uuid NOT NULL REFERENCES public.safes(id) ON DELETE RESTRICT,
    target_safe_id uuid REFERENCES public.safes(id) ON DELETE RESTRICT,
    contact_id uuid REFERENCES public.contacts(id) ON DELETE RESTRICT,
    expense_category_id uuid REFERENCES public.expense_categories(id) ON DELETE RESTRICT,
    revenue_category_id uuid REFERENCES public.revenue_categories(id) ON DELETE RESTRICT,
    invoice_id uuid REFERENCES public.invoices(id) ON DELETE SET NULL,
    amount numeric(14, 2) NOT NULL CHECK (amount > 0),
    discount_amount numeric(14, 2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
    notes text,
    created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (company_id, voucher_no)
);

CREATE INDEX IF NOT EXISTS idx_cash_tx_company_date
    ON public.cash_transactions(company_id, voucher_date DESC);
ALTER TABLE public.cash_transactions ENABLE ROW LEVEL SECURITY;

-- 5. HELPER: APPLY OR REVERSE STOCK FOR AN ITEM (Handles standard & bundle items)
CREATE OR REPLACE FUNCTION public._apply_stock_delta(
    p_company_id uuid,
    p_item_id uuid,
    p_warehouse_id uuid,
    p_qty_delta numeric, -- positive = stock in, negative = stock out
    p_unit_cost numeric,
    p_movement_type text,
    p_ref_id uuid,
    p_notes text,
    p_user_id uuid
)
RETURNS numeric -- returns unit cost snapshot for the item/bundle
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_item public.items%ROWTYPE;
    v_comp record;
    v_comp_qty numeric(14, 3);
    v_bundle_cost numeric(14, 4) := 0;
    v_new_avg numeric(14, 4);
    v_effective_cost numeric(14, 4);
    v_company_costing text;
BEGIN
    SELECT * INTO v_item
    FROM public.items
    WHERE id = p_item_id AND company_id = p_company_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Item % not found', p_item_id;
    END IF;

    SELECT costing_method INTO v_company_costing
    FROM public.companies
    WHERE id = p_company_id;

    IF v_item.item_type = 'bundle' THEN
        FOR v_comp IN
            SELECT bc.component_item_id, bc.qty_per_bundle, comp.avg_cost, comp.purchase_price
            FROM public.item_bundle_components bc
            JOIN public.items comp ON comp.id = bc.component_item_id
            WHERE bc.bundle_item_id = p_item_id
        LOOP
            v_comp_qty := ROUND(ABS(p_qty_delta) * v_comp.qty_per_bundle, 3);
            v_effective_cost := CASE
                WHEN v_company_costing = 'last_purchase' AND v_comp.purchase_price > 0 THEN v_comp.purchase_price
                ELSE COALESCE(NULLIF(v_comp.avg_cost, 0), v_comp.purchase_price, 0)
            END;
            v_bundle_cost := v_bundle_cost + (v_effective_cost * v_comp.qty_per_bundle);

            UPDATE public.items
            SET current_stock = current_stock + (CASE WHEN p_qty_delta >= 0 THEN v_comp_qty ELSE -v_comp_qty END),
                updated_at = now()
            WHERE id = v_comp.component_item_id;

            IF p_warehouse_id IS NOT NULL THEN
                INSERT INTO public.item_warehouse_stock (company_id, item_id, warehouse_id, current_stock)
                VALUES (p_company_id, v_comp.component_item_id, p_warehouse_id, CASE WHEN p_qty_delta >= 0 THEN v_comp_qty ELSE -v_comp_qty END)
                ON CONFLICT (item_id, warehouse_id) DO UPDATE
                SET current_stock = public.item_warehouse_stock.current_stock + EXCLUDED.current_stock,
                    updated_at = now();
            END IF;

            INSERT INTO public.stock_movements (
                company_id, item_id, warehouse_id, movement_type, qty_in, qty_out, unit_cost, reference_id, notes, created_by
            )
            VALUES (
                p_company_id,
                v_comp.component_item_id,
                p_warehouse_id,
                p_movement_type,
                CASE WHEN p_qty_delta >= 0 THEN v_comp_qty ELSE 0 END,
                CASE WHEN p_qty_delta < 0 THEN v_comp_qty ELSE 0 END,
                v_effective_cost,
                p_ref_id,
                p_notes || ' (مكون طقم: ' || v_item.name_ar || ')',
                p_user_id
            );
        END LOOP;

        RETURN v_bundle_cost;
    END IF;

    -- Standard item
    v_effective_cost := CASE
        WHEN v_company_costing = 'last_purchase' AND v_item.purchase_price > 0 THEN v_item.purchase_price
        ELSE COALESCE(NULLIF(v_item.avg_cost, 0), v_item.purchase_price, 0)
    END;

    -- Update weighted average cost on purchase stock-in
    IF p_movement_type = 'purchase' AND p_qty_delta > 0 THEN
        IF (GREATEST(v_item.current_stock, 0) + p_qty_delta) > 0 THEN
            v_new_avg := (
                (GREATEST(v_item.current_stock, 0) * COALESCE(NULLIF(v_item.avg_cost, 0), v_item.purchase_price, 0))
                + (p_qty_delta * p_unit_cost)
            ) / (GREATEST(v_item.current_stock, 0) + p_qty_delta);
        ELSE
            v_new_avg := p_unit_cost;
        END IF;

        UPDATE public.items
        SET current_stock = current_stock + p_qty_delta,
            avg_cost = ROUND(v_new_avg, 4),
            purchase_price = p_unit_cost,
            updated_at = now()
        WHERE id = p_item_id;
        v_effective_cost := p_unit_cost;
    ELSE
        UPDATE public.items
        SET current_stock = current_stock + p_qty_delta,
            updated_at = now()
        WHERE id = p_item_id;
    END IF;

    IF p_warehouse_id IS NOT NULL THEN
        INSERT INTO public.item_warehouse_stock (company_id, item_id, warehouse_id, current_stock)
        VALUES (p_company_id, p_item_id, p_warehouse_id, p_qty_delta)
        ON CONFLICT (item_id, warehouse_id) DO UPDATE
        SET current_stock = public.item_warehouse_stock.current_stock + EXCLUDED.current_stock,
            updated_at = now();
    END IF;

    INSERT INTO public.stock_movements (
        company_id, item_id, warehouse_id, movement_type, qty_in, qty_out, unit_cost, reference_id, notes, created_by
    )
    VALUES (
        p_company_id,
        p_item_id,
        p_warehouse_id,
        p_movement_type,
        CASE WHEN p_qty_delta >= 0 THEN p_qty_delta ELSE 0 END,
        CASE WHEN p_qty_delta < 0 THEN ABS(p_qty_delta) ELSE 0 END,
        v_effective_cost,
        p_ref_id,
        p_notes,
        p_user_id
    );

    RETURN v_effective_cost;
END;
$$;

-- 6. ATOMIC SAVE / EDIT INVOICE RPC (Supports Taxes, Cost Snapshot, Journal & Audit Log)
CREATE OR REPLACE FUNCTION public.save_invoice_rpc(p_payload jsonb)
RETURNS public.invoices
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id uuid := auth.uid();
    v_company_id uuid := (p_payload->>'company_id')::uuid;
    v_invoice_id uuid := NULLIF(p_payload->>'invoice_id', '')::uuid;
    v_invoice_type text := p_payload->>'invoice_type';
    v_status text := COALESCE(NULLIF(p_payload->>'status', ''), 'posted');
    v_invoice_date date := COALESCE(NULLIF(p_payload->>'invoice_date', '')::date, CURRENT_DATE);
    v_contact_id uuid := NULLIF(p_payload->>'contact_id', '')::uuid;
    v_warehouse_id uuid := NULLIF(p_payload->>'warehouse_id', '')::uuid;
    v_safe_id uuid := NULLIF(p_payload->>'safe_id', '')::uuid;
    v_sales_rep_id uuid := NULLIF(p_payload->>'sales_rep_id', '')::uuid;
    v_broker_id uuid := NULLIF(p_payload->>'broker_contact_id', '')::uuid;
    v_tax_mode text := COALESCE(NULLIF(p_payload->>'tax_mode', ''), 'exclusive');
    v_discount_amount numeric(14, 2) := COALESCE((p_payload->>'discount_amount')::numeric, 0);
    v_extra_amount numeric(14, 2) := COALESCE((p_payload->>'extra_amount')::numeric, 0);
    v_wht_rate numeric(6, 3) := COALESCE((p_payload->>'wht_rate')::numeric, 0);
    v_paid_amount numeric(14, 2) := COALESCE((p_payload->>'paid_amount')::numeric, 0);
    v_notes text := NULLIF(trim(coalesce(p_payload->>'notes', '')), '');
    v_items jsonb := COALESCE(p_payload->'items', '[]'::jsonb);

    v_old_inv public.invoices%ROWTYPE;
    v_old_items jsonb;
    v_inv public.invoices%ROWTYPE;
    v_invoice_no text;
    v_prefix text;

    v_line jsonb;
    v_idx integer := 0;
    v_qty numeric(14, 3);
    v_price numeric(14, 2);
    v_line_disc numeric(14, 2);
    v_tax_rate numeric(6, 3);
    v_gross_line numeric(14, 2);
    v_net_line numeric(14, 2);
    v_line_tax numeric(14, 2);
    v_line_total numeric(14, 2);
    v_cost_snap numeric(14, 4);

    v_subtotal numeric(14, 2) := 0;
    v_total_tax numeric(14, 2) := 0;
    v_wht_amount numeric(14, 2) := 0;
    v_grand_total numeric(14, 2) := 0;
    v_remaining numeric(14, 2) := 0;
    v_total_cogs numeric(14, 2) := 0;

    v_entry_id uuid;
    v_acc_ar uuid;
    v_acc_ap uuid;
    v_acc_sales uuid;
    v_acc_sret uuid;
    v_acc_inv uuid;
    v_acc_cogs uuid;
    v_acc_vat_out uuid;
    v_acc_vat_in uuid;
    v_acc_wht_rec uuid;
    v_acc_wht_pay uuid;
    v_acc_cash uuid;
    v_acc_disc uuid;

    v_old_line record;
    v_old_sign numeric;
    v_new_sign numeric;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    IF NOT public.has_company_role(v_company_id, ARRAY['owner', 'admin', 'accountant', 'cashier']) THEN
        RAISE EXCEPTION 'Unauthorized';
    END IF;

    IF jsonb_array_length(v_items) = 0 THEN
        RAISE EXCEPTION 'Invoice must contain at least one item';
    END IF;

    IF v_warehouse_id IS NULL THEN
        SELECT id INTO v_warehouse_id
        FROM public.warehouses
        WHERE company_id = v_company_id
        ORDER BY is_default DESC, created_at ASC
        LIMIT 1;
    END IF;

    IF v_safe_id IS NULL AND v_paid_amount > 0 THEN
        SELECT id INTO v_safe_id
        FROM public.safes
        WHERE company_id = v_company_id
        ORDER BY is_default DESC, created_at ASC
        LIMIT 1;
    END IF;

    -- EDIT MODE: Reverse old posted effects inside the same Transaction + log Audit
    IF v_invoice_id IS NOT NULL THEN
        SELECT * INTO v_old_inv
        FROM public.invoices
        WHERE id = v_invoice_id AND company_id = v_company_id;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Invoice not found';
        END IF;

        IF v_old_inv.status = 'posted' THEN
            IF NOT public.has_company_role(v_company_id, ARRAY['owner', 'admin', 'accountant']) THEN
                RAISE EXCEPTION 'Editing posted invoices requires accountant or admin role';
            END IF;

            SELECT jsonb_agg(to_jsonb(ii)) INTO v_old_items
            FROM public.invoice_items ii
            WHERE ii.invoice_id = v_invoice_id;

            -- Reverse old stock
            IF v_old_inv.invoice_type IN ('sale', 'purchase_return') THEN
                v_old_sign := 1; -- reverse stock-out by adding back
            ELSIF v_old_inv.invoice_type IN ('purchase', 'sale_return') THEN
                v_old_sign := -1; -- reverse stock-in by subtracting
            ELSE
                v_old_sign := 0;
            END IF;

            IF v_old_sign <> 0 THEN
                FOR v_old_line IN
                    SELECT * FROM public.invoice_items WHERE invoice_id = v_invoice_id
                LOOP
                    PERFORM public._apply_stock_delta(
                        v_company_id,
                        v_old_line.item_id,
                        v_old_inv.warehouse_id,
                        v_old_sign * v_old_line.qty,
                        v_old_line.cost_price,
                        'adjustment',
                        v_invoice_id,
                        'عكس حركة تعديل فاتورة ' || v_old_inv.invoice_no,
                        v_user_id
                    );
                END LOOP;
            END IF;

            -- Reverse old safe balance
            IF v_old_inv.safe_id IS NOT NULL AND v_old_inv.paid_amount > 0 THEN
                IF v_old_inv.invoice_type IN ('sale', 'purchase_return') THEN
                    UPDATE public.safes SET current_balance = current_balance - v_old_inv.paid_amount WHERE id = v_old_inv.safe_id;
                ELSIF v_old_inv.invoice_type IN ('purchase', 'sale_return') THEN
                    UPDATE public.safes SET current_balance = current_balance + v_old_inv.paid_amount WHERE id = v_old_inv.safe_id;
                END IF;
            END IF;

            -- Reverse old contact balance
            IF v_old_inv.contact_id IS NOT NULL AND v_old_inv.remaining_amount <> 0 THEN
                IF v_old_inv.invoice_type IN ('sale', 'purchase_return') THEN
                    UPDATE public.contacts SET current_balance = current_balance - v_old_inv.remaining_amount WHERE id = v_old_inv.contact_id;
                ELSIF v_old_inv.invoice_type IN ('purchase', 'sale_return') THEN
                    UPDATE public.contacts SET current_balance = current_balance + v_old_inv.remaining_amount WHERE id = v_old_inv.contact_id;
                END IF;
            END IF;

            -- Delete old journal entry
            DELETE FROM public.journal_entries
            WHERE company_id = v_company_id AND source_type = 'invoice' AND source_id = v_invoice_id;
        END IF;

        DELETE FROM public.invoice_items WHERE invoice_id = v_invoice_id;
        v_invoice_no := v_old_inv.invoice_no;
    ELSE
        IF NOT public.check_plan_limit(v_company_id, 'invoices_monthly') THEN
            RAISE EXCEPTION 'Monthly invoice limit reached for your current plan';
        END IF;

        v_prefix := CASE v_invoice_type
            WHEN 'sale' THEN 'SAL'
            WHEN 'sale_return' THEN 'SRET'
            WHEN 'quote' THEN 'QUO'
            WHEN 'purchase' THEN 'PUR'
            WHEN 'purchase_return' THEN 'PRET'
            WHEN 'purchase_order' THEN 'PORD'
            ELSE 'INV'
        END;
        v_invoice_no := public.get_next_document_number(v_company_id, v_invoice_type, v_prefix);
    END IF;

    -- Insert or update invoice header (totals computed below)
    IF v_invoice_id IS NULL THEN
        INSERT INTO public.invoices (
            company_id, invoice_no, invoice_type, status, invoice_date,
            contact_id, warehouse_id, safe_id, sales_rep_id, broker_contact_id,
            tax_mode, discount_amount, extra_amount, wht_rate, paid_amount, notes, created_by
        )
        VALUES (
            v_company_id, v_invoice_no, v_invoice_type, v_status, v_invoice_date,
            v_contact_id, v_warehouse_id, v_safe_id, v_sales_rep_id, v_broker_id,
            v_tax_mode, v_discount_amount, v_extra_amount, v_wht_rate, v_paid_amount, v_notes, v_user_id
        )
        RETURNING * INTO v_inv;
    ELSE
        UPDATE public.invoices
        SET status = v_status,
            invoice_date = v_invoice_date,
            contact_id = v_contact_id,
            warehouse_id = v_warehouse_id,
            safe_id = v_safe_id,
            sales_rep_id = v_sales_rep_id,
            broker_contact_id = v_broker_id,
            tax_mode = v_tax_mode,
            discount_amount = v_discount_amount,
            extra_amount = v_extra_amount,
            wht_rate = v_wht_rate,
            paid_amount = v_paid_amount,
            notes = v_notes,
            updated_by = v_user_id
        WHERE id = v_invoice_id
        RETURNING * INTO v_inv;
    END IF;

    -- Process lines
    IF v_invoice_type IN ('sale', 'purchase_return') THEN
        v_new_sign := -1;
    ELSIF v_invoice_type IN ('purchase', 'sale_return') THEN
        v_new_sign := 1;
    ELSE
        v_new_sign := 0;
    END IF;

    FOR v_line IN SELECT * FROM jsonb_array_elements(v_items)
    LOOP
        v_idx := v_idx + 1;
        v_qty := COALESCE((v_line->>'qty')::numeric, 0);
        v_price := COALESCE((v_line->>'unit_price')::numeric, 0);
        v_line_disc := COALESCE((v_line->>'discount_amount')::numeric, 0);
        v_tax_rate := COALESCE((v_line->>'tax_rate')::numeric, 0);

        IF v_qty <= 0 THEN
            RAISE EXCEPTION 'Quantity must be greater than zero';
        END IF;

        v_gross_line := GREATEST(ROUND((v_qty * v_price) - v_line_disc, 2), 0);
        IF v_tax_mode = 'inclusive' AND v_tax_rate > 0 THEN
            v_net_line := ROUND(v_gross_line / (1 + (v_tax_rate / 100.0)), 2);
            v_line_tax := v_gross_line - v_net_line;
            v_line_total := v_gross_line;
        ELSE
            v_net_line := v_gross_line;
            v_line_tax := ROUND(v_net_line * (v_tax_rate / 100.0), 2);
            v_line_total := v_net_line + v_line_tax;
        END IF;

        v_subtotal := v_subtotal + v_net_line;
        v_total_tax := v_total_tax + v_line_tax;

        IF v_status = 'posted' AND v_new_sign <> 0 THEN
            v_cost_snap := public._apply_stock_delta(
                v_company_id,
                (v_line->>'item_id')::uuid,
                v_warehouse_id,
                v_new_sign * v_qty,
                v_price,
                v_invoice_type,
                v_inv.id,
                'فاتورة ' || v_invoice_no,
                v_user_id
            );
            v_total_cogs := v_total_cogs + ROUND(v_cost_snap * v_qty, 2);
        ELSE
            SELECT COALESCE(NULLIF(avg_cost, 0), purchase_price, 0) INTO v_cost_snap
            FROM public.items WHERE id = (v_line->>'item_id')::uuid;
        END IF;

        INSERT INTO public.invoice_items (
            company_id, invoice_id, item_id, unit_id, qty, unit_price,
            discount_amount, tax_rate_id, tax_rate, tax_amount, line_total, cost_price, sort_order
        )
        VALUES (
            v_company_id,
            v_inv.id,
            (v_line->>'item_id')::uuid,
            NULLIF(v_line->>'unit_id', '')::uuid,
            v_qty,
            v_price,
            v_line_disc,
            NULLIF(v_line->>'tax_rate_id', '')::uuid,
            v_tax_rate,
            v_line_tax,
            v_line_total,
            v_cost_snap,
            v_idx
        );
    END LOOP;

    v_wht_amount := ROUND(GREATEST(v_subtotal - v_discount_amount, 0) * (v_wht_rate / 100.0), 2);
    v_grand_total := GREATEST(v_subtotal - v_discount_amount + v_extra_amount + v_total_tax - v_wht_amount, 0);
    v_remaining := v_grand_total - v_paid_amount;

    UPDATE public.invoices
    SET subtotal = v_subtotal,
        tax_amount = v_total_tax,
        wht_amount = v_wht_amount,
        total_amount = v_grand_total,
        remaining_amount = v_remaining
    WHERE id = v_inv.id
    RETURNING * INTO v_inv;

    -- Apply financial effects for posted operational invoices
    IF v_status = 'posted' AND v_new_sign <> 0 THEN
        IF v_safe_id IS NOT NULL AND v_paid_amount > 0 THEN
            IF v_invoice_type IN ('sale', 'purchase_return') THEN
                UPDATE public.safes SET current_balance = current_balance + v_paid_amount WHERE id = v_safe_id;
            ELSIF v_invoice_type IN ('purchase', 'sale_return') THEN
                UPDATE public.safes SET current_balance = current_balance - v_paid_amount WHERE id = v_safe_id;
            END IF;
        END IF;

        IF v_contact_id IS NOT NULL AND v_remaining <> 0 THEN
            IF v_invoice_type IN ('sale', 'purchase_return') THEN
                UPDATE public.contacts SET current_balance = current_balance + v_remaining WHERE id = v_contact_id;
            ELSIF v_invoice_type IN ('purchase', 'sale_return') THEN
                UPDATE public.contacts SET current_balance = current_balance - v_remaining WHERE id = v_contact_id;
            END IF;
        END IF;

        -- Resolve system accounts for balanced journal entry
        SELECT id INTO v_acc_ar FROM public.accounts WHERE company_id = v_company_id AND system_key = 'ar_customers' LIMIT 1;
        SELECT id INTO v_acc_ap FROM public.accounts WHERE company_id = v_company_id AND system_key = 'ap_suppliers' LIMIT 1;
        SELECT id INTO v_acc_sales FROM public.accounts WHERE company_id = v_company_id AND system_key = 'sales_revenue' LIMIT 1;
        SELECT id INTO v_acc_sret FROM public.accounts WHERE company_id = v_company_id AND system_key = 'sales_returns' LIMIT 1;
        SELECT id INTO v_acc_inv FROM public.accounts WHERE company_id = v_company_id AND system_key = 'inventory' LIMIT 1;
        SELECT id INTO v_acc_cogs FROM public.accounts WHERE company_id = v_company_id AND system_key = 'cogs' LIMIT 1;
        SELECT id INTO v_acc_vat_out FROM public.accounts WHERE company_id = v_company_id AND system_key = 'vat_output' LIMIT 1;
        SELECT id INTO v_acc_vat_in FROM public.accounts WHERE company_id = v_company_id AND system_key = 'vat_input' LIMIT 1;
        SELECT id INTO v_acc_wht_rec FROM public.accounts WHERE company_id = v_company_id AND system_key = 'wht_receivable' LIMIT 1;
        SELECT id INTO v_acc_wht_pay FROM public.accounts WHERE company_id = v_company_id AND system_key = 'wht_payable' LIMIT 1;
        SELECT id INTO v_acc_cash FROM public.accounts WHERE company_id = v_company_id AND system_key = 'cash_main' LIMIT 1;
        SELECT id INTO v_acc_disc FROM public.accounts WHERE company_id = v_company_id AND system_key = 'sales_discount' LIMIT 1;

        INSERT INTO public.journal_entries (company_id, entry_no, entry_date, source_type, source_id, description, created_by)
        VALUES (v_company_id, 'JRN-' || v_invoice_no, v_invoice_date, 'invoice', v_inv.id, 'قيد تلقائي للفاتورة ' || v_invoice_no, v_user_id)
        RETURNING id INTO v_entry_id;

        IF v_invoice_type = 'sale' THEN
            IF v_paid_amount > 0 AND v_acc_cash IS NOT NULL THEN
                INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
                VALUES (v_company_id, v_entry_id, v_acc_cash, v_paid_amount, 0, 'تحصيل نقدي - ' || v_invoice_no);
            END IF;
            IF v_remaining <> 0 AND v_acc_ar IS NOT NULL THEN
                INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
                VALUES (v_company_id, v_entry_id, v_acc_ar, GREATEST(v_remaining, 0), GREATEST(-v_remaining, 0), 'ذمم عملاء - ' || v_invoice_no);
            END IF;
            IF v_wht_amount > 0 AND v_acc_wht_rec IS NOT NULL THEN
                INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
                VALUES (v_company_id, v_entry_id, v_acc_wht_rec, v_wht_amount, 0, 'ضريبة خصم وتحصيل - ' || v_invoice_no);
            END IF;
            IF v_discount_amount > 0 AND v_acc_disc IS NOT NULL THEN
                INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
                VALUES (v_company_id, v_entry_id, v_acc_disc, v_discount_amount, 0, 'خصم مسموح به - ' || v_invoice_no);
            END IF;
            IF (v_subtotal + v_extra_amount) > 0 AND v_acc_sales IS NOT NULL THEN
                INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
                VALUES (v_company_id, v_entry_id, v_acc_sales, 0, v_subtotal + v_extra_amount, 'إيرادات مبيعات - ' || v_invoice_no);
            END IF;
            IF v_total_tax > 0 AND v_acc_vat_out IS NOT NULL THEN
                INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
                VALUES (v_company_id, v_entry_id, v_acc_vat_out, 0, v_total_tax, 'ض.ق.م مخرجات - ' || v_invoice_no);
            END IF;
            IF v_total_cogs > 0 AND v_acc_cogs IS NOT NULL AND v_acc_inv IS NOT NULL THEN
                INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
                VALUES
                    (v_company_id, v_entry_id, v_acc_cogs, v_total_cogs, 0, 'تكلفة البضاعة المباعة - ' || v_invoice_no),
                    (v_company_id, v_entry_id, v_acc_inv, 0, v_total_cogs, 'صرف مخزون - ' || v_invoice_no);
            END IF;
        ELSIF v_invoice_type = 'sale_return' THEN
            IF (v_subtotal + v_extra_amount - v_discount_amount) > 0 AND v_acc_sret IS NOT NULL THEN
                INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
                VALUES (v_company_id, v_entry_id, v_acc_sret, GREATEST(v_subtotal + v_extra_amount - v_discount_amount, 0), 0, 'مردودات مبيعات - ' || v_invoice_no);
            END IF;
            IF v_total_tax > 0 AND v_acc_vat_out IS NOT NULL THEN
                INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
                VALUES (v_company_id, v_entry_id, v_acc_vat_out, v_total_tax, 0, 'عكس ض.ق.م مخرجات - ' || v_invoice_no);
            END IF;
            IF v_paid_amount > 0 AND v_acc_cash IS NOT NULL THEN
                INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
                VALUES (v_company_id, v_entry_id, v_acc_cash, 0, v_paid_amount, 'رد نقدي للعميل - ' || v_invoice_no);
            END IF;
            IF v_remaining <> 0 AND v_acc_ar IS NOT NULL THEN
                INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
                VALUES (v_company_id, v_entry_id, v_acc_ar, GREATEST(-v_remaining, 0), GREATEST(v_remaining, 0), 'تخفيض ذمم عملاء - ' || v_invoice_no);
            END IF;
            IF v_total_cogs > 0 AND v_acc_cogs IS NOT NULL AND v_acc_inv IS NOT NULL THEN
                INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
                VALUES
                    (v_company_id, v_entry_id, v_acc_inv, v_total_cogs, 0, 'إرجاع مخزون - ' || v_invoice_no),
                    (v_company_id, v_entry_id, v_acc_cogs, 0, v_total_cogs, 'عكس تكلفة البضاعة - ' || v_invoice_no);
            END IF;
        ELSIF v_invoice_type = 'purchase' THEN
            IF (v_subtotal + v_extra_amount - v_discount_amount) > 0 AND v_acc_inv IS NOT NULL THEN
                INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
                VALUES (v_company_id, v_entry_id, v_acc_inv, GREATEST(v_subtotal + v_extra_amount - v_discount_amount, 0), 0, 'مشتريات مخزون - ' || v_invoice_no);
            END IF;
            IF v_total_tax > 0 AND v_acc_vat_in IS NOT NULL THEN
                INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
                VALUES (v_company_id, v_entry_id, v_acc_vat_in, v_total_tax, 0, 'ض.ق.م مدخلات - ' || v_invoice_no);
            END IF;
            IF v_paid_amount > 0 AND v_acc_cash IS NOT NULL THEN
                INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
                VALUES (v_company_id, v_entry_id, v_acc_cash, 0, v_paid_amount, 'سداد نقدي للمورد - ' || v_invoice_no);
            END IF;
            IF v_remaining <> 0 AND v_acc_ap IS NOT NULL THEN
                INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
                VALUES (v_company_id, v_entry_id, v_acc_ap, GREATEST(-v_remaining, 0), GREATEST(v_remaining, 0), 'ذمم موردين - ' || v_invoice_no);
            END IF;
            IF v_wht_amount > 0 AND v_acc_wht_pay IS NOT NULL THEN
                INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
                VALUES (v_company_id, v_entry_id, v_acc_wht_pay, 0, v_wht_amount, 'ضريبة خصم وتحصيل مستحقة - ' || v_invoice_no);
            END IF;
        ELSIF v_invoice_type = 'purchase_return' THEN
            IF v_paid_amount > 0 AND v_acc_cash IS NOT NULL THEN
                INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
                VALUES (v_company_id, v_entry_id, v_acc_cash, v_paid_amount, 0, 'استرداد نقدي من المورد - ' || v_invoice_no);
            END IF;
            IF v_remaining <> 0 AND v_acc_ap IS NOT NULL THEN
                INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
                VALUES (v_company_id, v_entry_id, v_acc_ap, GREATEST(v_remaining, 0), GREATEST(-v_remaining, 0), 'تخفيض ذمم موردين - ' || v_invoice_no);
            END IF;
            IF (v_subtotal + v_extra_amount - v_discount_amount) > 0 AND v_acc_inv IS NOT NULL THEN
                INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
                VALUES (v_company_id, v_entry_id, v_acc_inv, 0, GREATEST(v_subtotal + v_extra_amount - v_discount_amount, 0), 'رد مخزون للمورد - ' || v_invoice_no);
            END IF;
            IF v_total_tax > 0 AND v_acc_vat_in IS NOT NULL THEN
                INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
                VALUES (v_company_id, v_entry_id, v_acc_vat_in, 0, v_total_tax, 'عكس ض.ق.م مدخلات - ' || v_invoice_no);
            END IF;
        END IF;

        IF v_invoice_id IS NOT NULL THEN
            INSERT INTO public.audit_logs (company_id, user_id, table_name, record_id, action, old_data, new_data)
            VALUES (
                v_company_id,
                v_user_id,
                'invoices',
                v_inv.id,
                'update_posted',
                jsonb_build_object('invoice', to_jsonb(v_old_inv), 'items', COALESCE(v_old_items, '[]'::jsonb)),
                jsonb_build_object('invoice', to_jsonb(v_inv), 'items', v_items)
            );
        END IF;
    END IF;

    RETURN v_inv;
END;
$$;

-- 7. ATOMIC SAVE CASH TRANSACTION RPC (Receipts, Payments, Expenses, Revenues, Transfers)
CREATE OR REPLACE FUNCTION public.save_cash_transaction_rpc(p_payload jsonb)
RETURNS public.cash_transactions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id uuid := auth.uid();
    v_company_id uuid := (p_payload->>'company_id')::uuid;
    v_voucher_type text := p_payload->>'voucher_type';
    v_voucher_date date := COALESCE(NULLIF(p_payload->>'voucher_date', '')::date, CURRENT_DATE);
    v_safe_id uuid := (p_payload->>'safe_id')::uuid;
    v_target_safe_id uuid := NULLIF(p_payload->>'target_safe_id', '')::uuid;
    v_contact_id uuid := NULLIF(p_payload->>'contact_id', '')::uuid;
    v_exp_cat_id uuid := NULLIF(p_payload->>'expense_category_id', '')::uuid;
    v_rev_cat_id uuid := NULLIF(p_payload->>'revenue_category_id', '')::uuid;
    v_invoice_id uuid := NULLIF(p_payload->>'invoice_id', '')::uuid;
    v_amount numeric(14, 2) := COALESCE((p_payload->>'amount')::numeric, 0);
    v_discount numeric(14, 2) := COALESCE((p_payload->>'discount_amount')::numeric, 0);
    v_notes text := NULLIF(trim(coalesce(p_payload->>'notes', '')), '');

    v_prefix text;
    v_voucher_no text;
    v_tx public.cash_transactions%ROWTYPE;
    v_entry_id uuid;
    v_acc_cash uuid;
    v_acc_ar uuid;
    v_acc_ap uuid;
    v_acc_exp uuid;
    v_acc_rev uuid;
    v_acc_disc uuid;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;
    IF NOT public.has_company_role(v_company_id, ARRAY['owner', 'admin', 'accountant', 'cashier']) THEN
        RAISE EXCEPTION 'Unauthorized';
    END IF;
    IF v_amount <= 0 THEN
        RAISE EXCEPTION 'Amount must be greater than zero';
    END IF;

    v_prefix := CASE v_voucher_type
        WHEN 'receipt' THEN 'REC'
        WHEN 'payment' THEN 'PAY'
        WHEN 'expense' THEN 'EXP'
        WHEN 'revenue' THEN 'REV'
        WHEN 'transfer' THEN 'TRF'
        ELSE 'CSH'
    END;
    v_voucher_no := public.get_next_document_number(v_company_id, 'cash_' || v_voucher_type, v_prefix);

    INSERT INTO public.cash_transactions (
        company_id, voucher_no, voucher_type, voucher_date, safe_id, target_safe_id,
        contact_id, expense_category_id, revenue_category_id, invoice_id,
        amount, discount_amount, notes, created_by
    )
    VALUES (
        v_company_id, v_voucher_no, v_voucher_type, v_voucher_date, v_safe_id, v_target_safe_id,
        v_contact_id, v_exp_cat_id, v_rev_cat_id, v_invoice_id,
        v_amount, v_discount, v_notes, v_user_id
    )
    RETURNING * INTO v_tx;

    -- Update safes & contacts
    IF v_voucher_type IN ('receipt', 'revenue') THEN
        UPDATE public.safes SET current_balance = current_balance + v_amount WHERE id = v_safe_id;
        IF v_contact_id IS NOT NULL THEN
            UPDATE public.contacts SET current_balance = current_balance - (v_amount + v_discount) WHERE id = v_contact_id;
        END IF;
    ELSIF v_voucher_type IN ('payment', 'expense') THEN
        UPDATE public.safes SET current_balance = current_balance - v_amount WHERE id = v_safe_id;
        IF v_contact_id IS NOT NULL THEN
            UPDATE public.contacts SET current_balance = current_balance + (v_amount + v_discount) WHERE id = v_contact_id;
        END IF;
    ELSIF v_voucher_type = 'transfer' THEN
        IF v_target_safe_id IS NULL OR v_target_safe_id = v_safe_id THEN
            RAISE EXCEPTION 'Target safe must be different from source safe';
        END IF;
        UPDATE public.safes SET current_balance = current_balance - v_amount WHERE id = v_safe_id;
        UPDATE public.safes SET current_balance = current_balance + v_amount WHERE id = v_target_safe_id;
    END IF;

    -- Journal entry
    SELECT id INTO v_acc_cash FROM public.accounts WHERE company_id = v_company_id AND system_key = 'cash_main' LIMIT 1;
    SELECT id INTO v_acc_ar FROM public.accounts WHERE company_id = v_company_id AND system_key = 'ar_customers' LIMIT 1;
    SELECT id INTO v_acc_ap FROM public.accounts WHERE company_id = v_company_id AND system_key = 'ap_suppliers' LIMIT 1;
    SELECT id INTO v_acc_exp FROM public.accounts WHERE company_id = v_company_id AND system_key = 'operating_expenses' LIMIT 1;
    SELECT id INTO v_acc_rev FROM public.accounts WHERE company_id = v_company_id AND system_key = 'other_revenue' LIMIT 1;
    SELECT id INTO v_acc_disc FROM public.accounts WHERE company_id = v_company_id AND system_key = 'sales_discount' LIMIT 1;

    INSERT INTO public.journal_entries (company_id, entry_no, entry_date, source_type, source_id, description, created_by)
    VALUES (v_company_id, 'JRN-' || v_voucher_no, v_voucher_date, 'cash_transaction', v_tx.id, COALESCE(v_notes, 'سند ' || v_voucher_no), v_user_id)
    RETURNING id INTO v_entry_id;

    IF v_voucher_type = 'receipt' AND v_acc_cash IS NOT NULL AND v_acc_ar IS NOT NULL THEN
        INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
        VALUES
            (v_company_id, v_entry_id, v_acc_cash, v_amount, 0, 'استلام نقدية - ' || v_voucher_no),
            (v_company_id, v_entry_id, v_acc_ar, 0, v_amount + v_discount, 'سداد عميل/جهة - ' || v_voucher_no);
        IF v_discount > 0 AND v_acc_disc IS NOT NULL THEN
            INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
            VALUES (v_company_id, v_entry_id, v_acc_disc, v_discount, 0, 'خصم مسموح به - ' || v_voucher_no);
        END IF;
    ELSIF v_voucher_type = 'payment' AND v_acc_cash IS NOT NULL AND v_acc_ap IS NOT NULL THEN
        INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
        VALUES
            (v_company_id, v_entry_id, v_acc_ap, v_amount + v_discount, 0, 'سداد مورد/جهة - ' || v_voucher_no),
            (v_company_id, v_entry_id, v_acc_cash, 0, v_amount, 'دفع نقدية - ' || v_voucher_no);
    ELSIF v_voucher_type = 'expense' AND v_acc_cash IS NOT NULL AND v_acc_exp IS NOT NULL THEN
        INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
        VALUES
            (v_company_id, v_entry_id, v_acc_exp, v_amount, 0, 'مصروفات - ' || v_voucher_no),
            (v_company_id, v_entry_id, v_acc_cash, 0, v_amount, 'صرف من الخزينة - ' || v_voucher_no);
    ELSIF v_voucher_type = 'revenue' AND v_acc_cash IS NOT NULL AND v_acc_rev IS NOT NULL THEN
        INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
        VALUES
            (v_company_id, v_entry_id, v_acc_cash, v_amount, 0, 'تحصيل إيراد - ' || v_voucher_no),
            (v_company_id, v_entry_id, v_acc_rev, 0, v_amount, 'إيرادات أخرى - ' || v_voucher_no);
    ELSIF v_voucher_type = 'transfer' AND v_acc_cash IS NOT NULL THEN
        INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
        VALUES
            (v_company_id, v_entry_id, v_acc_cash, v_amount, 0, 'تحويل وارد للخزينة - ' || v_voucher_no),
            (v_company_id, v_entry_id, v_acc_cash, 0, v_amount, 'تحويل صادر من الخزينة - ' || v_voucher_no);
    END IF;

    RETURN v_tx;
END;
$$;

GRANT EXECUTE ON FUNCTION public.save_invoice_rpc(jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.save_cash_transaction_rpc(jsonb) TO authenticated;

-- 8. RLS POLICIES
CREATE POLICY "doc_seq_select_member" ON public.document_sequences
    FOR SELECT TO authenticated USING (public.is_company_member(company_id) OR public.is_platform_admin());

CREATE POLICY "audit_logs_select_admin" ON public.audit_logs
    FOR SELECT TO authenticated
    USING (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant']) OR public.is_platform_admin());

CREATE POLICY "invoices_select_member" ON public.invoices
    FOR SELECT TO authenticated USING (public.is_company_member(company_id) OR public.is_platform_admin());
CREATE POLICY "invoices_write_staff" ON public.invoices
    FOR ALL TO authenticated
    USING (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant', 'cashier']) OR public.is_platform_admin())
    WITH CHECK (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant', 'cashier']) OR public.is_platform_admin());

CREATE POLICY "invoice_items_select_member" ON public.invoice_items
    FOR SELECT TO authenticated USING (public.is_company_member(company_id) OR public.is_platform_admin());
CREATE POLICY "invoice_items_write_staff" ON public.invoice_items
    FOR ALL TO authenticated
    USING (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant', 'cashier']) OR public.is_platform_admin())
    WITH CHECK (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant', 'cashier']) OR public.is_platform_admin());

CREATE POLICY "cash_tx_select_member" ON public.cash_transactions
    FOR SELECT TO authenticated USING (public.is_company_member(company_id) OR public.is_platform_admin());
CREATE POLICY "cash_tx_write_staff" ON public.cash_transactions
    FOR ALL TO authenticated
    USING (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant', 'cashier']) OR public.is_platform_admin())
    WITH CHECK (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant', 'cashier']) OR public.is_platform_admin());
