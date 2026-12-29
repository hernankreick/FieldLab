-- Deshace 002: restaura el SELECT anónimo que había en producción.
-- OJO: vuelve a exponer players y teams.
BEGIN;

CREATE POLICY "players_select_anon"     ON public.players FOR SELECT TO anon USING (true);
CREATE POLICY "anon_read_players_by_id" ON public.players FOR SELECT TO anon USING (true);
CREATE POLICY "players_public_read"     ON public.players FOR SELECT USING (true);
CREATE POLICY "teams_select_anon"       ON public.teams   FOR SELECT TO anon USING (true);
CREATE POLICY "anon_read_teams_by_id"   ON public.teams   FOR SELECT TO anon USING (true);

COMMIT;
