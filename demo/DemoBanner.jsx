import { useState } from 'react';
import { getScenario, setScenario, SCENARIOS, SCENARIO_LABELS } from './scenario';
import { resetDemoData } from './demoSupabase';
import { buildSeed } from './seed';

// Banner fijo que identifica el entorno de demostración. Solo existe en el
// build demo (demo/main.demo.jsx); producción no lo importa.

const bar = {
  position: 'sticky', top: 0, zIndex: 9999,
  paddingTop: 'env(safe-area-inset-top, 0px)',
  background: '#f59e0b', color: '#0f172a',
  fontFamily: 'Inter, system-ui, sans-serif',
};
const row = {
  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8,
  padding: '6px 12px', fontSize: 13, fontWeight: 700, minHeight: 44,
};
const btn = {
  minHeight: 44, minWidth: 44, padding: '0 14px', borderRadius: 10,
  border: '1px solid #0f172a', background: 'transparent', color: '#0f172a',
  fontSize: 14, fontWeight: 700, cursor: 'pointer',
};
const panel = {
  background: '#0f172a', color: '#f8fafc', padding: 12, display: 'grid', gap: 8,
  borderBottom: '2px solid #f59e0b', fontWeight: 500, fontSize: 14,
};
const option = active => ({
  ...btn, width: '100%', textAlign: 'left', color: '#f8fafc',
  borderColor: active ? '#38bdf8' : '#334155', background: active ? '#0c4a6e' : 'transparent',
});

function publicLinks() {
  const { tables } = buildSeed();
  const team = tables.teams[0];
  const player = tables.players.find(p => p.team_id === team.id);
  const q = new URLSearchParams({ player_id: player.id, player_name: player.name });
  return [
    { label: 'Formulario Hooper (QR del equipo)', href: `/hooper/${team.id}` },
    { label: 'Formulario RPE (QR del equipo)', href: `/rpe/${team.id}` },
    { label: 'Wellness personal (QR del jugador)', href: `/wellness?${q.toString()}` },
    { label: 'Volver a la app del entrenador', href: '/' },
  ];
}

export default function DemoBanner() {
  const [open, setOpen] = useState(false);
  const scenario = getScenario();

  function chooseScenario(value) {
    setScenario(value);
    const url = new URL(window.location.href);
    url.searchParams.delete('escenario');
    window.location.replace(url.toString());
  }

  function reset() {
    resetDemoData();
    window.location.replace('/');
  }

  return (
    <div style={bar} data-testid="demo-banner" role="region" aria-label="Entorno de demostración">
      <div style={row}>
        <span>
          DEMO · datos ficticios · sin conexión a servidores
          {scenario !== SCENARIOS.NORMAL && (
            <span data-testid="demo-scenario"> · Escenario: {SCENARIO_LABELS[scenario]}</span>
          )}
        </span>
        <button type="button" style={btn} onClick={() => setOpen(o => !o)} aria-expanded={open}>
          {open ? 'Cerrar' : 'Opciones'}
        </button>
      </div>
      {open && (
        <div style={panel} data-testid="demo-panel">
          <strong>Escenario de prueba</strong>
          {Object.values(SCENARIOS).map(value => (
            <button key={value} type="button" style={option(scenario === value)} onClick={() => chooseScenario(value)}>
              {SCENARIO_LABELS[value]}
            </button>
          ))}
          <strong style={{ marginTop: 8 }}>Formularios públicos simulados</strong>
          {publicLinks().map(link => (
            <a key={link.href} href={link.href} style={{ ...option(false), display: 'flex', alignItems: 'center', textDecoration: 'none' }}>
              {link.label}
            </a>
          ))}
          <button type="button" style={{ ...option(false), borderColor: '#ef4444' }} onClick={reset}>
            Restablecer datos de la demo
          </button>
          <span style={{ color: '#94a3b8', fontSize: 13 }}>
            Los cambios se guardan solo en este navegador. Nada se envía a Supabase.
          </span>
        </div>
      )}
    </div>
  );
}
