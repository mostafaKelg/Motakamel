-- ============================================================================
-- Al Motkamel (البرنامج المحاسبي المتكامل SaaS)
-- Migration: 003_whatsapp_phone.sql
-- Adds whatsapp_phone with fast lookup index and updates onboarding RPC
-- ============================================================================

ALTER TABLE public.companies
    ADD COLUMN IF NOT EXISTS business_type text,
    ADD COLUMN IF NOT EXISTS whatsapp_phone text;

CREATE INDEX IF NOT EXISTS idx_companies_whatsapp_phone
    ON public.companies(whatsapp_phone)
    WHERE whatsapp_phone IS NOT NULL;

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
        v_company.id, v_user_id, v_resolved_owner_name, COALESCE(v_resolved_whatsapp, v_resolved_phone), 'owner', true
    );

    INSERT INTO public.user_preferences (user_id, active_company_id)
    VALUES (v_user_id, v_company.id)
    ON CONFLICT (user_id) DO UPDATE
    SET active_company_id = EXCLUDED.active_company_id,
        updated_at = now();

    RETURN v_company;
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_company_onboarding(text, text, text, text, boolean, text, text, text, text) TO authenticated;
