-- ============================================================================
-- Al Motkamel (البرنامج المحاسبي المتكامل SaaS)
-- Migration: 008_default_safe_and_plan_rules.sql
-- Default "الخزينة الرئيسية" seeding, Paid-plan Multi-Safes, Pro-only Multi-Warehouses
-- ============================================================================

-- 1. Update plans.features_json clarity for safes & warehouses
UPDATE public.plans
SET features_json = features_json || '{"multi_safes": false, "multi_warehouses": false}'::jsonb
WHERE code = 'free';

UPDATE public.plans
SET features_json = features_json || '{"multi_safes": true, "multi_warehouses": false}'::jsonb
WHERE code = 'growth';

UPDATE public.plans
SET features_json = features_json || '{"multi_safes": true, "multi_warehouses": true}'::jsonb
WHERE code = 'pro';

-- 2. Enforce multi-safes on Paid plans only (Free gets 1 default safe)
CREATE OR REPLACE FUNCTION public.enforce_paid_safes_plan()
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

    IF v_plan_code = 'free' THEN
        SELECT COUNT(*) INTO v_count
        FROM public.safes
        WHERE company_id = NEW.company_id;

        IF v_count >= 1 THEN
            RAISE EXCEPTION 'Multiple safes are available on paid plans only';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

-- 5. Safe opening balance RPC: preserve mid-period movements via delta & avoid duplicate journal entries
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
    v_old_opening numeric(14, 2);
    v_delta numeric(14, 2);
    v_new_amount numeric(14, 2);
    v_eq_acc uuid;
    v_entry_id uuid;
BEGIN
    IF NOT public.has_company_role(p_company_id, ARRAY['owner', 'admin', 'accountant']) THEN
        RAISE EXCEPTION 'Unauthorized';
    END IF;

    IF p_amount < 0 THEN
        RAISE EXCEPTION 'Amount must be non-negative';
    END IF;

    SELECT name_ar, safe_type, account_id, opening_balance
    INTO v_safe_name, v_safe_type, v_safe_acc, v_old_opening
    FROM public.safes
    WHERE id = p_safe_id AND company_id = p_company_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Safe not found';
    END IF;

    v_new_amount := ROUND(p_amount, 2);
    v_delta := v_new_amount - COALESCE(v_old_opening, 0);

    UPDATE public.safes
    SET opening_balance = v_new_amount,
        current_balance = current_balance + v_delta
    WHERE id = p_safe_id AND company_id = p_company_id;

    -- Replace previous opening journal entry for this safe to prevent double-counting
    DELETE FROM public.journal_entries
    WHERE company_id = p_company_id
      AND source_type = 'opening_safe'
      AND source_id = p_safe_id;

    IF v_new_amount > 0 THEN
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
                (p_company_id, v_entry_id, v_safe_acc, v_new_amount, 0, 'نقدية/بنك أول المدة - ' || v_safe_name),
                (p_company_id, v_entry_id, v_eq_acc, 0, v_new_amount, 'مقابل أرصدة افتتاحية');
        END IF;
    END IF;
END;
$$;

DROP TRIGGER IF EXISTS trg_safes_enforce_plan ON public.safes;
CREATE TRIGGER trg_safes_enforce_plan
    BEFORE INSERT ON public.safes
    FOR EACH ROW EXECUTE FUNCTION public.enforce_paid_safes_plan();

-- 3. Seed default "الخزينة الرئيسية" for all existing companies without a safe
INSERT INTO public.safes (company_id, name_ar, safe_type, account_id, is_default)
SELECT
    c.id,
    'الخزينة الرئيسية',
    'cash',
    (SELECT a.id FROM public.accounts a WHERE a.company_id = c.id AND a.system_key = 'cash_main' LIMIT 1),
    true
FROM public.companies c
WHERE NOT EXISTS (
    SELECT 1 FROM public.safes s WHERE s.company_id = c.id
);

-- 4. Update company insert trigger to seed both "المخزن الرئيسي" and "الخزينة الرئيسية"
CREATE OR REPLACE FUNCTION public.trg_after_company_insert_seed()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_cash_acc uuid;
BEGIN
    PERFORM public.seed_company_chart_of_accounts(NEW.id);

    INSERT INTO public.warehouses (company_id, name_ar, is_default)
    VALUES (NEW.id, 'المخزن الرئيسي', true)
    ON CONFLICT (company_id, name_ar) DO NOTHING;

    SELECT id INTO v_cash_acc
    FROM public.accounts
    WHERE company_id = NEW.id AND system_key = 'cash_main'
    LIMIT 1;

    INSERT INTO public.safes (company_id, name_ar, safe_type, account_id, is_default)
    VALUES (NEW.id, 'الخزينة الرئيسية', 'cash', v_cash_acc, true)
    ON CONFLICT (company_id, name_ar) DO NOTHING;

    RETURN NEW;
END;
$$;

-- 5. Safe opening balance RPC: preserve mid-period movements via delta & avoid duplicate journal entries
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
    v_old_opening numeric(14, 2);
    v_delta numeric(14, 2);
    v_new_amount numeric(14, 2);
    v_eq_acc uuid;
    v_entry_id uuid;
BEGIN
    IF NOT public.has_company_role(p_company_id, ARRAY['owner', 'admin', 'accountant']) THEN
        RAISE EXCEPTION 'Unauthorized';
    END IF;

    IF p_amount < 0 THEN
        RAISE EXCEPTION 'Amount must be non-negative';
    END IF;

    SELECT name_ar, safe_type, account_id, opening_balance
    INTO v_safe_name, v_safe_type, v_safe_acc, v_old_opening
    FROM public.safes
    WHERE id = p_safe_id AND company_id = p_company_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Safe not found';
    END IF;

    v_new_amount := ROUND(p_amount, 2);
    v_delta := v_new_amount - COALESCE(v_old_opening, 0);

    UPDATE public.safes
    SET opening_balance = v_new_amount,
        current_balance = current_balance + v_delta
    WHERE id = p_safe_id AND company_id = p_company_id;

    -- Replace previous opening journal entry for this safe to prevent double-counting
    DELETE FROM public.journal_entries
    WHERE company_id = p_company_id
      AND source_type = 'opening_safe'
      AND source_id = p_safe_id;

    IF v_new_amount > 0 THEN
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
                (p_company_id, v_entry_id, v_safe_acc, v_new_amount, 0, 'نقدية/بنك أول المدة - ' || v_safe_name),
                (p_company_id, v_entry_id, v_eq_acc, 0, v_new_amount, 'مقابل أرصدة افتتاحية');
        END IF;
    END IF;
END;
$$;
