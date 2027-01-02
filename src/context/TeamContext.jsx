import { createContext, useContext, useState, useEffect } from 'react';
import { useAuth } from './AuthContext';
import { getTeams, createTeam } from '../lib/db';

const TeamContext = createContext(null);

export function TeamProvider({ children }) {
  const { coach } = useAuth();
  const [teams, setTeams] = useState([]);
  const [activeTeamId, setActiveTeamId] = useState(
    () => localStorage.getItem('fieldlab_active_team')
  );

  useEffect(() => {
    setTeams([]); // no arrastrar los equipos de otra sesión
    if (!coach?.id) return;
    getTeams(coach.id)
      .then(rows => {
        if (!rows?.length) return;
        setTeams(rows);
        setActiveTeamId(prev =>
          rows.find(t => t.id === prev) ? prev : rows[0].id
        );
      })
      .catch(err => console.error('getTeams error:', err));
  }, [coach?.id]);

  const activeTeam = teams.find(t => t.id === activeTeamId) ?? teams[0];

  function switchTeam(id) {
    setActiveTeamId(id);
    localStorage.setItem('fieldlab_active_team', id);
  }

  // Lanza si no se pudo guardar: nunca simular un equipo que no está en la base.
  async function addTeam(teamData) {
    if (!coach?.id) throw new Error('Sin sesión');
    const newTeam = await createTeam({ ...teamData, coach_id: coach.id });
    setTeams(prev => [...prev, newTeam]);
    switchTeam(newTeam.id);
    return newTeam;
  }

  function removeTeam(id) {
    setTeams(prev => {
      if (prev.length <= 1) return prev;
      const next = prev.filter(t => t.id !== id);
      if (activeTeamId === id) switchTeam(next[0].id);
      return next;
    });
  }

  return (
    <TeamContext.Provider value={{ teams, activeTeam, activeTeamId, switchTeam, addTeam, removeTeam }}>
      {children}
    </TeamContext.Provider>
  );
}

export function useTeam() {
  const ctx = useContext(TeamContext);
  if (!ctx) throw new Error('useTeam must be used inside TeamProvider');
  return ctx;
}
