DROP FUNCTION IF EXISTS public.create_company_onboarding(text, text, text, text, boolean, text, text);

REVOKE ALL ON FUNCTION public.create_company_onboarding(text, text, text, text, boolean, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_company_onboarding(text, text, text, text, boolean, text, text, text, text) TO authenticated;
