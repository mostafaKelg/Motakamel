-- ============================================================================
-- Al Motkamel (البرنامج المحاسبي المتكامل SaaS)
-- Migration: 001_foundation.sql
-- Phase 1: Foundation (Plans, Companies, Users, Preferences, Taxes, COA, RLS)
-- ============================================================================

-- Ensure required extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================================================
-- 1. PLATFORM ADMINS (Super Admin Identification)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.platform_admins (
    user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email text,
    full_name text,
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.platform_admins ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.platform_admins pa
        WHERE pa.user_id = auth.uid()
          AND pa.is_active = true
    );
$$;

-- ============================================================================
-- 2. PLANS (Subscription Tiers in EGP - NULL represents Unlimited)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.plans (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    code text NOT NULL UNIQUE,
    name_ar text NOT NULL,
    price_monthly numeric(12, 2) NOT NULL DEFAULT 0 CHECK (price_monthly >= 0),
    price_yearly numeric(12, 2) NOT NULL DEFAULT 0 CHECK (price_yearly >= 0),
    max_users integer CHECK (max_users IS NULL OR max_users > 0),
    max_items integer CHECK (max_items IS NULL OR max_items > 0),
    max_invoices_monthly integer CHECK (max_invoices_monthly IS NULL OR max_invoices_monthly > 0),
    max_contacts integer CHECK (max_contacts IS NULL OR max_contacts > 0),
    features_json jsonb NOT NULL DEFAULT '{}'::jsonb,
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;

-- Seed the 3 standard plans (Free, Growth 299 EGP, Pro 699 EGP)
INSERT INTO public.plans (
    code, name_ar, price_monthly, price_yearly,
    max_users, max_items, max_invoices_monthly, max_contacts, features_json
)
VALUES
(
    'free',
    'الباقة المجانية',
    0.00,
    0.00,
    1,
    100,
    150,
    50,
    '{
        "multi_branch": false,
        "sales_reps": false,
        "hr_salaries": false,
        "edit_posted_invoices": false,
        "export_excel_pdf": false,
        "tax_reports": false,
        "audit_log": false,
        "cost_centers": false,
        "custom_costing_method": false,
        "print_templates": ["simple"]
    }'::jsonb
),
(
    'growth',
    'الباقة المتقدمة',
    299.00,
    2990.00,
    3,
    2500,
    NULL,
    NULL,
    '{
        "multi_branch": false,
        "sales_reps": true,
        "hr_salaries": false,
        "edit_posted_invoices": false,
        "export_excel_pdf": true,
        "tax_reports": true,
        "audit_log": false,
        "cost_centers": false,
        "custom_costing_method": true,
        "print_templates": ["pos-80mm", "simple", "a5-pro", "a4-pro"]
    }'::jsonb
),
(
    'pro',
    'الباقة الاحترافية',
    699.00,
    6990.00,
    10,
    NULL,
    NULL,
    NULL,
    '{
        "multi_branch": true,
        "sales_reps": true,
        "hr_salaries": true,
        "edit_posted_invoices": true,
        "export_excel_pdf": true,
        "tax_reports": true,
        "audit_log": true,
        "cost_centers": true,
        "permissions_matrix": true,
        "custom_costing_method": true,
        "print_templates": ["pos-80mm", "simple", "a5-pro", "a4-pro"]
    }'::jsonb
)
ON CONFLICT (code) DO UPDATE SET
    name_ar = EXCLUDED.name_ar,
    price_monthly = EXCLUDED.price_monthly,
    price_yearly = EXCLUDED.price_yearly,
    max_users = EXCLUDED.max_users,
    max_items = EXCLUDED.max_items,
    max_invoices_monthly = EXCLUDED.max_invoices_monthly,
    max_contacts = EXCLUDED.max_contacts,
    features_json = EXCLUDED.features_json;

-- ============================================================================
-- 3. COMPANIES (Multi-Tenant Root Entity)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.companies (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL,
    phone text,
    address text,
    tax_number text,
    tax_enabled boolean NOT NULL DEFAULT false,
    default_tax_mode text NOT NULL DEFAULT 'exclusive'
        CHECK (default_tax_mode IN ('exclusive', 'inclusive')),
    business_type text,
    whatsapp_phone text,
    costing_method text NOT NULL DEFAULT 'weighted_avg'
        CHECK (costing_method IN ('weighted_avg', 'last_purchase', 'fifo')),
    currency text NOT NULL DEFAULT 'EGP',
    plan_id uuid NOT NULL REFERENCES public.plans(id),
    subscription_status text NOT NULL DEFAULT 'active'
        CHECK (subscription_status IN ('active', 'trialing', 'past_due', 'expired', 'suspended')),
    subscription_ends_at timestamptz,
    settings_json jsonb NOT NULL DEFAULT '{
        "invoice_edit_grace_hours": 24,
        "allow_negative_stock": false,
        "default_invoice_template": "a4-pro"
    }'::jsonb,
    created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_companies_plan_id ON public.companies(plan_id);
CREATE INDEX IF NOT EXISTS idx_companies_whatsapp_phone
    ON public.companies(whatsapp_phone)
    WHERE whatsapp_phone IS NOT NULL;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 4. COMPANY USERS (Memberships, Roles & Permissions)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.company_users (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name text NOT NULL,
    phone text,
    role text NOT NULL DEFAULT 'owner'
        CHECK (role IN ('owner', 'admin', 'accountant', 'cashier', 'viewer')),
    permissions_json jsonb NOT NULL DEFAULT '{}'::jsonb,
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (company_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_company_users_user_id ON public.company_users(user_id);
CREATE INDEX IF NOT EXISTS idx_company_users_company_id ON public.company_users(company_id);
ALTER TABLE public.company_users ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 5. USER PREFERENCES (Dynamic Theme, UI Density & Active Company)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.user_preferences (
    user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    theme_mode text NOT NULL DEFAULT 'system'
        CHECK (theme_mode IN ('light', 'dark', 'system')),
    color_theme text NOT NULL DEFAULT 'corporate-blue'
        CHECK (color_theme IN ('corporate-blue', 'emerald-finance', 'slate-minimal', 'warm-amber')),
    ui_density text NOT NULL DEFAULT 'comfortable'
        CHECK (ui_density IN ('comfortable', 'compact')),
    invoice_template text NOT NULL DEFAULT 'a4-pro'
        CHECK (invoice_template IN ('pos-80mm', 'simple', 'a5-pro', 'a4-pro')),
    active_company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 6. ACCOUNTS (Chart of Accounts - شجرة الحسابات)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.accounts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    code text NOT NULL,
    name_ar text NOT NULL,
    parent_id uuid REFERENCES public.accounts(id) ON DELETE RESTRICT,
    account_type text NOT NULL
        CHECK (account_type IN ('asset', 'liability', 'equity', 'revenue', 'expense')),
    normal_balance text NOT NULL
        CHECK (normal_balance IN ('debit', 'credit')),
    is_group boolean NOT NULL DEFAULT false,
    is_system boolean NOT NULL DEFAULT false,
    system_key text,
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (company_id, code)
);

CREATE INDEX IF NOT EXISTS idx_accounts_company_id ON public.accounts(company_id);
CREATE INDEX IF NOT EXISTS idx_accounts_parent_id ON public.accounts(parent_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_accounts_company_system_key
    ON public.accounts(company_id, system_key)
    WHERE system_key IS NOT NULL;

ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 7. TAX RATES (بنود الضرائب: VAT, WHT, CUSTOM)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.tax_rates (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    name_ar text NOT NULL,
    code text NOT NULL,
    tax_type text NOT NULL CHECK (tax_type IN ('vat', 'wht', 'custom')),
    rate numeric(6, 3) NOT NULL DEFAULT 0 CHECK (rate >= 0 AND rate <= 100),
    is_active boolean NOT NULL DEFAULT true,
    is_default boolean NOT NULL DEFAULT false,
    output_account_id uuid REFERENCES public.accounts(id) ON DELETE RESTRICT,
    input_account_id uuid REFERENCES public.accounts(id) ON DELETE RESTRICT,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (company_id, code)
);

CREATE INDEX IF NOT EXISTS idx_tax_rates_company_id ON public.tax_rates(company_id);
ALTER TABLE public.tax_rates ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 8. HELPER FUNCTIONS (Tenancy, Roles, Plan Limits, Timestamps)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_companies_updated_at
    BEFORE UPDATE ON public.companies
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Enforce that non-default costing methods are only selectable on paid plans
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

CREATE TRIGGER trg_company_users_updated_at
    BEFORE UPDATE ON public.company_users
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_user_preferences_updated_at
    BEFORE UPDATE ON public.user_preferences
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Check if current user belongs to a company
CREATE OR REPLACE FUNCTION public.is_company_member(p_company_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.company_users cu
        WHERE cu.company_id = p_company_id
          AND cu.user_id = auth.uid()
          AND cu.is_active = true
    );
$$;

-- Check if current user has one of the specified roles in a company
CREATE OR REPLACE FUNCTION public.has_company_role(p_company_id uuid, p_roles text[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.company_users cu
        WHERE cu.company_id = p_company_id
          AND cu.user_id = auth.uid()
          AND cu.is_active = true
          AND cu.role = ANY(p_roles)
    );
$$;

-- Enforce plan limits programmatically (NULL limit = unlimited)
CREATE OR REPLACE FUNCTION public.check_plan_limit(p_company_id uuid, p_resource_type text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_plan public.plans%ROWTYPE;
    v_current_count integer := 0;
    v_limit integer;
BEGIN
    SELECT p.*
    INTO v_plan
    FROM public.companies c
    JOIN public.plans p ON p.id = c.plan_id
    WHERE c.id = p_company_id;

    IF NOT FOUND THEN
        RETURN false;
    END IF;

    CASE p_resource_type
        WHEN 'users' THEN
            v_limit := v_plan.max_users;
            IF v_limit IS NULL THEN RETURN true; END IF;
            SELECT COUNT(*) INTO v_current_count
            FROM public.company_users
            WHERE company_id = p_company_id AND is_active = true;
            RETURN v_current_count < v_limit;

        WHEN 'items' THEN
            v_limit := v_plan.max_items;
            IF v_limit IS NULL THEN RETURN true; END IF;
            IF to_regclass('public.items') IS NULL THEN RETURN true; END IF;
            EXECUTE 'SELECT COUNT(*) FROM public.items WHERE company_id = $1'
                INTO v_current_count USING p_company_id;
            RETURN v_current_count < v_limit;

        WHEN 'invoices_monthly' THEN
            v_limit := v_plan.max_invoices_monthly;
            IF v_limit IS NULL THEN RETURN true; END IF;
            IF to_regclass('public.invoices') IS NULL THEN RETURN true; END IF;
            EXECUTE 'SELECT COUNT(*) FROM public.invoices WHERE company_id = $1 AND date_trunc(''month'', created_at) = date_trunc(''month'', now())'
                INTO v_current_count USING p_company_id;
            RETURN v_current_count < v_limit;

        WHEN 'contacts' THEN
            v_limit := v_plan.max_contacts;
            IF v_limit IS NULL THEN RETURN true; END IF;
            IF to_regclass('public.contacts') IS NULL THEN RETURN true; END IF;
            EXECUTE 'SELECT COUNT(*) FROM public.contacts WHERE company_id = $1'
                INTO v_current_count USING p_company_id;
            RETURN v_current_count < v_limit;

        ELSE
            RETURN false;
    END CASE;
END;
$$;

-- ============================================================================
-- 9. AUTOMATIC CHART OF ACCOUNTS & TAX RATES SEEDING ON COMPANY CREATION
-- ============================================================================
CREATE OR REPLACE FUNCTION public.seed_company_chart_of_accounts(p_company_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    -- Root accounts
    v_acc_assets uuid;
    v_acc_liabilities uuid;
    v_acc_equity uuid;
    v_acc_revenue uuid;
    v_acc_expenses uuid;
    -- Group sub-accounts
    v_acc_curr_assets uuid;
    v_acc_fixed_assets uuid;
    v_acc_curr_liab uuid;
    -- Tax accounts for tax_rates linking
    v_acc_vat_output uuid;
    v_acc_vat_input uuid;
    v_acc_wht_payable uuid;
    v_acc_wht_receivable uuid;
BEGIN
    -- Prevent duplicate seeding if already exists
    IF EXISTS (SELECT 1 FROM public.accounts WHERE company_id = p_company_id LIMIT 1) THEN
        RETURN;
    END IF;

    -- 1. Root Accounts (Level 1)
    INSERT INTO public.accounts (company_id, code, name_ar, parent_id, account_type, normal_balance, is_group, is_system, system_key)
    VALUES (p_company_id, '1', 'الأصول', NULL, 'asset', 'debit', true, true, 'root_assets')
    RETURNING id INTO v_acc_assets;

    INSERT INTO public.accounts (company_id, code, name_ar, parent_id, account_type, normal_balance, is_group, is_system, system_key)
    VALUES (p_company_id, '2', 'الالتزامات', NULL, 'liability', 'credit', true, true, 'root_liabilities')
    RETURNING id INTO v_acc_liabilities;

    INSERT INTO public.accounts (company_id, code, name_ar, parent_id, account_type, normal_balance, is_group, is_system, system_key)
    VALUES (p_company_id, '3', 'حقوق الملكية', NULL, 'equity', 'credit', true, true, 'root_equity')
    RETURNING id INTO v_acc_equity;

    INSERT INTO public.accounts (company_id, code, name_ar, parent_id, account_type, normal_balance, is_group, is_system, system_key)
    VALUES (p_company_id, '4', 'الإيرادات', NULL, 'revenue', 'credit', true, true, 'root_revenue')
    RETURNING id INTO v_acc_revenue;

    INSERT INTO public.accounts (company_id, code, name_ar, parent_id, account_type, normal_balance, is_group, is_system, system_key)
    VALUES (p_company_id, '5', 'المصروفات والتكاليف', NULL, 'expense', 'debit', true, true, 'root_expenses')
    RETURNING id INTO v_acc_expenses;

    -- 2. Group Accounts (Level 2)
    INSERT INTO public.accounts (company_id, code, name_ar, parent_id, account_type, normal_balance, is_group, is_system, system_key)
    VALUES (p_company_id, '11', 'الأصول المتداولة', v_acc_assets, 'asset', 'debit', true, true, 'group_current_assets')
    RETURNING id INTO v_acc_curr_assets;

    INSERT INTO public.accounts (company_id, code, name_ar, parent_id, account_type, normal_balance, is_group, is_system, system_key)
    VALUES (p_company_id, '12', 'الأصول الثابتة', v_acc_assets, 'asset', 'debit', true, true, 'group_fixed_assets')
    RETURNING id INTO v_acc_fixed_assets;

    INSERT INTO public.accounts (company_id, code, name_ar, parent_id, account_type, normal_balance, is_group, is_system, system_key)
    VALUES (p_company_id, '21', 'الالتزامات المتداولة', v_acc_liabilities, 'liability', 'credit', true, true, 'group_current_liabilities')
    RETURNING id INTO v_acc_curr_liab;

    -- 3. Operational & Tax Accounts (Level 3)
    -- Current Assets
    INSERT INTO public.accounts (company_id, code, name_ar, parent_id, account_type, normal_balance, is_group, is_system, system_key)
    VALUES
        (p_company_id, '1101', 'النقدية بالخزينة الرئيسية', v_acc_curr_assets, 'asset', 'debit', false, true, 'cash_main'),
        (p_company_id, '1102', 'البنوك والمحافظ الإلكترونية', v_acc_curr_assets, 'asset', 'debit', false, true, 'bank_main'),
        (p_company_id, '1103', 'العملاء والذمم المدينة', v_acc_curr_assets, 'asset', 'debit', false, true, 'ar_customers'),
        (p_company_id, '1104', 'المخزون السلعي', v_acc_curr_assets, 'asset', 'debit', false, true, 'inventory'),
        (p_company_id, '1107', 'عهد ومصروفات مقدمة', v_acc_curr_assets, 'asset', 'debit', false, true, 'prepaid_expenses');

    INSERT INTO public.accounts (company_id, code, name_ar, parent_id, account_type, normal_balance, is_group, is_system, system_key)
    VALUES (p_company_id, '1105', 'ضريبة القيمة المضافة - مدخلات (قابلة للخصم)', v_acc_curr_assets, 'asset', 'debit', false, true, 'vat_input')
    RETURNING id INTO v_acc_vat_input;

    INSERT INTO public.accounts (company_id, code, name_ar, parent_id, account_type, normal_balance, is_group, is_system, system_key)
    VALUES (p_company_id, '1106', 'ضريبة الخصم والتحصيل المخصومة لنا', v_acc_curr_assets, 'asset', 'debit', false, true, 'wht_receivable')
    RETURNING id INTO v_acc_wht_receivable;

    -- Fixed Assets
    INSERT INTO public.accounts (company_id, code, name_ar, parent_id, account_type, normal_balance, is_group, is_system, system_key)
    VALUES
        (p_company_id, '1201', 'أجهزة ومعدات', v_acc_fixed_assets, 'asset', 'debit', false, false, NULL),
        (p_company_id, '1202', 'أثاث وتجهيزات', v_acc_fixed_assets, 'asset', 'debit', false, false, NULL);

    -- Current Liabilities
    INSERT INTO public.accounts (company_id, code, name_ar, parent_id, account_type, normal_balance, is_group, is_system, system_key)
    VALUES
        (p_company_id, '2101', 'الموردون والذمم الدائنة', v_acc_curr_liab, 'liability', 'credit', false, true, 'ap_suppliers'),
        (p_company_id, '2104', 'رسوم وضرائب أخرى مستحقة', v_acc_curr_liab, 'liability', 'credit', false, true, 'custom_tax_payable'),
        (p_company_id, '2105', 'مصروفات مستحقة ومرتبات', v_acc_curr_liab, 'liability', 'credit', false, true, 'accrued_expenses');

    INSERT INTO public.accounts (company_id, code, name_ar, parent_id, account_type, normal_balance, is_group, is_system, system_key)
    VALUES (p_company_id, '2102', 'ضريبة القيمة المضافة - مخرجات (مستحقة)', v_acc_curr_liab, 'liability', 'credit', false, true, 'vat_output')
    RETURNING id INTO v_acc_vat_output;

    INSERT INTO public.accounts (company_id, code, name_ar, parent_id, account_type, normal_balance, is_group, is_system, system_key)
    VALUES (p_company_id, '2103', 'ضريبة الخصم والتحصيل المستحقة', v_acc_curr_liab, 'liability', 'credit', false, true, 'wht_payable')
    RETURNING id INTO v_acc_wht_payable;

    -- Equity
    INSERT INTO public.accounts (company_id, code, name_ar, parent_id, account_type, normal_balance, is_group, is_system, system_key)
    VALUES
        (p_company_id, '3101', 'رأس المال', v_acc_equity, 'equity', 'credit', false, true, 'capital'),
        (p_company_id, '3102', 'أرصدة افتتاحية وتسويات', v_acc_equity, 'equity', 'credit', false, true, 'opening_equity'),
        (p_company_id, '3103', 'الأرباح المحتجزة', v_acc_equity, 'equity', 'credit', false, true, 'retained_earnings');

    -- Revenue
    INSERT INTO public.accounts (company_id, code, name_ar, parent_id, account_type, normal_balance, is_group, is_system, system_key)
    VALUES
        (p_company_id, '4101', 'إيرادات المبيعات', v_acc_revenue, 'revenue', 'credit', false, true, 'sales_revenue'),
        (p_company_id, '4102', 'مردودات ومسموحات المبيعات', v_acc_revenue, 'revenue', 'debit', false, true, 'sales_returns'),
        (p_company_id, '4103', 'خصم مسموح به', v_acc_revenue, 'revenue', 'debit', false, true, 'sales_discount'),
        (p_company_id, '4201', 'إيرادات أخرى متنوعة', v_acc_revenue, 'revenue', 'credit', false, true, 'other_revenue');

    -- Expenses & COGS
    INSERT INTO public.accounts (company_id, code, name_ar, parent_id, account_type, normal_balance, is_group, is_system, system_key)
    VALUES
        (p_company_id, '5101', 'تكلفة البضاعة المباعة', v_acc_expenses, 'expense', 'debit', false, true, 'cogs'),
        (p_company_id, '5102', 'تسويات وعجز المخزون والهالك', v_acc_expenses, 'expense', 'debit', false, true, 'inventory_adjustment'),
        (p_company_id, '5201', 'مصروفات تشغيلية وإدارية', v_acc_expenses, 'expense', 'debit', false, true, 'operating_expenses'),
        (p_company_id, '5202', 'الرواتب والأجور', v_acc_expenses, 'expense', 'debit', false, true, 'salaries_expense'),
        (p_company_id, '5203', 'الإيجارات والمرافق', v_acc_expenses, 'expense', 'debit', false, true, 'rent_utilities');

    -- 4. Seed Default Tax Rates linked to Tax Accounts
    INSERT INTO public.tax_rates (
        company_id, name_ar, code, tax_type, rate, is_active, is_default, output_account_id, input_account_id
    )
    VALUES
        (p_company_id, 'ضريبة القيمة المضافة 14%', 'VAT14', 'vat', 14.000, true, true, v_acc_vat_output, v_acc_vat_input),
        (p_company_id, 'معفى من الضريبة 0%', 'VAT0', 'vat', 0.000, true, false, v_acc_vat_output, v_acc_vat_input),
        (p_company_id, 'ضريبة خصم وتحصيل - توريدات 1%', 'WHT1', 'wht', 1.000, true, false, v_acc_wht_payable, v_acc_wht_receivable),
        (p_company_id, 'ضريبة خصم وتحصيل - خدمات 3%', 'WHT3', 'wht', 3.000, true, false, v_acc_wht_payable, v_acc_wht_receivable);
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_after_company_insert_seed()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    PERFORM public.seed_company_chart_of_accounts(NEW.id);
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_companies_seed_coa ON public.companies;
CREATE TRIGGER trg_companies_seed_coa
    AFTER INSERT ON public.companies
    FOR EACH ROW
    EXECUTE FUNCTION public.trg_after_company_insert_seed();

-- ============================================================================
-- 10. COMPANY ONBOARDING RPC (Atomic Company + Owner Membership Creation)
-- ============================================================================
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
GRANT EXECUTE ON FUNCTION public.check_plan_limit(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_company_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_company_role(uuid, text[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_platform_admin() TO authenticated;

-- ============================================================================
-- 11. ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

-- platform_admins: only platform admins can read; no client writes
CREATE POLICY "platform_admins_select" ON public.platform_admins
    FOR SELECT TO authenticated
    USING (user_id = auth.uid() OR public.is_platform_admin());

-- plans: readable by all authenticated users; modifiable only by platform admins
CREATE POLICY "plans_select_all" ON public.plans
    FOR SELECT TO authenticated
    USING (is_active = true OR public.is_platform_admin());

CREATE POLICY "plans_admin_all" ON public.plans
    FOR ALL TO authenticated
    USING (public.is_platform_admin())
    WITH CHECK (public.is_platform_admin());

-- companies: members can view their own company; owners/admins can update; platform admins have full access
CREATE POLICY "companies_select_member" ON public.companies
    FOR SELECT TO authenticated
    USING (public.is_company_member(id) OR public.is_platform_admin());

CREATE POLICY "companies_insert_authenticated" ON public.companies
    FOR INSERT TO authenticated
    WITH CHECK (created_by = auth.uid() OR public.is_platform_admin());

CREATE POLICY "companies_update_owner_admin" ON public.companies
    FOR UPDATE TO authenticated
    USING (public.has_company_role(id, ARRAY['owner', 'admin']) OR public.is_platform_admin())
    WITH CHECK (public.has_company_role(id, ARRAY['owner', 'admin']) OR public.is_platform_admin());

CREATE POLICY "companies_delete_platform_admin" ON public.companies
    FOR DELETE TO authenticated
    USING (public.is_platform_admin());

-- company_users: members can view colleagues; owners/admins can manage within plan limits
CREATE POLICY "company_users_select_member" ON public.company_users
    FOR SELECT TO authenticated
    USING (public.is_company_member(company_id) OR user_id = auth.uid() OR public.is_platform_admin());

CREATE POLICY "company_users_insert_owner_admin" ON public.company_users
    FOR INSERT TO authenticated
    WITH CHECK (
        (public.has_company_role(company_id, ARRAY['owner', 'admin']) AND public.check_plan_limit(company_id, 'users'))
        OR public.is_platform_admin()
    );

CREATE POLICY "company_users_update_owner_admin" ON public.company_users
    FOR UPDATE TO authenticated
    USING (public.has_company_role(company_id, ARRAY['owner', 'admin']) OR public.is_platform_admin())
    WITH CHECK (public.has_company_role(company_id, ARRAY['owner', 'admin']) OR public.is_platform_admin());

CREATE POLICY "company_users_delete_owner" ON public.company_users
    FOR DELETE TO authenticated
    USING (
        (public.has_company_role(company_id, ARRAY['owner']) AND user_id <> auth.uid())
        OR public.is_platform_admin()
    );

-- user_preferences: strict self-only access
CREATE POLICY "user_preferences_select_self" ON public.user_preferences
    FOR SELECT TO authenticated
    USING (user_id = auth.uid());

CREATE POLICY "user_preferences_insert_self" ON public.user_preferences
    FOR INSERT TO authenticated
    WITH CHECK (user_id = auth.uid());

CREATE POLICY "user_preferences_update_self" ON public.user_preferences
    FOR UPDATE TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- accounts: strict multi-tenant isolation via company_id
CREATE POLICY "accounts_select_member" ON public.accounts
    FOR SELECT TO authenticated
    USING (public.is_company_member(company_id) OR public.is_platform_admin());

CREATE POLICY "accounts_insert_accountant_plus" ON public.accounts
    FOR INSERT TO authenticated
    WITH CHECK (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant']) OR public.is_platform_admin());

CREATE POLICY "accounts_update_accountant_plus" ON public.accounts
    FOR UPDATE TO authenticated
    USING (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant']) OR public.is_platform_admin())
    WITH CHECK (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant']) OR public.is_platform_admin());

CREATE POLICY "accounts_delete_non_system" ON public.accounts
    FOR DELETE TO authenticated
    USING (
        (public.has_company_role(company_id, ARRAY['owner', 'admin']) AND is_system = false)
        OR public.is_platform_admin()
    );

-- tax_rates: strict multi-tenant isolation via company_id
CREATE POLICY "tax_rates_select_member" ON public.tax_rates
    FOR SELECT TO authenticated
    USING (public.is_company_member(company_id) OR public.is_platform_admin());

CREATE POLICY "tax_rates_insert_admin_plus" ON public.tax_rates
    FOR INSERT TO authenticated
    WITH CHECK (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant']) OR public.is_platform_admin());

CREATE POLICY "tax_rates_update_admin_plus" ON public.tax_rates
    FOR UPDATE TO authenticated
    USING (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant']) OR public.is_platform_admin())
    WITH CHECK (public.has_company_role(company_id, ARRAY['owner', 'admin', 'accountant']) OR public.is_platform_admin());

CREATE POLICY "tax_rates_delete_admin_plus" ON public.tax_rates
    FOR DELETE TO authenticated
    USING (public.has_company_role(company_id, ARRAY['owner', 'admin']) OR public.is_platform_admin());
