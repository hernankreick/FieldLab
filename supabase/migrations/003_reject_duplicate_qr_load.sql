-- FieldLab — un segundo RPE por QR del mismo jugador dentro de 10 minutos se rechaza.
-- Las dobles sesiones reales (separadas en el tiempo) y las cargas del
-- entrenador no se tocan.
BEGIN;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema = 'public' AND table_name = 'loads' AND column_name = 'created_at') THEN
    RAISE EXCEPTION 'loads.created_at no existe: no aplicar esta migración';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.reject_duplicate_qr_load()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    -- Serializa envíos simultáneos del mismo jugador.
    PERFORM pg_advisory_xact_lock(hashtextextended(NEW.player_id::text, 0));
    IF EXISTS (
      SELECT 1 FROM public.loads
      WHERE player_id = NEW.player_id AND date = NEW.date
        AND created_at > now() - interval '10 minutes'
    ) THEN
      RAISE unique_violation USING MESSAGE = 'duplicate_qr_load';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS loads_reject_duplicate_qr ON public.loads;
CREATE TRIGGER loads_reject_duplicate_qr
  BEFORE INSERT ON public.loads
  FOR EACH ROW EXECUTE FUNCTION public.reject_duplicate_qr_load();

COMMIT;
