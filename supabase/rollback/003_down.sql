BEGIN;
DROP TRIGGER IF EXISTS loads_reject_duplicate_qr ON public.loads;
DROP FUNCTION IF EXISTS public.reject_duplicate_qr_load();
COMMIT;
