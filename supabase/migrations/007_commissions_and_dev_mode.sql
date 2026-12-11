-- ============================================================================
-- Al Motkamel (البرنامج المحاسبي المتكامل SaaS)
-- Migration: 007_commissions_and_dev_mode.sql
-- Category-based Commissions, Paid-Plan Enforcement for Sales Reps & Brokers
-- ============================================================================

-- 1. Update plans.features_json for brokers & category_commissions
UPDATE public.plans
SET features_json = features_json || '{"brokers": false, "category_commissions": false}'::jsonb
WHERE code = 'free';

UPDATE public.plans
SET features_json = features_json || '{"brokers": true, "category_commissions": true}'::jsonb
WHERE code IN ('growth', 'pro');

-- 2. COMMISSION RULES TABLE (Per Category / Group for Sales Reps or Brokers)
CREATE TABLE IF NOT EXISTS public.commission_rules (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    sales_rep_id uuid REFERENCES public.sales_reps(id) ON DELETE CASCADE,
    broker_contact_id uuid REFERENCES public.contacts(id) ON DELETE CASCADE,
    category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
    commission_rate numeric(5, 2) NOT NULL DEFAULT 0
        CHECK (commission_rate >= 0 AND commission_rate <= 100),
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK (
        (sales_rep_id IS NOT NULL AND broker_contact_id IS NULL)
        OR (sales_rep_id IS NULL AND broker_contact_id IS NOT NULL)
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_comm_rules_rep_cat
    ON public.commission_rules(sales_rep_id, category_id)
    WHERE sales_rep_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_comm_rules_broker_cat
    ON public.commission_rules(broker_contact_id, category_id)
    WHERE broker_contact_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_comm_rules_company
    ON public.commission_rules(company_id);

ALTER TABLE public.commission_rules ENABLE ROW LEVEL SECURITY;

-- 3. PAID-PLAN ENFORCEMENT FOR SALES REPS, BROKERS & COMMISSION RULES
CREATE OR REPLACE FUNCTION public.enforce_paid_sales_reps()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_plan_code text;
BEGIN
    IF public.is_platform_admin() THEN
        RETURN NEW;
    END IF;

    SELECT p.code INTO v_plan_code
    FROM public.companies c
    JOIN public.plans p ON p.id = c.plan_id
    WHERE c.id = NEW.company_id;

    IF v_plan_code = 'free' THEN
        RAISE EXCEPTION 'Sales reps and commissions are available on paid plans only';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sales_reps_enforce_paid ON public.sales_reps;
CREATE TRIGGER trg_sales_reps_enforce_paid
    BEFORE INSERT OR UPDATE ON public.sales_reps
    FOR EACH ROW EXECUTE FUNCTION public.enforce_paid_sales_reps();

DROP TRIGGER IF EXISTS trg_commission_rules_enforce_paid ON public.commission_rules;
CREATE TRIGGER trg_commission_rules_enforce_paid
    BEFORE INSERT OR UPDATE ON public.commission_rules
    FOR EACH ROW EXECUTE FUNCTION public.enforce_paid_sales_reps();

CREATE OR REPLACE FUNCTION public.enforce_paid_broker_contact()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_plan_code text;
BEGIN
    IF NEW.is_technician = true AND NOT public.is_platform_admin() THEN
        SELECT p.code INTO v_plan_code
        FROM public.companies c
        JOIN public.plans p ON p.id = c.plan_id
        WHERE c.id = NEW.company_id;

        IF v_plan_code = 'free' THEN
            RAISE EXCEPTION 'Commission brokers are available on paid plans only';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_contacts_enforce_broker_paid ON public.contacts;
CREATE TRIGGER trg_contacts_enforce_broker_paid
    BEFORE INSERT OR UPDATE OF is_technician ON public.contacts
    FOR EACH ROW EXECUTE FUNCTION public.enforce_paid_broker_contact();

-- 4. RLS FOR COMMISSION RULES
CREATE POLICY "commission_rules_select_member" ON public.commission_rules
    FOR SELECT TO authenticated
    USING (public.is_company_member(company_id) OR public.is_platform_admin());

CREATE POLICY "commission_rules_write_staff" ON public.commission_rules
    FOR ALL TO authenticated
    USING (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant']) OR public.is_platform_admin())
    WITH CHECK (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant']) OR public.is_platform_admin());
