-- ============================================================================
-- Al Motkamel (البرنامج المحاسبي المتكامل SaaS)
-- Migration: 004_a5_and_costing_method.sql
-- Adds A5 print template support and paid-plan inventory costing_method
-- ============================================================================

-- 1. Add costing_method to companies (default: weighted_avg)
ALTER TABLE public.companies
    ADD COLUMN IF NOT EXISTS costing_method text NOT NULL DEFAULT 'weighted_avg';

ALTER TABLE public.companies
    DROP CONSTRAINT IF EXISTS companies_costing_method_check;

ALTER TABLE public.companies
    ADD CONSTRAINT companies_costing_method_check
    CHECK (costing_method IN ('weighted_avg', 'last_purchase', 'fifo'));

-- 2. Extend user_preferences.invoice_template to allow a5-pro
ALTER TABLE public.user_preferences
    DROP CONSTRAINT IF EXISTS user_preferences_invoice_template_check;

ALTER TABLE public.user_preferences
    ADD CONSTRAINT user_preferences_invoice_template_check
    CHECK (invoice_template IN ('pos-80mm', 'simple', 'a5-pro', 'a4-pro'));

-- 3. Sync plan names & features_json (A5 print + custom_costing_method for paid plans)
UPDATE public.plans
SET features_json = jsonb_set(features_json, '{custom_costing_method}', 'false'::jsonb)
WHERE code = 'free';

UPDATE public.plans
SET name_ar = 'الباقة المتقدمة',
    features_json = jsonb_set(
        jsonb_set(features_json, '{custom_costing_method}', 'true'::jsonb),
        '{print_templates}',
        '["pos-80mm", "simple", "a5-pro", "a4-pro"]'::jsonb
    )
WHERE code = 'growth';

UPDATE public.plans
SET features_json = jsonb_set(
        jsonb_set(features_json, '{custom_costing_method}', 'true'::jsonb),
        '{print_templates}',
        '["pos-80mm", "simple", "a5-pro", "a4-pro"]'::jsonb
    )
WHERE code = 'pro';

-- 4. Enforce that paid costing methods cannot be enabled on the free plan
CREATE OR REPLACE FUNCTION public.enforce_costing_method_plan()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_plan_code text;
BEGIN
    IF NEW.costing_method <> 'weighted_avg' AND NOT public.is_platform_admin() THEN
        SELECT code INTO v_plan_code
        FROM public.plans
        WHERE id = NEW.plan_id;

        IF v_plan_code = 'free' THEN
            RAISE EXCEPTION 'Custom costing methods are available on paid plans only';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_companies_enforce_costing ON public.companies;
CREATE TRIGGER trg_companies_enforce_costing
    BEFORE INSERT OR UPDATE OF costing_method, plan_id ON public.companies
    FOR EACH ROW EXECUTE FUNCTION public.enforce_costing_method_plan();
