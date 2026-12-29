-- ─────────────────────────────────────────────────────────────────────────────
-- FieldLab — QR anónimo, paso 1 de 2 (aditivo)
-- Supabase Dashboard → SQL Editor → New Query → Run
--
-- Crea las funciones RPC y cambia las policies de INSERT de wellness/loads.
-- El frontend anterior sigue funcionando (envía el coach_id correcto). Después de
-- desplegar el frontend nuevo, correr 002_drop_qr_anon_select.sql.
-- ─────────────────────────────────────────────────────────────────────────────

BEGIN;

CREATE OR REPLACE FUNCTION public.qr_team_roster(p_team_id uuid)
RETURNS TABLE (id uuid, name text, "position" text)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT p.id, p.name, p.position
  FROM public.players p
  WHERE p.team_id = p_team_id
  ORDER BY p.name;
$$;

REVOKE ALL ON FUNCTION public.qr_team_roster(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.qr_team_roster(uuid) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.qr_resolve_coach(p_player_id uuid)
RETURNS TABLE (player_id uuid, team_id uuid, coach_id uuid)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT p.id, p.team_id, t.coach_id
  FROM public.players p
  JOIN public.teams t ON t.id = p.team_id
  WHERE p.id = p_player_id;
$$;

REVOKE ALL ON FUNCTION public.qr_resolve_coach(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.qr_resolve_coach(uuid) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.qr_coach_matches(p_player_id uuid, p_coach_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.players p
    JOIN public.teams t ON t.id = p.team_id
    WHERE p.id = p_player_id AND t.coach_id = p_coach_id
  );
$$;

REVOKE ALL ON FUNCTION public.qr_coach_matches(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.qr_coach_matches(uuid, uuid) TO anon, authenticated;

DROP POLICY IF EXISTS "wellness_insert" ON public.wellness;
CREATE POLICY "wellness_insert" ON public.wellness
  FOR INSERT WITH CHECK (
    auth.uid() = coach_id
    OR (auth.uid() IS NULL AND public.qr_coach_matches(player_id, coach_id))
  );

DROP POLICY IF EXISTS "loads_insert" ON public.loads;
CREATE POLICY "loads_insert" ON public.loads
  FOR INSERT WITH CHECK (
    auth.uid() = coach_id
    OR (auth.uid() IS NULL AND public.qr_coach_matches(player_id, coach_id))
  );

-- Policies creadas a mano en el dashboard. Las permisivas se suman con OR:
-- mientras existan, cualquiera puede insertar con cualquier coach_id.
DROP POLICY IF EXISTS "wellness_anon_insert" ON public.wellness;
DROP POLICY IF EXISTS "wellness_insert_anon" ON public.wellness;
DROP POLICY IF EXISTS "loads_anon_insert"    ON public.loads;

COMMIT;
