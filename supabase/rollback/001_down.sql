-- Deshace 001: restaura las policies de INSERT que había en producción.
-- OJO: vuelve a permitir inserts anónimos sin validar el coach_id.
BEGIN;

DROP POLICY IF EXISTS "wellness_insert" ON public.wellness;
CREATE POLICY "wellness_insert" ON public.wellness FOR INSERT WITH CHECK (auth.uid() = coach_id);
DROP POLICY IF EXISTS "wellness_anon_insert" ON public.wellness;
CREATE POLICY "wellness_anon_insert" ON public.wellness FOR INSERT
  WITH CHECK (player_id IN (SELECT players.id FROM public.players));
DROP POLICY IF EXISTS "wellness_insert_anon" ON public.wellness;
CREATE POLICY "wellness_insert_anon" ON public.wellness FOR INSERT
  WITH CHECK (auth.uid() IS NULL AND coach_id IN (
    SELECT t.coach_id FROM public.players p JOIN public.teams t ON t.id = p.team_id
    WHERE p.id = wellness.player_id));

DROP POLICY IF EXISTS "loads_insert" ON public.loads;
CREATE POLICY "loads_insert" ON public.loads FOR INSERT WITH CHECK (auth.uid() = coach_id);
DROP POLICY IF EXISTS "loads_anon_insert" ON public.loads;
CREATE POLICY "loads_anon_insert" ON public.loads FOR INSERT
  WITH CHECK (player_id IN (SELECT players.id FROM public.players));

COMMIT;
