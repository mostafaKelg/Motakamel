-- ============================================================================
-- Al Motkamel (البرنامج المحاسبي المتكامل SaaS)
-- Migration: 010_hardening.sql
-- Data-integrity & security hardening (RLS, protected columns, journal balance,
-- per-safe accounts, cross-tenant validation, negative stock guard).
-- Idempotent: safe to re-run. Test on dev/staging first.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 0. DROP STALE FUNCTION OVERLOADS (they make PostgREST RPC calls ambiguous)
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.set_item_opening_stock(uuid, uuid, numeric, numeric);
DROP FUNCTION IF EXISTS public.create_company_onboarding(text, text, text, text, boolean, text, text, text);

-- ----------------------------------------------------------------------------
-- 1. INTERNAL HELPERS (never callable from the client)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._assert_company_ref(
    p_table text,
    p_id uuid,
    p_company_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_ok boolean;
BEGIN
    IF p_id IS NULL THEN
        RETURN;
    END IF;
    IF p_table NOT IN (
        'contacts', 'warehouses', 'safes', 'sales_reps', 'items', 'units',
        'tax_rates', 'invoices', 'expense_categories', 'revenue_categories'
    ) THEN
        RAISE EXCEPTION 'Invalid reference table';
    END IF;
    EXECUTE format(
        'SELECT EXISTS (SELECT 1 FROM public.%I WHERE id = $1 AND company_id = $2)',
        p_table
    ) INTO v_ok USING p_id, p_company_id;
    IF NOT v_ok THEN
        RAISE EXCEPTION 'Invalid reference in %', p_table USING ERRCODE = '42501';
    END IF;
END;
$$;

-- Per-safe ledger account (child of "الأصول المتداولة")
CREATE OR REPLACE FUNCTION public._create_safe_account(
    p_company_id uuid,
    p_name text,
    p_safe_type text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_parent uuid;
    v_base text;
    v_seq integer;
    v_code text;
    v_id uuid;
    v_prefix text;
BEGIN
    SELECT id INTO v_parent
    FROM public.accounts
    WHERE company_id = p_company_id AND system_key = 'group_current_assets'
    LIMIT 1;

    v_base := CASE WHEN p_safe_type = 'cash' THEN '1101' ELSE '1102' END;
    v_prefix := CASE p_safe_type
        WHEN 'cash' THEN 'خزينة - '
        WHEN 'bank' THEN 'بنك - '
        ELSE 'محفظة - '
    END;

    SELECT COALESCE(MAX((substring(code from '^[0-9]+-([0-9]+)$'))::int), 0) + 1
    INTO v_seq
    FROM public.accounts
    WHERE company_id = p_company_id AND code LIKE v_base || '-%';

    v_code := v_base || '-' || lpad(v_seq::text, 2, '0');

    INSERT INTO public.accounts (
        company_id, code, name_ar, parent_id, account_type, normal_balance,
        is_group, is_system, system_key
    )
    VALUES (
        p_company_id, v_code, v_prefix || p_name, v_parent, 'asset', 'debit',
        false, true, NULL
    )
    RETURNING id INTO v_id;

    RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public._resolve_safe_account(
    p_company_id uuid,
    p_safe_id uuid
)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT COALESCE(
        s.account_id,
        (
            SELECT a.id
            FROM public.accounts a
            WHERE a.company_id = s.company_id
              AND a.system_key = CASE WHEN s.safe_type = 'cash' THEN 'cash_main' ELSE 'bank_main' END
            LIMIT 1
        )
    )
    FROM public.safes s
    WHERE s.id = p_safe_id AND s.company_id = p_company_id;
$$;

-- Lock down internal functions (SECURITY DEFINER functions in public are exposed via PostgREST)
REVOKE ALL ON FUNCTION public._apply_stock_delta(uuid, uuid, uuid, numeric, numeric, text, uuid, text, uuid)
    FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_next_document_number(uuid, text, text)
    FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.seed_company_chart_of_accounts(uuid)
    FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._assert_company_ref(text, uuid, uuid)
    FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._create_safe_account(uuid, text, text)
    FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._resolve_safe_account(uuid, uuid)
    FROM PUBLIC, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 2. RLS: NO DIRECT CLIENT WRITES ON FINANCIAL TABLES (RPC only)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "invoices_write_staff" ON public.invoices;
DROP POLICY IF EXISTS "invoice_items_write_staff" ON public.invoice_items;
DROP POLICY IF EXISTS "cash_tx_write_staff" ON public.cash_transactions;
DROP POLICY IF EXISTS "item_wh_stock_write_staff" ON public.item_warehouse_stock;
-- Companies are created only via create_company_onboarding (SECURITY DEFINER)
DROP POLICY IF EXISTS "companies_insert_authenticated" ON public.companies;

-- ----------------------------------------------------------------------------
-- 3. PROTECTED COLUMNS (balances, stock, cost, subscription)
--    Blocked for client roles; RPCs run as the function owner and pass.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_protected_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
    IF current_user NOT IN ('authenticated', 'anon') THEN
        RETURN NEW;
    END IF;

    IF TG_TABLE_NAME IN ('safes', 'contacts') THEN
        IF TG_OP = 'INSERT' THEN
            NEW.current_balance := 0;
            NEW.opening_balance := 0;
        ELSIF NEW.current_balance IS DISTINCT FROM OLD.current_balance
           OR NEW.opening_balance IS DISTINCT FROM OLD.opening_balance THEN
            RAISE EXCEPTION 'الأرصدة تُدار تلقائياً من النظام ولا يمكن تعديلها مباشرة'
                USING ERRCODE = '42501';
        END IF;
    ELSIF TG_TABLE_NAME = 'items' THEN
        IF TG_OP = 'INSERT' THEN
            NEW.current_stock := 0;
            NEW.avg_cost := 0;
        ELSIF NEW.current_stock IS DISTINCT FROM OLD.current_stock
           OR NEW.avg_cost IS DISTINCT FROM OLD.avg_cost THEN
            RAISE EXCEPTION 'رصيد المخزون ومتوسط التكلفة يُداران تلقائياً من النظام'
                USING ERRCODE = '42501';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_safes ON public.safes;
CREATE TRIGGER trg_guard_safes
    BEFORE INSERT OR UPDATE ON public.safes
    FOR EACH ROW EXECUTE FUNCTION public.guard_protected_columns();

DROP TRIGGER IF EXISTS trg_guard_contacts ON public.contacts;
CREATE TRIGGER trg_guard_contacts
    BEFORE INSERT OR UPDATE ON public.contacts
    FOR EACH ROW EXECUTE FUNCTION public.guard_protected_columns();

DROP TRIGGER IF EXISTS trg_guard_items ON public.items;
CREATE TRIGGER trg_guard_items
    BEFORE INSERT OR UPDATE ON public.items
    FOR EACH ROW EXECUTE FUNCTION public.guard_protected_columns();

-- Subscription fields: only platform admins / service role may change them
CREATE OR REPLACE FUNCTION public.guard_company_protected_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
    IF current_user IN ('authenticated', 'anon') AND NOT public.is_platform_admin() THEN
        IF NEW.plan_id IS DISTINCT FROM OLD.plan_id
           OR NEW.subscription_status IS DISTINCT FROM OLD.subscription_status
           OR NEW.subscription_ends_at IS DISTINCT FROM OLD.subscription_ends_at
           OR NEW.created_by IS DISTINCT FROM OLD.created_by THEN
            RAISE EXCEPTION 'بيانات الاشتراك تُدار من إدارة المنصة فقط'
                USING ERRCODE = '42501';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_companies_guard_protected ON public.companies;
CREATE TRIGGER trg_companies_guard_protected
    BEFORE UPDATE ON public.companies
    FOR EACH ROW EXECUTE FUNCTION public.guard_company_protected_columns();

-- ----------------------------------------------------------------------------
-- 4. NEGATIVE STOCK GUARD (honours companies.settings_json.allow_negative_stock)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_negative_stock()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_allow boolean;
BEGIN
    IF NEW.current_stock < 0 AND NEW.current_stock < OLD.current_stock THEN
        SELECT COALESCE((c.settings_json->>'allow_negative_stock')::boolean, false)
        INTO v_allow
        FROM public.companies c
        WHERE c.id = NEW.company_id;

        IF NOT COALESCE(v_allow, false) THEN
            RAISE EXCEPTION 'الرصيد غير كافٍ للصنف: %', NEW.name_ar;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_items_guard_negative_stock ON public.items;
CREATE TRIGGER trg_items_guard_negative_stock
    BEFORE UPDATE OF current_stock ON public.items
    FOR EACH ROW EXECUTE FUNCTION public.guard_negative_stock();

-- ----------------------------------------------------------------------------
-- 5. JOURNAL ENTRY BALANCE CHECK (evaluated at COMMIT)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.check_journal_balanced()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_diff numeric;
BEGIN
    SELECT COALESCE(SUM(debit), 0) - COALESCE(SUM(credit), 0)
    INTO v_diff
    FROM public.journal_entry_lines
    WHERE journal_entry_id = NEW.journal_entry_id;

    IF ROUND(v_diff, 2) <> 0 THEN
        RAISE EXCEPTION 'القيد المحاسبي غير متوازن (الفرق: %)', v_diff;
    END IF;
    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_journal_balanced ON public.journal_entry_lines;
CREATE CONSTRAINT TRIGGER trg_journal_balanced
    AFTER INSERT ON public.journal_entry_lines
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION public.check_journal_balanced();

-- ----------------------------------------------------------------------------
-- 6. PER-SAFE LEDGER ACCOUNTS
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.trg_safes_assign_account()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NEW.account_id IS NULL THEN
        IF NEW.is_default AND NEW.safe_type = 'cash' THEN
            SELECT id INTO NEW.account_id
            FROM public.accounts
            WHERE company_id = NEW.company_id AND system_key = 'cash_main'
            LIMIT 1;
        END IF;
        IF NEW.account_id IS NULL THEN
            NEW.account_id := public._create_safe_account(NEW.company_id, NEW.name_ar, NEW.safe_type);
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_safes_assign_account ON public.safes;
CREATE TRIGGER trg_safes_assign_account
    BEFORE INSERT ON public.safes
    FOR EACH ROW EXECUTE FUNCTION public.trg_safes_assign_account();

-- Backfill existing safes without an account
DO $$
DECLARE
    r record;
    v_acc uuid;
BEGIN
    FOR r IN
        SELECT id, company_id, name_ar, safe_type, is_default
        FROM public.safes
        WHERE account_id IS NULL
        ORDER BY created_at
    LOOP
        v_acc := NULL;
        IF r.is_default AND r.safe_type = 'cash' THEN
            SELECT id INTO v_acc
            FROM public.accounts
            WHERE company_id = r.company_id AND system_key = 'cash_main'
            LIMIT 1;
        END IF;
        IF v_acc IS NULL THEN
            v_acc := public._create_safe_account(r.company_id, r.name_ar, r.safe_type);
        END IF;
        UPDATE public.safes SET account_id = v_acc WHERE id = r.id;
    END LOOP;
END;
$$;

-- ----------------------------------------------------------------------------
-- 7. CASH VOUCHER RPC (validated references, per-safe accounts, balanced entries)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.save_cash_transaction_rpc(p_payload jsonb)
RETURNS public.cash_transactions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id uuid := auth.uid();
    v_company_id uuid := NULLIF(p_payload->>'company_id', '')::uuid;
    v_type text := p_payload->>'voucher_type';
    v_date date := COALESCE(NULLIF(p_payload->>'voucher_date', '')::date, CURRENT_DATE);
    v_safe_id uuid := NULLIF(p_payload->>'safe_id', '')::uuid;
    v_target_id uuid := NULLIF(p_payload->>'target_safe_id', '')::uuid;
    v_contact_id uuid := NULLIF(p_payload->>'contact_id', '')::uuid;
    v_exp_cat_id uuid := NULLIF(p_payload->>'expense_category_id', '')::uuid;
    v_rev_cat_id uuid := NULLIF(p_payload->>'revenue_category_id', '')::uuid;
    v_invoice_id uuid := NULLIF(p_payload->>'invoice_id', '')::uuid;
    v_amount numeric(14, 2) := ROUND(COALESCE((p_payload->>'amount')::numeric, 0), 2);
    v_discount numeric(14, 2) := ROUND(COALESCE((p_payload->>'discount_amount')::numeric, 0), 2);
    v_notes text := NULLIF(trim(coalesce(p_payload->>'notes', '')), '');

    v_prefix text;
    v_voucher_no text;
    v_tx public.cash_transactions%ROWTYPE;
    v_entry_id uuid;
    v_safe_acc uuid;
    v_target_acc uuid;
    v_cat_acc uuid;
    v_acc_ar uuid;
    v_acc_ap uuid;
    v_acc_exp uuid;
    v_acc_rev uuid;
    v_acc_disc uuid;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;
    IF v_company_id IS NULL
       OR NOT public.has_company_role(v_company_id, ARRAY['owner', 'admin', 'accountant', 'cashier']) THEN
        RAISE EXCEPTION 'Unauthorized';
    END IF;
    IF v_type IS NULL OR v_type NOT IN ('receipt', 'payment', 'expense', 'revenue', 'transfer') THEN
        RAISE EXCEPTION 'Invalid voucher type';
    END IF;
    IF v_amount <= 0 THEN
        RAISE EXCEPTION 'Amount must be greater than zero';
    END IF;
    IF v_discount < 0 THEN
        RAISE EXCEPTION 'Discount cannot be negative';
    END IF;

    -- Reference validation (same company only)
    IF v_safe_id IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.safes
        WHERE id = v_safe_id AND company_id = v_company_id AND is_active
    ) THEN
        RAISE EXCEPTION 'Safe not found';
    END IF;
    PERFORM public._assert_company_ref('invoices', v_invoice_id, v_company_id);

    IF v_type = 'transfer' THEN
        IF v_target_id IS NULL OR v_target_id = v_safe_id THEN
            RAISE EXCEPTION 'Target safe must be different from source safe';
        END IF;
        IF NOT EXISTS (
            SELECT 1 FROM public.safes
            WHERE id = v_target_id AND company_id = v_company_id AND is_active
        ) THEN
            RAISE EXCEPTION 'Target safe not found';
        END IF;
    ELSE
        v_target_id := NULL;
    END IF;

    IF v_type IN ('receipt', 'payment') THEN
        PERFORM public._assert_company_ref('contacts', v_contact_id, v_company_id);
    ELSE
        v_contact_id := NULL;
        v_discount := 0;
    END IF;

    IF v_type = 'expense' AND v_exp_cat_id IS NOT NULL THEN
        SELECT account_id INTO v_cat_acc
        FROM public.expense_categories
        WHERE id = v_exp_cat_id AND company_id = v_company_id;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'Invalid expense category';
        END IF;
    ELSE
        v_exp_cat_id := NULL;
    END IF;

    IF v_type = 'revenue' AND v_rev_cat_id IS NOT NULL THEN
        SELECT account_id INTO v_cat_acc
        FROM public.revenue_categories
        WHERE id = v_rev_cat_id AND company_id = v_company_id;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'Invalid revenue category';
        END IF;
    ELSE
        v_rev_cat_id := NULL;
    END IF;

    -- Accounts
    v_safe_acc := public._resolve_safe_account(v_company_id, v_safe_id);
    IF v_safe_acc IS NULL THEN
        RAISE EXCEPTION 'Cash account is missing for the selected safe';
    END IF;
    IF v_type = 'transfer' THEN
        v_target_acc := public._resolve_safe_account(v_company_id, v_target_id);
        IF v_target_acc IS NULL THEN
            RAISE EXCEPTION 'Cash account is missing for the target safe';
        END IF;
    END IF;

    SELECT id INTO v_acc_ar FROM public.accounts WHERE company_id = v_company_id AND system_key = 'ar_customers' LIMIT 1;
    SELECT id INTO v_acc_ap FROM public.accounts WHERE company_id = v_company_id AND system_key = 'ap_suppliers' LIMIT 1;
    SELECT id INTO v_acc_exp FROM public.accounts WHERE company_id = v_company_id AND system_key = 'operating_expenses' LIMIT 1;
    SELECT id INTO v_acc_rev FROM public.accounts WHERE company_id = v_company_id AND system_key = 'other_revenue' LIMIT 1;
    SELECT id INTO v_acc_disc FROM public.accounts WHERE company_id = v_company_id AND system_key = 'sales_discount' LIMIT 1;

    v_prefix := CASE v_type
        WHEN 'receipt' THEN 'REC'
        WHEN 'payment' THEN 'PAY'
        WHEN 'expense' THEN 'EXP'
        WHEN 'revenue' THEN 'REV'
        ELSE 'TRF'
    END;
    v_voucher_no := public.get_next_document_number(v_company_id, 'cash_' || v_type, v_prefix);

    INSERT INTO public.cash_transactions (
        company_id, voucher_no, voucher_type, voucher_date, safe_id, target_safe_id,
        contact_id, expense_category_id, revenue_category_id, invoice_id,
        amount, discount_amount, notes, created_by
    )
    VALUES (
        v_company_id, v_voucher_no, v_type, v_date, v_safe_id, v_target_id,
        v_contact_id, v_exp_cat_id, v_rev_cat_id, v_invoice_id,
        v_amount, v_discount, v_notes, v_user_id
    )
    RETURNING * INTO v_tx;

    -- Balances
    IF v_type IN ('receipt', 'revenue') THEN
        UPDATE public.safes SET current_balance = current_balance + v_amount WHERE id = v_safe_id;
        IF v_contact_id IS NOT NULL THEN
            UPDATE public.contacts SET current_balance = current_balance - (v_amount + v_discount) WHERE id = v_contact_id;
        END IF;
    ELSIF v_type IN ('payment', 'expense') THEN
        UPDATE public.safes SET current_balance = current_balance - v_amount WHERE id = v_safe_id;
        IF v_contact_id IS NOT NULL THEN
            UPDATE public.contacts SET current_balance = current_balance + (v_amount + v_discount) WHERE id = v_contact_id;
        END IF;
    ELSE
        UPDATE public.safes SET current_balance = current_balance - v_amount WHERE id = v_safe_id;
        UPDATE public.safes SET current_balance = current_balance + v_amount WHERE id = v_target_id;
    END IF;

    -- Journal entry (every branch is balanced; missing system accounts raise)
    INSERT INTO public.journal_entries (company_id, entry_no, entry_date, source_type, source_id, description, created_by)
    VALUES (v_company_id, 'JRN-' || v_voucher_no, v_date, 'cash_transaction', v_tx.id, COALESCE(v_notes, 'سند ' || v_voucher_no), v_user_id)
    RETURNING id INTO v_entry_id;

    IF v_type = 'receipt' THEN
        IF v_acc_ar IS NULL OR (v_discount > 0 AND v_acc_disc IS NULL) THEN
            RAISE EXCEPTION 'Required system accounts are missing';
        END IF;
        INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
        VALUES
            (v_company_id, v_entry_id, v_safe_acc, v_amount, 0, 'استلام نقدية - ' || v_voucher_no),
            (v_company_id, v_entry_id, v_acc_ar, 0, v_amount + v_discount, 'سداد عميل/جهة - ' || v_voucher_no);
        IF v_discount > 0 THEN
            INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
            VALUES (v_company_id, v_entry_id, v_acc_disc, v_discount, 0, 'خصم مسموح به - ' || v_voucher_no);
        END IF;

    ELSIF v_type = 'payment' THEN
        IF v_acc_ap IS NULL OR (v_discount > 0 AND v_acc_rev IS NULL) THEN
            RAISE EXCEPTION 'Required system accounts are missing';
        END IF;
        INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
        VALUES
            (v_company_id, v_entry_id, v_acc_ap, v_amount + v_discount, 0, 'سداد مورد/جهة - ' || v_voucher_no),
            (v_company_id, v_entry_id, v_safe_acc, 0, v_amount, 'دفع نقدية - ' || v_voucher_no);
        IF v_discount > 0 THEN
            INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
            VALUES (v_company_id, v_entry_id, v_acc_rev, 0, v_discount, 'خصم مكتسب - ' || v_voucher_no);
        END IF;

    ELSIF v_type = 'expense' THEN
        IF COALESCE(v_cat_acc, v_acc_exp) IS NULL THEN
            RAISE EXCEPTION 'Required system accounts are missing';
        END IF;
        INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
        VALUES
            (v_company_id, v_entry_id, COALESCE(v_cat_acc, v_acc_exp), v_amount, 0, 'مصروفات - ' || v_voucher_no),
            (v_company_id, v_entry_id, v_safe_acc, 0, v_amount, 'صرف من الخزينة - ' || v_voucher_no);

    ELSIF v_type = 'revenue' THEN
        IF COALESCE(v_cat_acc, v_acc_rev) IS NULL THEN
            RAISE EXCEPTION 'Required system accounts are missing';
        END IF;
        INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
        VALUES
            (v_company_id, v_entry_id, v_safe_acc, v_amount, 0, 'تحصيل إيراد - ' || v_voucher_no),
            (v_company_id, v_entry_id, COALESCE(v_cat_acc, v_acc_rev), 0, v_amount, 'إيرادات أخرى - ' || v_voucher_no);

    ELSE
        INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
        VALUES
            (v_company_id, v_entry_id, v_target_acc, v_amount, 0, 'تحويل وارد - ' || v_voucher_no),
            (v_company_id, v_entry_id, v_safe_acc, 0, v_amount, 'تحويل صادر - ' || v_voucher_no);
    END IF;

    RETURN v_tx;
END;
$$;

-- ----------------------------------------------------------------------------
-- 8. INVOICE RPC: VALIDATING WRAPPER AROUND THE EXISTING IMPLEMENTATION
--    The original body is kept as _save_invoice_core (rewritten in 011).
-- ----------------------------------------------------------------------------
DO $$
BEGIN
    IF to_regprocedure('public._save_invoice_core(jsonb)') IS NULL THEN
        ALTER FUNCTION public.save_invoice_rpc(jsonb) RENAME TO _save_invoice_core;
    END IF;
END;
$$;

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

    -- The document type cannot change on edit (stock/journal reversal depends on it)
    IF v_invoice_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM public.invoices
        WHERE id = v_invoice_id AND company_id = v_company AND invoice_type = v_type
    ) THEN
        RAISE EXCEPTION 'Invoice type cannot be changed';
    END IF;

    -- Temporary: WHT on returns is not modelled yet (handled in 011)
    IF v_type IN ('sale_return', 'purchase_return') THEN
        v_payload := jsonb_set(v_payload, '{wht_rate}', '0'::jsonb);
    END IF;

    RETURN public._save_invoice_core(v_payload);
END;
$$;

REVOKE ALL ON FUNCTION public._save_invoice_core(jsonb) FROM PUBLIC, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 9. STORAGE: item images only inside the user's own company folder
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "item_images_auth_upload" ON storage.objects;
CREATE POLICY "item_images_auth_upload" ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'item-images'
        AND CASE
            WHEN (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
            THEN public.has_company_role(((storage.foldername(name))[1])::uuid, ARRAY['owner', 'admin', 'accountant'])
            ELSE false
        END
    );

DROP POLICY IF EXISTS "item_images_auth_update" ON storage.objects;
CREATE POLICY "item_images_auth_update" ON storage.objects
    FOR UPDATE TO authenticated
    USING (
        bucket_id = 'item-images'
        AND CASE
            WHEN (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
            THEN public.has_company_role(((storage.foldername(name))[1])::uuid, ARRAY['owner', 'admin', 'accountant'])
            ELSE false
        END
    );

DROP POLICY IF EXISTS "item_images_auth_delete" ON storage.objects;
CREATE POLICY "item_images_auth_delete" ON storage.objects
    FOR DELETE TO authenticated
    USING (
        bucket_id = 'item-images'
        AND CASE
            WHEN (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
            THEN public.has_company_role(((storage.foldername(name))[1])::uuid, ARRAY['owner', 'admin', 'accountant'])
            ELSE false
        END
    );

-- ----------------------------------------------------------------------------
-- 10. EXECUTE GRANTS FOR PUBLIC RPCs (authenticated only)
-- ----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.create_company_onboarding(text, text, text, text, boolean, text, text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.set_item_opening_stock(uuid, uuid, numeric, numeric, uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.set_contact_opening_balance(uuid, uuid, numeric, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.set_safe_opening_balance(uuid, uuid, numeric) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.save_invoice_rpc(jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.save_cash_transaction_rpc(jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_bundle_available_stock(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.create_company_onboarding(text, text, text, text, boolean, text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_item_opening_stock(uuid, uuid, numeric, numeric, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_contact_opening_balance(uuid, uuid, numeric, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_safe_opening_balance(uuid, uuid, numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.save_invoice_rpc(jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.save_cash_transaction_rpc(jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_bundle_available_stock(uuid) TO authenticated;
