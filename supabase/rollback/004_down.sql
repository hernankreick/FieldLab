BEGIN;

DROP POLICY IF EXISTS "wellness_insert" ON public.wellness;
CREATE POLICY "wellness_insert" ON public.wellness
  FOR INSERT WITH CHECK (
    auth.uid() = coach_id
    OR (auth.uid() IS NULL AND public.qr_coach_matches(player_id, coach_id))
  );
DROP POLICY IF EXISTS "wellness_update" ON public.wellness;
CREATE POLICY "wellness_update" ON public.wellness
  FOR UPDATE USING (auth.uid() = coach_id) WITH CHECK (auth.uid() = coach_id);

DROP POLICY IF EXISTS "loads_insert" ON public.loads;
CREATE POLICY "loads_insert" ON public.loads
  FOR INSERT WITH CHECK (
    auth.uid() = coach_id
    OR (auth.uid() IS NULL AND public.qr_coach_matches(player_id, coach_id))
  );
DROP POLICY IF EXISTS "loads_update" ON public.loads;
CREATE POLICY "loads_update" ON public.loads
  FOR UPDATE USING (auth.uid() = coach_id) WITH CHECK (auth.uid() = coach_id);

DROP POLICY IF EXISTS "evaluations_insert" ON public.evaluations;
CREATE POLICY "evaluations_insert" ON public.evaluations
  FOR INSERT WITH CHECK (
    auth.uid() = coach_id
  );
DROP POLICY IF EXISTS "evaluations_update" ON public.evaluations;
CREATE POLICY "evaluations_update" ON public.evaluations
  FOR UPDATE USING (auth.uid() = coach_id) WITH CHECK (auth.uid() = coach_id);

GRANT EXECUTE ON FUNCTION public.reject_duplicate_qr_load() TO PUBLIC;

COMMIT;
