-- ============================================================================
-- Migration: 010e_bundle_totals_cost_only.sql
-- Purpose: bundle cost is always derived from components, while sale and
--          wholesale prices stay editable (T7 decision).
--
-- Replaces section 4 of 010c: the old version rewrote sale_price and
-- wholesale_price on every component change, which made a manual bundle
-- price impossible to keep.
--
-- Safe to run after 010c (whether section 4 was applied or not).
-- ============================================================================

-- 1. Cost only: purchase_price = sum(component cost * qty)
CREATE OR REPLACE FUNCTION public.recalc_bundle_totals(p_bundle_item_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_cost numeric;
BEGIN
    SELECT
        COALESCE(SUM(COALESCE(c.avg_cost, c.purchase_price) * bc.qty_per_bundle), 0)
    INTO v_cost
    FROM public.item_bundle_components bc
    JOIN public.items c ON c.id = bc.component_item_id
    WHERE bc.bundle_item_id = p_bundle_item_id;

    UPDATE public.items
    SET purchase_price = v_cost
    WHERE id = p_bundle_item_id
      AND item_type = 'bundle'
      AND purchase_price IS DISTINCT FROM v_cost;
END;
$$;

REVOKE ALL ON FUNCTION public.recalc_bundle_totals(uuid)
    FROM PUBLIC, anon, authenticated;

-- 2. Refresh cost when components change or a component cost changes.
--    Sale/wholesale changes are intentionally ignored.
CREATE OR REPLACE FUNCTION public.sync_bundle_totals_from_component()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF TG_TABLE_NAME = 'item_bundle_components' THEN
        IF TG_OP <> 'INSERT' THEN
            PERFORM public.recalc_bundle_totals(OLD.bundle_item_id);
        END IF;
        IF TG_OP <> 'DELETE' THEN
            PERFORM public.recalc_bundle_totals(NEW.bundle_item_id);
        END IF;
        RETURN COALESCE(NEW, OLD);
    END IF;

    -- Safety valve against cyclic bundle definitions
    IF pg_trigger_depth() > 10 THEN
        RETURN NEW;
    END IF;

    -- items: only a cost change refreshes the bundles using this component
    IF NEW.purchase_price IS DISTINCT FROM OLD.purchase_price
       OR NEW.avg_cost IS DISTINCT FROM OLD.avg_cost THEN
        PERFORM public.recalc_bundle_totals(bc.bundle_item_id)
        FROM public.item_bundle_components bc
        WHERE bc.component_item_id = NEW.id;
    END IF;
    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_bundle_totals_from_component()
    FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_sync_bundle_totals_components ON public.item_bundle_components;
CREATE TRIGGER trg_sync_bundle_totals_components
    AFTER INSERT OR UPDATE OR DELETE ON public.item_bundle_components
    FOR EACH ROW EXECUTE FUNCTION public.sync_bundle_totals_from_component();

DROP TRIGGER IF EXISTS trg_sync_bundle_totals_items ON public.items;
CREATE TRIGGER trg_sync_bundle_totals_items
    AFTER UPDATE OF purchase_price, avg_cost ON public.items
    FOR EACH ROW EXECUTE FUNCTION public.sync_bundle_totals_from_component();

-- 3. Verification
--    SELECT public.recalc_bundle_totals('<bundle_id>');
--    Then check: SELECT purchase_price, sale_price, wholesale_price FROM items WHERE id = '<bundle_id>';
--    Changing a component's sale_price must NOT change the bundle sale_price.
