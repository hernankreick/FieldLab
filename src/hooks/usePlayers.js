import { useState, useEffect } from 'react';
import { useTeam } from '../context/TeamContext';
import { supabase } from '../lib/supabase';

// players: plantel del equipo activo.
// error: error de la última lectura (null si fue correcta).
// ready: true cuando terminó la lectura del equipo activo (con o sin error), para
// distinguir "todavía cargando" de "el jugador no está en el plantel".
export function usePlayers() {
  const { activeTeam } = useTeam();
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [loadedTeamId, setLoadedTeamId] = useState(null);

  useEffect(() => {
    const teamId = activeTeam?.id;
    if (!teamId || !String(teamId).includes('-')) return;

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
  }, [activeTeam?.id]);

  const ready = loadedTeamId !== null && loadedTeamId === activeTeam?.id;
  return { players, loading, error, ready };
}
