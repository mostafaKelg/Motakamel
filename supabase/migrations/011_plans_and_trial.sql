-- ============================================================================
-- Migration: 011_plans_and_trial.sql
-- Two plans + 15-day trial + read-only mode after expiry.
--   code 'growth' -> "الأساسية"  199 EGP / month (also used during the trial)
--   code 'pro'    -> "المتقدمة"  399 EGP / month (all advanced features)
--   code 'free'   -> deactivated (no longer assigned)
-- Existing UI/trigger checks (plan.code === 'pro', code <> 'free') keep working.
-- Idempotent: safe to re-run. Requires 010 (is_platform_admin guard) to exist.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. PLANS
-- ----------------------------------------------------------------------------
UPDATE public.plans
SET name_ar = 'الأساسية',
    price_monthly = 199.00,
    price_yearly = 1990.00,
    features_json = features_json || '{"trial_days": 15}'::jsonb,
    is_active = true
WHERE code = 'growth';

UPDATE public.plans
SET name_ar = 'المتقدمة',
    price_monthly = 399.00,
    price_yearly = 3990.00,
    is_active = true
WHERE code = 'pro';

UPDATE public.plans SET is_active = false WHERE code = 'free';

-- Companies still on the retired free plan start a 15-day trial on the basic plan
UPDATE public.companies c
SET plan_id = (SELECT id FROM public.plans WHERE code = 'growth'),
    subscription_status = 'trialing',
    subscription_ends_at = now() + interval '15 days'
WHERE c.plan_id = (SELECT id FROM public.plans WHERE code = 'free');

-- ----------------------------------------------------------------------------
-- 2. READ-ONLY MODE AFTER EXPIRY
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.assert_subscription_active(p_company_id uuid)
RETURNS void
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_status text;
    v_ends timestamptz;
BEGIN
    IF public.is_platform_admin() THEN
        RETURN;
    END IF;

    SELECT subscription_status, subscription_ends_at
    INTO v_status, v_ends
    FROM public.companies
    WHERE id = p_company_id;

    IF NOT FOUND THEN
        RETURN;
    END IF;

    IF v_status IN ('expired', 'suspended')
       OR (v_ends IS NOT NULL AND v_ends < now() AND v_status IN ('trialing', 'active', 'past_due')) THEN
        RAISE EXCEPTION 'انتهت الفترة التجريبية أو الاشتراك، والنظام الآن للقراءة فقط. جدّد الاشتراك للمتابعة.'
            USING ERRCODE = '42501';
    END IF;
END;
$$;

-- Fires for logged-in users (direct writes AND RPC writes); service role has no auth.uid()
CREATE OR REPLACE FUNCTION public.guard_subscription_writes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_company uuid;
BEGIN
    IF auth.uid() IS NOT NULL THEN
        IF TG_OP = 'DELETE' THEN
            v_company := OLD.company_id;
        ELSE
            v_company := NEW.company_id;
        END IF;
        PERFORM public.assert_subscription_active(v_company);
    END IF;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.assert_subscription_active(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.guard_subscription_writes() FROM PUBLIC, anon, authenticated;

DO $$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY ARRAY[
        'items', 'categories', 'units', 'contacts', 'sales_reps', 'commission_rules',
        'safes', 'warehouses', 'item_bundle_components', 'item_suppliers',
        'tax_rates', 'expense_categories', 'revenue_categories',
        'invoices', 'cash_transactions', 'journal_entries'
    ]
    LOOP
        IF to_regclass('public.' || t) IS NOT NULL THEN
            EXECUTE format('DROP TRIGGER IF EXISTS trg_subscription_guard ON public.%I', t);
            EXECUTE format(
                'CREATE TRIGGER trg_subscription_guard BEFORE INSERT OR UPDATE OR DELETE ON public.%I '
                'FOR EACH ROW EXECUTE FUNCTION public.guard_subscription_writes()', t
            );
        END IF;
    END LOOP;
END;
$$;

-- ----------------------------------------------------------------------------
-- 3. ONBOARDING: basic plan + 15-day trial
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_company_onboarding(
    p_name text,
    p_phone text DEFAULT NULL,
    p_address text DEFAULT NULL,
    p_tax_number text DEFAULT NULL,
    p_tax_enabled boolean DEFAULT false,
    p_default_tax_mode text DEFAULT 'exclusive',
    p_owner_name text DEFAULT NULL,
    p_business_type text DEFAULT NULL,
    p_whatsapp_phone text DEFAULT NULL
)
RETURNS public.companies
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id uuid := auth.uid();
    v_plan_id uuid;
    v_trial_days integer;
    v_company public.companies%ROWTYPE;
    v_resolved_owner_name text;
    v_resolved_whatsapp text;
    v_resolved_phone text;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    IF trim(coalesce(p_name, '')) = '' THEN
        RAISE EXCEPTION 'Company name is required';
    END IF;

    SELECT id, COALESCE((features_json->>'trial_days')::integer, 15)
    INTO v_plan_id, v_trial_days
    FROM public.plans
    WHERE code = 'growth'
    LIMIT 1;

    IF v_plan_id IS NULL THEN
        RAISE EXCEPTION 'Default plan not found';
    END IF;

    v_resolved_owner_name := COALESCE(NULLIF(trim(p_owner_name), ''), 'مدير النظام');
    v_resolved_whatsapp := NULLIF(trim(p_whatsapp_phone), '');
    v_resolved_phone := COALESCE(NULLIF(trim(p_phone), ''), v_resolved_whatsapp);

    INSERT INTO public.companies (
        name, phone, whatsapp_phone, address, tax_number, tax_enabled, default_tax_mode,
        business_type, plan_id, subscription_status, subscription_ends_at, created_by
    )
    VALUES (
        trim(p_name),
        v_resolved_phone,
        v_resolved_whatsapp,
        NULLIF(trim(p_address), ''),
        NULLIF(trim(p_tax_number), ''),
        COALESCE(p_tax_enabled, false),
        CASE WHEN p_default_tax_mode IN ('exclusive', 'inclusive') THEN p_default_tax_mode ELSE 'exclusive' END,
        NULLIF(trim(p_business_type), ''),
        v_plan_id,
        'trialing',
        now() + make_interval(days => v_trial_days),
        v_user_id
    )
    RETURNING * INTO v_company;

    INSERT INTO public.company_users (
        company_id, user_id, full_name, phone, role, is_active
    )
    VALUES (
        v_company.id, v_user_id, v_resolved_owner_name,
        COALESCE(v_resolved_whatsapp, v_resolved_phone), 'owner', true
    );

    INSERT INTO public.user_preferences (user_id, active_company_id)
    VALUES (v_user_id, v_company.id)
    ON CONFLICT (user_id) DO UPDATE
    SET active_company_id = EXCLUDED.active_company_id,
        updated_at = now();

    RETURN v_company;
END;
$$;

REVOKE ALL ON FUNCTION public.create_company_onboarding(text, text, text, text, boolean, text, text, text, text)
    FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_company_onboarding(text, text, text, text, boolean, text, text, text, text)
    TO authenticated;
