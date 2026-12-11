-- ============================================================================
-- Al Motkamel (البرنامج المحاسبي المتكامل SaaS)
-- Migration: 006_phase2_enhancements.sql
-- Warehouses, Item Bundles (Pro), Product Images/Notes, Contact Geo (Pro),
-- Technician/Broker Flag, and Plan Enforcement Triggers
-- ============================================================================

-- 1. Update plans.features_json for Pro-exclusive features
UPDATE public.plans
SET features_json = features_json || '{"bundles": false, "geo_distribution": false}'::jsonb
WHERE code IN ('free', 'growth');

UPDATE public.plans
SET features_json = features_json || '{"bundles": true, "geo_distribution": true}'::jsonb
WHERE code = 'pro';

-- 2. WAREHOUSES TABLE & DEFAULT SEEDING
CREATE TABLE IF NOT EXISTS public.warehouses (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    name_ar text NOT NULL,
    address text,
    is_default boolean NOT NULL DEFAULT false,
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (company_id, name_ar)
);

CREATE INDEX IF NOT EXISTS idx_warehouses_company ON public.warehouses(company_id);
ALTER TABLE public.warehouses ENABLE ROW LEVEL SECURITY;

-- Enforce multi-warehouse only on Pro plan (Free & Growth get 1 default warehouse)
CREATE OR REPLACE FUNCTION public.enforce_warehouse_plan()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_plan_code text;
    v_count integer;
BEGIN
    IF public.is_platform_admin() THEN
        RETURN NEW;
    END IF;

    SELECT p.code INTO v_plan_code
    FROM public.companies c
    JOIN public.plans p ON p.id = c.plan_id
    WHERE c.id = NEW.company_id;

    IF v_plan_code <> 'pro' THEN
        SELECT COUNT(*) INTO v_count
        FROM public.warehouses
        WHERE company_id = NEW.company_id;

        IF v_count >= 1 THEN
            RAISE EXCEPTION 'Multiple warehouses are available on the Pro plan only';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_warehouses_enforce_plan ON public.warehouses;
CREATE TRIGGER trg_warehouses_enforce_plan
    BEFORE INSERT ON public.warehouses
    FOR EACH ROW EXECUTE FUNCTION public.enforce_warehouse_plan();

-- Seed default warehouse for all existing companies that don't have one yet
INSERT INTO public.warehouses (company_id, name_ar, is_default)
SELECT c.id, 'المخزن الرئيسي', true
FROM public.companies c
WHERE NOT EXISTS (
    SELECT 1 FROM public.warehouses w WHERE w.company_id = c.id
);

-- Extend company insert trigger to also create default warehouse
CREATE OR REPLACE FUNCTION public.trg_after_company_insert_seed()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    PERFORM public.seed_company_chart_of_accounts(NEW.id);

    INSERT INTO public.warehouses (company_id, name_ar, is_default)
    VALUES (NEW.id, 'المخزن الرئيسي', true)
    ON CONFLICT (company_id, name_ar) DO NOTHING;

    RETURN NEW;
END;
$$;

-- 3. EXTEND ITEMS TABLE (item_type, image_url, notes, default_warehouse_id, bin_location)
ALTER TABLE public.items
    ADD COLUMN IF NOT EXISTS item_type text NOT NULL DEFAULT 'standard',
    ADD COLUMN IF NOT EXISTS image_url text,
    ADD COLUMN IF NOT EXISTS notes text,
    ADD COLUMN IF NOT EXISTS default_warehouse_id uuid REFERENCES public.warehouses(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS bin_location text;

ALTER TABLE public.items
    DROP CONSTRAINT IF EXISTS items_item_type_check;
ALTER TABLE public.items
    ADD CONSTRAINT items_item_type_check CHECK (item_type IN ('standard', 'bundle'));

-- Pro-only guard for bundle items
CREATE OR REPLACE FUNCTION public.enforce_pro_bundle_items()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_plan_code text;
BEGIN
    IF NEW.item_type = 'bundle' AND NOT public.is_platform_admin() THEN
        SELECT p.code INTO v_plan_code
        FROM public.companies c
        JOIN public.plans p ON p.id = c.plan_id
        WHERE c.id = NEW.company_id;

        IF v_plan_code <> 'pro' THEN
            RAISE EXCEPTION 'Bundle items are available on the Pro plan only';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_items_enforce_bundle_plan ON public.items;
CREATE TRIGGER trg_items_enforce_bundle_plan
    BEFORE INSERT OR UPDATE OF item_type ON public.items
    FOR EACH ROW EXECUTE FUNCTION public.enforce_pro_bundle_items();

-- 4. ITEM WAREHOUSE STOCK & BUNDLE COMPONENTS
CREATE TABLE IF NOT EXISTS public.item_warehouse_stock (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    item_id uuid NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
    warehouse_id uuid NOT NULL REFERENCES public.warehouses(id) ON DELETE CASCADE,
    current_stock numeric(14, 3) NOT NULL DEFAULT 0,
    bin_location text,
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (item_id, warehouse_id)
);

CREATE INDEX IF NOT EXISTS idx_item_wh_stock_company ON public.item_warehouse_stock(company_id);
CREATE INDEX IF NOT EXISTS idx_item_wh_stock_warehouse ON public.item_warehouse_stock(warehouse_id);
ALTER TABLE public.item_warehouse_stock ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.item_bundle_components (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    bundle_item_id uuid NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
    component_item_id uuid NOT NULL REFERENCES public.items(id) ON DELETE RESTRICT,
    qty_per_bundle numeric(14, 3) NOT NULL DEFAULT 1 CHECK (qty_per_bundle > 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (bundle_item_id, component_item_id),
    CHECK (bundle_item_id <> component_item_id)
);

CREATE INDEX IF NOT EXISTS idx_bundle_components_bundle ON public.item_bundle_components(bundle_item_id);
CREATE INDEX IF NOT EXISTS idx_bundle_components_component ON public.item_bundle_components(component_item_id);
ALTER TABLE public.item_bundle_components ENABLE ROW LEVEL SECURITY;

-- Function to compute available bundle sets dynamically from component stock
CREATE OR REPLACE FUNCTION public.get_bundle_available_stock(p_bundle_item_id uuid)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT COALESCE(
        MIN(FLOOR(comp.current_stock / bc.qty_per_bundle)),
        0
    )
    FROM public.item_bundle_components bc
    JOIN public.items comp ON comp.id = bc.component_item_id
    WHERE bc.bundle_item_id = p_bundle_item_id;
$$;

GRANT EXECUTE ON FUNCTION public.get_bundle_available_stock(uuid) TO authenticated;

-- 5. EXTEND STOCK MOVEMENTS WITH WAREHOUSE_ID
ALTER TABLE public.stock_movements
    ADD COLUMN IF NOT EXISTS warehouse_id uuid REFERENCES public.warehouses(id) ON DELETE SET NULL;

-- 6. UPDATE set_item_opening_stock TO SUPPORT WAREHOUSE, BIN LOCATION & BUNDLES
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
DECLARE
    v_user_id uuid := auth.uid();
    v_inv_acc uuid;
    v_eq_acc uuid;
    v_entry_id uuid;
    v_total_val numeric(14, 2);
    v_item public.items%ROWTYPE;
    v_wh_id uuid := p_warehouse_id;
    v_comp record;
    v_comp_qty numeric(14, 3);
BEGIN
    IF NOT public.has_company_role(p_company_id, ARRAY['owner', 'admin', 'accountant']) THEN
        RAISE EXCEPTION 'Unauthorized';
    END IF;

    IF p_qty < 0 OR p_unit_cost < 0 THEN
        RAISE EXCEPTION 'Quantity and cost must be non-negative';
    END IF;

    SELECT * INTO v_item
    FROM public.items
    WHERE id = p_item_id AND company_id = p_company_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Item not found';
    END IF;

    IF v_wh_id IS NULL THEN
        SELECT id INTO v_wh_id
        FROM public.warehouses
        WHERE company_id = p_company_id
        ORDER BY is_default DESC, created_at ASC
        LIMIT 1;
    END IF;

    IF v_item.item_type = 'bundle' THEN
        -- Distribute bundle opening stock into its individual components
        FOR v_comp IN
            SELECT bc.component_item_id, bc.qty_per_bundle, comp.purchase_price, comp.avg_cost
            FROM public.item_bundle_components bc
            JOIN public.items comp ON comp.id = bc.component_item_id
            WHERE bc.bundle_item_id = p_item_id
        LOOP
            v_comp_qty := ROUND(p_qty * v_comp.qty_per_bundle, 3);
            UPDATE public.items
            SET current_stock = current_stock + v_comp_qty,
                updated_at = now()
            WHERE id = v_comp.component_item_id;

            IF v_wh_id IS NOT NULL THEN
                INSERT INTO public.item_warehouse_stock (company_id, item_id, warehouse_id, current_stock)
                VALUES (p_company_id, v_comp.component_item_id, v_wh_id, v_comp_qty)
                ON CONFLICT (item_id, warehouse_id) DO UPDATE
                SET current_stock = public.item_warehouse_stock.current_stock + EXCLUDED.current_stock,
                    updated_at = now();
            END IF;

            INSERT INTO public.stock_movements (
                company_id, item_id, warehouse_id, movement_type, qty_in, qty_out, unit_cost, notes, created_by
            )
            VALUES (
                p_company_id, v_comp.component_item_id, v_wh_id, 'opening', v_comp_qty, 0,
                COALESCE(NULLIF(v_comp.avg_cost, 0), v_comp.purchase_price, 0),
                'رصيد افتتاحي من الطقم: ' || v_item.name_ar, v_user_id
            );
        END LOOP;

        UPDATE public.items
        SET default_warehouse_id = COALESCE(v_wh_id, default_warehouse_id),
            bin_location = COALESCE(NULLIF(trim(p_bin_location), ''), bin_location),
            updated_at = now()
        WHERE id = p_item_id;
    ELSE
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
            VALUES (p_company_id, p_item_id, v_wh_id, p_qty, NULLIF(trim(p_bin_location), ''))
            ON CONFLICT (item_id, warehouse_id) DO UPDATE
            SET current_stock = EXCLUDED.current_stock,
                bin_location = COALESCE(EXCLUDED.bin_location, public.item_warehouse_stock.bin_location),
                updated_at = now();
        END IF;

        INSERT INTO public.stock_movements (
            company_id, item_id, warehouse_id, movement_type, qty_in, qty_out, unit_cost, notes, created_by
        )
        VALUES (
            p_company_id, p_item_id, v_wh_id, 'opening', p_qty, 0, p_unit_cost, 'رصيد افتتاحي للمخزون', v_user_id
        );
    END IF;

    v_total_val := ROUND(p_qty * p_unit_cost, 2);
    IF v_total_val > 0 THEN
        SELECT id INTO v_inv_acc FROM public.accounts WHERE company_id = p_company_id AND system_key = 'inventory' LIMIT 1;
        SELECT id INTO v_eq_acc FROM public.accounts WHERE company_id = p_company_id AND system_key = 'opening_equity' LIMIT 1;

        IF v_inv_acc IS NOT NULL AND v_eq_acc IS NOT NULL THEN
            INSERT INTO public.journal_entries (company_id, entry_no, source_type, source_id, description, created_by)
            VALUES (p_company_id, 'OPN-STK-' || to_char(now(), 'YYYYMMDDHH24MISS'), 'opening_stock', p_item_id, 'رصيد افتتاحي للصنف: ' || v_item.name_ar, v_user_id)
            RETURNING id INTO v_entry_id;

            INSERT INTO public.journal_entry_lines (company_id, journal_entry_id, account_id, debit, credit, description)
            VALUES
                (p_company_id, v_entry_id, v_inv_acc, v_total_val, 0, 'مخزون أول المدة - ' || v_item.name_ar),
                (p_company_id, v_entry_id, v_eq_acc, 0, v_total_val, 'مقابل أرصدة افتتاحية');
        END IF;
    END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.set_item_opening_stock(uuid, uuid, numeric, numeric, uuid, text) TO authenticated;

-- 7. EXTEND CONTACTS (Geo Distribution for Pro + Technician/Broker Flag)
ALTER TABLE public.contacts
    ADD COLUMN IF NOT EXISTS governorate text,
    ADD COLUMN IF NOT EXISTS city_area text,
    ADD COLUMN IF NOT EXISTS location_url text,
    ADD COLUMN IF NOT EXISTS is_technician boolean NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS commission_rate numeric(5, 2) NOT NULL DEFAULT 0
        CHECK (commission_rate >= 0 AND commission_rate <= 100);

CREATE INDEX IF NOT EXISTS idx_contacts_governorate
    ON public.contacts(company_id, governorate)
    WHERE governorate IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_contacts_technician
    ON public.contacts(company_id, is_technician)
    WHERE is_technician = true;

-- Enforce Pro-only geographic distribution fields
CREATE OR REPLACE FUNCTION public.enforce_pro_contact_geo()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_plan_code text;
BEGIN
    IF (
        NULLIF(trim(coalesce(NEW.governorate, '')), '') IS NOT NULL
        OR NULLIF(trim(coalesce(NEW.city_area, '')), '') IS NOT NULL
        OR NULLIF(trim(coalesce(NEW.location_url, '')), '') IS NOT NULL
    ) AND NOT public.is_platform_admin() THEN
        SELECT p.code INTO v_plan_code
        FROM public.companies c
        JOIN public.plans p ON p.id = c.plan_id
        WHERE c.id = NEW.company_id;

        IF v_plan_code <> 'pro' THEN
            RAISE EXCEPTION 'Geographic distribution fields are available on the Pro plan only';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_contacts_enforce_geo_plan ON public.contacts;
CREATE TRIGGER trg_contacts_enforce_geo_plan
    BEFORE INSERT OR UPDATE OF governorate, city_area, location_url ON public.contacts
    FOR EACH ROW EXECUTE FUNCTION public.enforce_pro_contact_geo();

-- 8. RLS POLICIES FOR NEW TABLES
CREATE POLICY "warehouses_select_member" ON public.warehouses
    FOR SELECT TO authenticated
    USING (public.is_company_member(company_id) OR public.is_platform_admin());
CREATE POLICY "warehouses_write_staff" ON public.warehouses
    FOR ALL TO authenticated
    USING (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant']) OR public.is_platform_admin())
    WITH CHECK (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant']) OR public.is_platform_admin());

CREATE POLICY "item_wh_stock_select_member" ON public.item_warehouse_stock
    FOR SELECT TO authenticated
    USING (public.is_company_member(company_id) OR public.is_platform_admin());
CREATE POLICY "item_wh_stock_write_staff" ON public.item_warehouse_stock
    FOR ALL TO authenticated
    USING (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant']) OR public.is_platform_admin())
    WITH CHECK (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant']) OR public.is_platform_admin());

CREATE POLICY "bundle_components_select_member" ON public.item_bundle_components
    FOR SELECT TO authenticated
    USING (public.is_company_member(company_id) OR public.is_platform_admin());
CREATE POLICY "bundle_components_write_pro" ON public.item_bundle_components
    FOR ALL TO authenticated
    USING (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant']) OR public.is_platform_admin())
    WITH CHECK (
        (
            public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant'])
            AND EXISTS (
                SELECT 1
                FROM public.companies c
                JOIN public.plans p ON p.id = c.plan_id
                WHERE c.id = company_id AND p.code = 'pro'
            )
        )
        OR public.is_platform_admin()
    );

-- 9. STORAGE BUCKET FOR ITEM IMAGES (Safe idempotent creation)
INSERT INTO storage.buckets (id, name, public)
VALUES ('item-images', 'item-images', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "item_images_public_read" ON storage.objects;
CREATE POLICY "item_images_public_read" ON storage.objects
    FOR SELECT TO public
    USING (bucket_id = 'item-images');

DROP POLICY IF EXISTS "item_images_auth_upload" ON storage.objects;
CREATE POLICY "item_images_auth_upload" ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'item-images');

DROP POLICY IF EXISTS "item_images_auth_delete" ON storage.objects;
CREATE POLICY "item_images_auth_delete" ON storage.objects
    FOR DELETE TO authenticated
    USING (bucket_id = 'item-images');
