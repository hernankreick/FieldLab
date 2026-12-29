-- ─────────────────────────────────────────────────────────────────────────────
-- FieldLab — QR anónimo, paso 2 de 2 (cierra la exposición)
-- Correr SOLO con 001 aplicada y el frontend que usa las RPC ya en producción:
-- el anterior lee players/teams directo y dejaría de cargar el roster.
--
-- Elimina el SELECT anónimo sin scope (USING true) sobre players/teams.
-- ─────────────────────────────────────────────────────────────────────────────

BEGIN;

DROP POLICY IF EXISTS "players_select_anon"     ON public.players;
DROP POLICY IF EXISTS "anon_read_players_by_id" ON public.players;
DROP POLICY IF EXISTS "players_public_read"     ON public.players;
DROP POLICY IF EXISTS "teams_select_anon"       ON public.teams;
DROP POLICY IF EXISTS "anon_read_teams_by_id"   ON public.teams;

COMMIT;
