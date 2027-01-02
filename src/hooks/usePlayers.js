import { useState, useEffect, useCallback } from 'react';
import { useTeam } from '../context/TeamContext';
import { supabase } from '../lib/supabase';

const query = teamId => supabase
  .from('players')
  .select('id, name, position, team_id')
  .eq('team_id', teamId)
  .order('name');

export function usePlayers() {
  const { activeTeam } = useTeam();
  const teamId = activeTeam?.id;
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setPlayers([]);
    if (!teamId) return;

    setLoading(true);
    query(teamId)
      .then(({ data }) => setPlayers(data ?? []))
      .finally(() => setLoading(false));
  }, [teamId]);

  const reload = useCallback(async () => {
    if (!teamId) return;
    const { data } = await query(teamId);
    if (data) setPlayers(data);
  }, [teamId]);

  return { players, loading, reload };
}
