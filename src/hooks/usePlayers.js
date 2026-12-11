import { useState, useEffect } from 'react';
import { useTeam } from '../context/TeamContext';
import { supabase } from '../lib/supabase';

// players: plantel del equipo activo.
// error: error de la última lectura (null si fue correcta).
// ready: true cuando terminó la lectura del equipo activo (con o sin error), para
// distinguir "todavía cargando" de "el jugador no está en el plantel".
// noTeam: true cuando ya se leyeron los equipos y el activo no es un equipo del servidor
// (por ejemplo, el coach no tiene equipos o la lectura falló): no hay plantel que esperar.
export function usePlayers() {
  const { activeTeam, teamsLoaded } = useTeam();
  const teamId = activeTeam?.id;
  const serverTeam = Boolean(teamId) && String(teamId).includes('-');
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [loadedTeamId, setLoadedTeamId] = useState(null);

  useEffect(() => {
    if (!serverTeam) {
      setPlayers([]);
      setError(null);
      setLoading(false);
      setLoadedTeamId(null);
      return undefined;
    }

    // Una respuesta tardía de un equipo anterior no debe pisar el plantel actual.
    let cancelled = false;
    setLoading(true);
    setPlayers([]);
    setError(null);
    setLoadedTeamId(null);

    supabase
      .from('players')
      .select('id, name, position, team_id')
      .eq('team_id', teamId)
      .order('name')
      .then(
        ({ data, error: readError }) => {
          if (cancelled) return;
          if (readError) setError(readError);
          setPlayers(data ?? []);
          setLoadedTeamId(teamId);
        },
        (readError) => {
          if (cancelled) return;
          setError(readError);
          setLoadedTeamId(teamId);
        },
      )
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, [teamId, serverTeam]);

  const noTeam = !serverTeam && Boolean(teamsLoaded);
  const ready = noTeam || (loadedTeamId !== null && loadedTeamId === teamId);
  return { players, loading, error, ready, noTeam };
}
