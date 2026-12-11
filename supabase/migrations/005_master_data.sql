-- ============================================================================
-- Al Motkamel (البرنامج المحاسبي المتكامل SaaS)
-- Migration: 005_master_data.sql
-- Phase 2: Master Data, Journal Foundation, Opening Balances RPCs & RLS
-- ============================================================================

-- ============================================================================
-- 1. JOURNAL ENTRIES & LINES (Accounting Engine Foundation)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.journal_entries (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    entry_no text NOT NULL,
    entry_date date NOT NULL DEFAULT CURRENT_DATE,
    source_type text NOT NULL,
    source_id uuid,
    description text,
    created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_journal_entries_company_date
    ON public.journal_entries(company_id, entry_date DESC);
ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.journal_entry_lines (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    journal_entry_id uuid NOT NULL REFERENCES public.journal_entries(id) ON DELETE CASCADE,
    account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE RESTRICT,
    debit numeric(14, 2) NOT NULL DEFAULT 0 CHECK (debit >= 0),
    credit numeric(14, 2) NOT NULL DEFAULT 0 CHECK (credit >= 0),
    description text
);

CREATE INDEX IF NOT EXISTS idx_journal_lines_entry
    ON public.journal_entry_lines(journal_entry_id);
CREATE INDEX IF NOT EXISTS idx_journal_lines_account
    ON public.journal_entry_lines(company_id, account_id);
ALTER TABLE public.journal_entry_lines ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 2. CATEGORIES & UNITS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.categories (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    name_ar text NOT NULL,
    description text,
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (company_id, name_ar)
);

CREATE INDEX IF NOT EXISTS idx_categories_company ON public.categories(company_id);
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.units (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    name_ar text NOT NULL,
    symbol text,
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (company_id, name_ar)
);

CREATE INDEX IF NOT EXISTS idx_units_company ON public.units(company_id);
ALTER TABLE public.units ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 3. ITEMS (Products & Inventory)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    code text NOT NULL,
    barcode text,
    name_ar text NOT NULL,
    category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
    unit_id uuid REFERENCES public.units(id) ON DELETE SET NULL,
    tax_rate_id uuid REFERENCES public.tax_rates(id) ON DELETE SET NULL,
    is_tax_exempt boolean NOT NULL DEFAULT false,
    purchase_price numeric(14, 2) NOT NULL DEFAULT 0 CHECK (purchase_price >= 0),
    avg_cost numeric(14, 4) NOT NULL DEFAULT 0 CHECK (avg_cost >= 0),
    sale_price numeric(14, 2) NOT NULL DEFAULT 0 CHECK (sale_price >= 0),
    wholesale_price numeric(14, 2) NOT NULL DEFAULT 0 CHECK (wholesale_price >= 0),
    min_stock numeric(14, 3) NOT NULL DEFAULT 0 CHECK (min_stock >= 0),
    current_stock numeric(14, 3) NOT NULL DEFAULT 0,
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (company_id, code)
);

CREATE INDEX IF NOT EXISTS idx_items_company ON public.items(company_id);
CREATE INDEX IF NOT EXISTS idx_items_barcode ON public.items(company_id, barcode) WHERE barcode IS NOT NULL;
ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_items_updated_at
    BEFORE UPDATE ON public.items
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================================
-- 4. STOCK MOVEMENTS (كارت الصنف)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.stock_movements (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    item_id uuid NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
    movement_type text NOT NULL CHECK (movement_type IN ('opening', 'purchase', 'sale', 'purchase_return', 'sale_return', 'adjustment')),
    qty_in numeric(14, 3) NOT NULL DEFAULT 0 CHECK (qty_in >= 0),
    qty_out numeric(14, 3) NOT NULL DEFAULT 0 CHECK (qty_out >= 0),
    unit_cost numeric(14, 4) NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
    reference_id uuid,
    notes text,
    created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_stock_movements_item ON public.stock_movements(company_id, item_id, created_at DESC);
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 5. SALES REPS & CONTACTS (Customers / Suppliers / Both)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.sales_reps (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    name text NOT NULL,
    phone text,
    commission_rate numeric(5, 2) NOT NULL DEFAULT 0 CHECK (commission_rate >= 0 AND commission_rate <= 100),
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sales_reps_company ON public.sales_reps(company_id);
ALTER TABLE public.sales_reps ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.contacts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    name text NOT NULL,
    phone text,
    address text,
    tax_number text,
    type text NOT NULL CHECK (type IN ('customer', 'supplier', 'both')),
    sales_rep_id uuid REFERENCES public.sales_reps(id) ON DELETE SET NULL,
    opening_balance numeric(14, 2) NOT NULL DEFAULT 0,
    current_balance numeric(14, 2) NOT NULL DEFAULT 0,
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_contacts_company ON public.contacts(company_id);
CREATE INDEX IF NOT EXISTS idx_contacts_type ON public.contacts(company_id, type);
ALTER TABLE public.contacts ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_contacts_updated_at
    BEFORE UPDATE ON public.contacts
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================================
-- 6. SAFES, EXPENSE CATEGORIES & REVENUE CATEGORIES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.safes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    name_ar text NOT NULL,
    safe_type text NOT NULL DEFAULT 'cash' CHECK (safe_type IN ('cash', 'bank', 'wallet')),
    account_id uuid REFERENCES public.accounts(id) ON DELETE RESTRICT,
    opening_balance numeric(14, 2) NOT NULL DEFAULT 0,
    current_balance numeric(14, 2) NOT NULL DEFAULT 0,
    is_default boolean NOT NULL DEFAULT false,
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (company_id, name_ar)
);

CREATE INDEX IF NOT EXISTS idx_safes_company ON public.safes(company_id);
ALTER TABLE public.safes ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.expense_categories (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    name_ar text NOT NULL,
    account_id uuid REFERENCES public.accounts(id) ON DELETE RESTRICT,
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (company_id, name_ar)
);

CREATE INDEX IF NOT EXISTS idx_expense_categories_company ON public.expense_categories(company_id);
ALTER TABLE public.expense_categories ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.revenue_categories (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    name_ar text NOT NULL,
    account_id uuid REFERENCES public.accounts(id) ON DELETE RESTRICT,
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (company_id, name_ar)
);

CREATE INDEX IF NOT EXISTS idx_revenue_categories_company ON public.revenue_categories(company_id);
ALTER TABLE public.revenue_categories ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 7. OPENING BALANCES ATOMIC RPC FUNCTIONS
-- ============================================================================

-- 7.1 Opening Stock for an Item
CREATE OR REPLACE FUNCTION public.set_item_opening_stock(
    p_company_id uuid,
    p_item_id uuid,
    p_qty numeric,
    p_unit_cost numeric
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id uuid := auth.uid();
    v_inv_acc uuid;
    v_eq_acc uuid;
    v_entry_id uuid;
    v_total_val numeric(14, 2);
    v_item_name text;
BEGIN
    IF NOT public.has_company_role(p_company_id, ARRAY['owner', 'admin', 'accountant']) THEN
        RAISE EXCEPTION 'Unauthorized';
    END IF;

    IF p_qty < 0 OR p_unit_cost < 0 THEN
        RAISE EXCEPTION 'Quantity and cost must be non-negative';
    END IF;

    SELECT name_ar INTO v_item_name
    FROM public.items
    WHERE id = p_item_id AND company_id = p_company_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Item not found';
    END IF;

    UPDATE public.items
    SET current_stock = p_qty,
        avg_cost = p_unit_cost,
        purchase_price = CASE WHEN p_unit_cost > 0 THEN p_unit_cost ELSE purchase_price END,
        updated_at = now()
    WHERE id = p_item_id AND company_id = p_company_id;

    INSERT INTO public.stock_movements (
        company_id, item_id, movement_type, qty_in, qty_out, unit_cost, notes, created_by
    )
    VALUES (
        p_company_id, p_item_id, 'opening', p_qty, 0, p_unit_cost, 'رصيد افتتاحي للمخزون', v_user_id
    );

    v_total_val := ROUND(p_qty * p_unit_cost, 2);
    IF v_total_val > 0 THEN
        SELECT id INTO v_inv_acc FROM public.accounts WHERE company_id = p_company_id AND system_key = 'inventory' LIMIT 1;
        SELECT id INTO v_eq_acc FROM public.accounts WHERE company_id = p_company_id AND system_key = 'opening_equity' LIMIT 1;

        IF v_inv_acc IS NOT NULL AND v_eq_acc IS NOT NULL THEN
            INSERT INTO public.journal_entries (company_id, entry_no, source_type, source_id, description, created_by)
            VALUES (p_company_id, 'OPN-STK-' || to_char(now(), 'YYYYMMDDHH24MISS'), 'opening_stock', p_item_id, 'رصيد افتتاحي للصنف: ' || v_item_name, v_user_id)
            RETURNING id INTO v_entry_id;

            INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
            VALUES
                (p_company_id, v_entry_id, v_inv_acc, v_total_val, 0, 'مخزون أول المدة - ' || v_item_name),
                (p_company_id, v_entry_id, v_eq_acc, 0, v_total_val, 'مقابل أرصدة افتتاحية');
        END IF;
    END IF;
END;
$$;

-- 7.2 Opening Balance for a Contact (positive = debit/receivable, negative = credit/payable)
CREATE OR REPLACE FUNCTION public.set_contact_opening_balance(
    p_company_id uuid,
    p_contact_id uuid,
    p_amount numeric,
    p_direction text -- 'debit' (عليه لنا) or 'credit' (له عندنا)
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id uuid := auth.uid();
    v_signed_amount numeric(14, 2);
    v_contact_name text;
    v_contact_type text;
    v_target_acc uuid;
    v_eq_acc uuid;
    v_entry_id uuid;
BEGIN
    IF NOT public.has_company_role(p_company_id, ARRAY['owner', 'admin', 'accountant']) THEN
        RAISE EXCEPTION 'Unauthorized';
    END IF;

    IF p_amount < 0 THEN
        RAISE EXCEPTION 'Amount must be non-negative';
    END IF;

    SELECT name, type INTO v_contact_name, v_contact_type
    FROM public.contacts
    WHERE id = p_contact_id AND company_id = p_company_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Contact not found';
    END IF;

    v_signed_amount := CASE WHEN p_direction = 'credit' THEN -ROUND(p_amount, 2) ELSE ROUND(p_amount, 2) END;

    UPDATE public.contacts
    SET opening_balance = v_signed_amount,
        current_balance = v_signed_amount,
        updated_at = now()
    WHERE id = p_contact_id AND company_id = p_company_id;

    IF p_amount > 0 THEN
        SELECT id INTO v_eq_acc FROM public.accounts WHERE company_id = p_company_id AND system_key = 'opening_equity' LIMIT 1;
        IF p_direction = 'debit' THEN
            SELECT id INTO v_target_acc FROM public.accounts WHERE company_id = p_company_id AND system_key = 'ar_customers' LIMIT 1;
        ELSE
            SELECT id INTO v_target_acc FROM public.accounts WHERE company_id = p_company_id AND system_key = 'ap_suppliers' LIMIT 1;
        END IF;

        IF v_target_acc IS NOT NULL AND v_eq_acc IS NOT NULL THEN
            INSERT INTO public.journal_entries (company_id, entry_no, source_type, source_id, description, created_by)
            VALUES (p_company_id, 'OPN-CNT-' || to_char(now(), 'YYYYMMDDHH24MISS'), 'opening_contact', p_contact_id, 'رصيد افتتاحي: ' || v_contact_name, v_user_id)
            RETURNING id INTO v_entry_id;

            IF p_direction = 'debit' THEN
                INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
                VALUES
                    (p_company_id, v_entry_id, v_target_acc, ROUND(p_amount, 2), 0, 'رصيد مدين افتتاحي - ' || v_contact_name),
                    (p_company_id, v_entry_id, v_eq_acc, 0, ROUND(p_amount, 2), 'مقابل أرصدة افتتاحية');
            ELSE
                INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
                VALUES
                    (p_company_id, v_entry_id, v_eq_acc, ROUND(p_amount, 2), 0, 'مقابل أرصدة افتتاحية'),
                    (p_company_id, v_entry_id, v_target_acc, 0, ROUND(p_amount, 2), 'رصيد دائن افتتاحي - ' || v_contact_name);
            END IF;
        END IF;
    END IF;
END;
$$;

-- 7.3 Opening Balance for a Safe
CREATE OR REPLACE FUNCTION public.set_safe_opening_balance(
    p_company_id uuid,
    p_safe_id uuid,
    p_amount numeric
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id uuid := auth.uid();
    v_safe_name text;
    v_safe_type text;
    v_safe_acc uuid;
    v_eq_acc uuid;
    v_entry_id uuid;
BEGIN
    IF NOT public.has_company_role(p_company_id, ARRAY['owner', 'admin', 'accountant']) THEN
        RAISE EXCEPTION 'Unauthorized';
    END IF;

    IF p_amount < 0 THEN
        RAISE EXCEPTION 'Amount must be non-negative';
    END IF;

    SELECT name_ar, safe_type, account_id INTO v_safe_name, v_safe_type, v_safe_acc
    FROM public.safes
    WHERE id = p_safe_id AND company_id = p_company_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Safe not found';
    END IF;

    UPDATE public.safes
    SET opening_balance = ROUND(p_amount, 2),
        current_balance = ROUND(p_amount, 2)
    WHERE id = p_safe_id AND company_id = p_company_id;

    IF p_amount > 0 THEN
        IF v_safe_acc IS NULL THEN
            SELECT id INTO v_safe_acc
            FROM public.accounts
            WHERE company_id = p_company_id
              AND system_key = CASE WHEN v_safe_type = 'cash' THEN 'cash_main' ELSE 'bank_main' END
            LIMIT 1;
        END IF;
        SELECT id INTO v_eq_acc FROM public.accounts WHERE company_id = p_company_id AND system_key = 'opening_equity' LIMIT 1;

        IF v_safe_acc IS NOT NULL AND v_eq_acc IS NOT NULL THEN
            INSERT INTO public.journal_entries (company_id, entry_no, source_type, source_id, description, created_by)
            VALUES (p_company_id, 'OPN-SAF-' || to_char(now(), 'YYYYMMDDHH24MISS'), 'opening_safe', p_safe_id, 'رصيد افتتاحي للخزينة: ' || v_safe_name, v_user_id)
            RETURNING id INTO v_entry_id;

            INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
            VALUES
                (p_company_id, v_entry_id, v_safe_acc, ROUND(p_amount, 2), 0, 'نقدية/بنك أول المدة - ' || v_safe_name),
                (p_company_id, v_entry_id, v_eq_acc, 0, ROUND(p_amount, 2), 'مقابل أرصدة افتتاحية');
        END IF;
    END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.set_item_opening_stock(uuid, uuid, numeric, numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_contact_opening_balance(uuid, uuid, numeric, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_safe_opening_balance(uuid, uuid, numeric) TO authenticated;

-- ============================================================================
-- 8. ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

-- journal_entries & lines
CREATE POLICY "journal_entries_select_member" ON public.journal_entries
    FOR SELECT TO authenticated
    USING (public.is_company_member(company_id) OR public.is_platform_admin());

CREATE POLICY "journal_entry_lines_select_member" ON public.journal_entry_lines
    FOR SELECT TO authenticated
    USING (public.is_company_member(company_id) OR public.is_platform_admin());

-- categories
CREATE POLICY "categories_select_member" ON public.categories
    FOR SELECT TO authenticated
    USING (public.is_company_member(company_id) OR public.is_platform_admin());
CREATE POLICY "categories_write_staff" ON public.categories
    FOR ALL TO authenticated
    USING (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant']) OR public.is_platform_admin())
    WITH CHECK (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant']) OR public.is_platform_admin());

-- units
CREATE POLICY "units_select_member" ON public.units
    FOR SELECT TO authenticated
    USING (public.is_company_member(company_id) OR public.is_platform_admin());
CREATE POLICY "units_write_staff" ON public.units
    FOR ALL TO authenticated
    USING (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant']) OR public.is_platform_admin())
    WITH CHECK (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant']) OR public.is_platform_admin());

-- items (with plan limit check on insert)
CREATE POLICY "items_select_member" ON public.items
    FOR SELECT TO authenticated
    USING (public.is_company_member(company_id) OR public.is_platform_admin());
CREATE POLICY "items_insert_limit" ON public.items
    FOR INSERT TO authenticated
    WITH CHECK (
        (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant']) AND public.check_plan_limit(company_id, 'items'))
        OR public.is_platform_admin()
    );
CREATE POLICY "items_update_staff" ON public.items
    FOR UPDATE TO authenticated
    USING (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant']) OR public.is_platform_admin())
    WITH CHECK (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant']) OR public.is_platform_admin());
CREATE POLICY "items_delete_admin" ON public.items
    FOR DELETE TO authenticated
    USING (public.has_company_role(company_id, ARRAY['owner', 'admin']) OR public.is_platform_admin());

-- stock_movements
CREATE POLICY "stock_movements_select_member" ON public.stock_movements
    FOR SELECT TO authenticated
    USING (public.is_company_member(company_id) OR public.is_platform_admin());

-- sales_reps
CREATE POLICY "sales_reps_select_member" ON public.sales_reps
    FOR SELECT TO authenticated
    USING (public.is_company_member(company_id) OR public.is_platform_admin());
CREATE POLICY "sales_reps_write_staff" ON public.sales_reps
    FOR ALL TO authenticated
    USING (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant']) OR public.is_platform_admin())
    WITH CHECK (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant']) OR public.is_platform_admin());

-- contacts (with plan limit check on insert)
CREATE POLICY "contacts_select_member" ON public.contacts
    FOR SELECT TO authenticated
    USING (public.is_company_member(company_id) OR public.is_platform_admin());
CREATE POLICY "contacts_insert_limit" ON public.contacts
    FOR INSERT TO authenticated
    WITH CHECK (
        (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant', 'cashier']) AND public.check_plan_limit(company_id, 'contacts'))
        OR public.is_platform_admin()
    );
CREATE POLICY "contacts_update_staff" ON public.contacts
    FOR UPDATE TO authenticated
    USING (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant', 'cashier']) OR public.is_platform_admin())
    WITH CHECK (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant', 'cashier']) OR public.is_platform_admin());
CREATE POLICY "contacts_delete_admin" ON public.contacts
    FOR DELETE TO authenticated
    USING (public.has_company_role(company_id, ARRAY['owner', 'admin']) OR public.is_platform_admin());

-- safes
CREATE POLICY "safes_select_member" ON public.safes
    FOR SELECT TO authenticated
    USING (public.is_company_member(company_id) OR public.is_platform_admin());
CREATE POLICY "safes_write_staff" ON public.safes
    FOR ALL TO authenticated
    USING (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant']) OR public.is_platform_admin())
    WITH CHECK (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant']) OR public.is_platform_admin());

-- expense_categories
CREATE POLICY "expense_categories_select_member" ON public.expense_categories
    FOR SELECT TO authenticated
    USING (public.is_company_member(company_id) OR public.is_platform_admin());
CREATE POLICY "expense_categories_write_staff" ON public.expense_categories
    FOR ALL TO authenticated
    USING (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant']) OR public.is_platform_admin())
    WITH CHECK (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant']) OR public.is_platform_admin());

-- revenue_categories
CREATE POLICY "revenue_categories_select_member" ON public.revenue_categories
    FOR SELECT TO authenticated
    USING (public.is_company_member(company_id) OR public.is_platform_admin());
CREATE POLICY "revenue_categories_write_staff" ON public.revenue_categories
    FOR ALL TO authenticated
    USING (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant']) OR public.is_platform_admin())
    WITH CHECK (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant']) OR public.is_platform_admin());
