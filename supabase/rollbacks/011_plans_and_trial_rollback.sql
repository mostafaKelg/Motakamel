-- ============================================================================
-- ⚠️ لا تنفّذ هذا الملف: القرار الحالي (2026-12-13) هو عدم التراجع عن 011.
--    أُبقي هنا كخطة طوارئ فقط. تشغيله يعيد الأسعار إلى 299/699 وهو عكس القرار.
-- ============================================================================
-- Rollback: 011_plans_and_trial.sql
-- يعيد قاعدة البيانات إلى الحالة التي كانت قبل ترحيل الباقات والتجربة.
-- لا يحذف أي بيانات تشغيل (أصناف/فواتير/قيود) — فقط:
--   1) يحذف triggers القراءة فقط ودوالها.
--   2) يعيد بيانات الباقات الثلاث كما كانت (free / growth 299 / pro 699).
--   3) يعيد الشركات التي نُقلت إلى تجربة growth إلى الباقة المجانية.
--   4) يعيد دالة إنشاء الشركة إلى نسخة ما قبل 011 (باقة مجانية بلا تجربة).
--
-- الاستخدام: انسخ الملف كاملاً إلى Supabase SQL Editor ثم Run مرة واحدة.
-- الأفضل: راجع نتيجة قسم PREVIEW قبل التنفيذ، وخذ نسخة احتياطية من Dashboard.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 0) نسخة احتياطية سريعة داخل schema غير مكشوف للـ API
--    (يمكنك حذفها لاحقاً: DROP SCHEMA backups_011 CASCADE;)
-- ----------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS backups_011;
CREATE TABLE IF NOT EXISTS backups_011.plans AS
    SELECT * FROM public.plans;
CREATE TABLE IF NOT EXISTS backups_011.companies AS
    SELECT * FROM public.companies;

-- ----------------------------------------------------------------------------
-- 1) PREVIEW: الشركات التي ستُعاد إلى الباقة المجانية
--    (كل شركة على growth وحالتها trialing — هذه كلها أنشأها 011)
-- ----------------------------------------------------------------------------
SELECT
    c.id,
    c.name,
    p.code AS current_plan,
    c.subscription_status,
    c.subscription_ends_at,
    c.subscription_ends_at - interval '15 days' AS trial_started_at
FROM public.companies c
JOIN public.plans p ON p.id = c.plan_id
WHERE p.code = 'growth'
  AND c.subscription_status = 'trialing'
ORDER BY c.subscription_ends_at;

-- ----------------------------------------------------------------------------
-- 2) حذف triggers القراءة فقط من كل الجداول
-- ----------------------------------------------------------------------------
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
            EXECUTE format(
                'DROP TRIGGER IF EXISTS trg_subscription_guard ON public.%I',
                t
            );
        END IF;
    END LOOP;
END;
$$;

DROP FUNCTION IF EXISTS public.guard_subscription_writes();
DROP FUNCTION IF EXISTS public.assert_subscription_active(uuid);

-- ----------------------------------------------------------------------------
-- 3) إعادة بيانات الباقات إلى ما قبل 011
-- ----------------------------------------------------------------------------
UPDATE public.plans
SET name_ar = 'الباقة المجانية',
    is_active = true
WHERE code = 'free';

UPDATE public.plans
SET name_ar = 'الباقة المتقدمة',
    price_monthly = 299.00,
    price_yearly = 2990.00,
    features_json = features_json - 'trial_days'
WHERE code = 'growth';

UPDATE public.plans
SET name_ar = 'الباقة الاحترافية',
    price_monthly = 699.00,
    price_yearly = 6990.00
WHERE code = 'pro';

-- ----------------------------------------------------------------------------
-- 4) إعادة الشركات التي أدخلها 011 في تجربة growth إلى الباقة المجانية
--    (قبل 011 لم تكن هناك تجربة، وكل شركة جديدة كانت تُنشأ على free/hو active)
-- ----------------------------------------------------------------------------
UPDATE public.companies c
SET plan_id = (SELECT id FROM public.plans WHERE code = 'free'),
    subscription_status = 'active',
    subscription_ends_at = NULL
WHERE c.plan_id = (SELECT id FROM public.plans WHERE code = 'growth')
  AND c.subscription_status = 'trialing';

-- ----------------------------------------------------------------------------
-- 5) إعادة دالة إنشاء الشركة إلى نسخة 003 (free plan بلا تجربة)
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
    v_free_plan_id uuid;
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

    SELECT id INTO v_free_plan_id
    FROM public.plans
    WHERE code = 'free'
    LIMIT 1;

    IF v_free_plan_id IS NULL THEN
        RAISE EXCEPTION 'Default free plan not found';
    END IF;

    v_resolved_owner_name := COALESCE(NULLIF(trim(p_owner_name), ''), 'مدير النظام');
    v_resolved_whatsapp := NULLIF(trim(p_whatsapp_phone), '');
    v_resolved_phone := COALESCE(NULLIF(trim(p_phone), ''), v_resolved_whatsapp);

    INSERT INTO public.companies (
        name, phone, whatsapp_phone, address, tax_number, tax_enabled, default_tax_mode, business_type, plan_id, created_by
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
        v_free_plan_id,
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

REVOKE ALL ON FUNCTION public.create_company_onboarding(
    text, text, text, text, boolean, text, text, text, text
) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.create_company_onboarding(
    text, text, text, text, boolean, text, text, text, text
) TO authenticated;

COMMIT;

-- ----------------------------------------------------------------------------
-- 6) التحقق بعد التنفيذ
-- ----------------------------------------------------------------------------
-- يجب أن تعود: free=0/0 نشطة، growth=299/2990، pro=699/6990، وبلا trial_days
SELECT code, name_ar, price_monthly, price_yearly, is_active, features_json
FROM public.plans
ORDER BY price_monthly;

-- يجب ألا تبقى أي شركة على growth + trialing
SELECT c.name, p.code AS plan, c.subscription_status, c.subscription_ends_at
FROM public.companies c
JOIN public.plans p ON p.id = c.plan_id
ORDER BY c.created_at;

-- يجب أن تكون النتيجة 0
SELECT count(*) AS remaining_guard_triggers
FROM pg_trigger
WHERE tgname = 'trg_subscription_guard'
  AND NOT tgisinternal;
