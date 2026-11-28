REVOKE EXECUTE ON FUNCTION public.enforce_waitlist_signup() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO service_role;
CREATE INDEX waitlist_approved_by_idx ON public.waitlist (approved_by);