-- ============================================================================
-- Migration: 010c_batch_a_quick_fixes.sql
-- Batch A: category default commission, item<->supplier links,
-- bundles cannot have an opening stock (their stock is derived from components).
-- Idempotent: safe to re-run.
-- ============================================================================

-- 1. Default commission rate per category (fallback in the commission hierarchy)
ALTER TABLE public.categories
    ADD COLUMN IF NOT EXISTS default_commission_rate numeric(5, 2) NOT NULL DEFAULT 0
        CHECK (default_commission_rate >= 0 AND default_commission_rate <= 100);

-- 2. Item <-> supplier links
CREATE TABLE IF NOT EXISTS public.item_suppliers (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    item_id uuid NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
    contact_id uuid NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
    supplier_code text,
    is_preferred boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (item_id, contact_id)
);

CREATE INDEX IF NOT EXISTS idx_item_suppliers_company ON public.item_suppliers(company_id);
CREATE INDEX IF NOT EXISTS idx_item_suppliers_contact ON public.item_suppliers(contact_id);
CREATE INDEX IF NOT EXISTS idx_item_suppliers_code
    ON public.item_suppliers(company_id, supplier_code)
    WHERE supplier_code IS NOT NULL;
ALTER TABLE public.item_suppliers ENABLE ROW LEVEL SECURITY;

-- Item and supplier must belong to the same company as the row
CREATE OR REPLACE FUNCTION public.guard_item_supplier_company()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.items WHERE id = NEW.item_id AND company_id = NEW.company_id
    ) OR NOT EXISTS (
        SELECT 1 FROM public.contacts
        WHERE id = NEW.contact_id AND company_id = NEW.company_id AND type IN ('supplier', 'both')
    ) THEN
        RAISE EXCEPTION 'مرجع غير صالح: الصنف أو المورد لا يتبع هذه الشركة' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_item_suppliers_guard ON public.item_suppliers;
CREATE TRIGGER trg_item_suppliers_guard
    BEFORE INSERT OR UPDATE ON public.item_suppliers
    FOR EACH ROW EXECUTE FUNCTION public.guard_item_supplier_company();

DROP POLICY IF EXISTS "item_suppliers_select_member" ON public.item_suppliers;
CREATE POLICY "item_suppliers_select_member" ON public.item_suppliers
    FOR SELECT TO authenticated
    USING (public.is_company_member(company_id) OR public.is_platform_admin());

DROP POLICY IF EXISTS "item_suppliers_write_staff" ON public.item_suppliers;
CREATE POLICY "item_suppliers_write_staff" ON public.item_suppliers
    FOR ALL TO authenticated
    USING (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant']) OR public.is_platform_admin())
    WITH CHECK (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant']) OR public.is_platform_admin());

-- 3. Bundles have no opening stock: wrapper around the existing implementation
DO $$
BEGIN
    IF to_regprocedure('public._set_item_opening_stock_core(uuid, uuid, numeric, numeric, uuid, text)') IS NULL THEN
        ALTER FUNCTION public.set_item_opening_stock(uuid, uuid, numeric, numeric, uuid, text)
            RENAME TO _set_item_opening_stock_core;
    END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_item_opening_stock(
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
BEGIN
    IF NOT public.has_company_role(p_company_id, ARRAY['owner', 'admin', 'accountant']) THEN
        RAISE EXCEPTION 'Unauthorized';
    END IF;

    PERFORM public._assert_company_ref('items', p_item_id, p_company_id);
    PERFORM public._assert_company_ref('warehouses', p_warehouse_id, p_company_id);

    IF EXISTS (
        SELECT 1 FROM public.items
        WHERE id = p_item_id AND company_id = p_company_id AND item_type = 'bundle'
    ) THEN
        RAISE EXCEPTION 'الطقم لا يملك رصيداً افتتاحياً؛ رصيده يُحسب تلقائياً من مكوناته';
    END IF;

    PERFORM public._set_item_opening_stock_core(
        p_company_id, p_item_id, p_qty, p_unit_cost, p_warehouse_id, p_bin_location
    );
END;
$$;

REVOKE ALL ON FUNCTION public._set_item_opening_stock_core(uuid, uuid, numeric, numeric, uuid, text)
    FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_item_opening_stock(uuid, uuid, numeric, numeric, uuid, text)
    FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_item_opening_stock(uuid, uuid, numeric, numeric, uuid, text)
    TO authenticated;
