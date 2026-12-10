// Datos FICTICIOS y deterministas para el modo demo.
// Ningún nombre ni valor corresponde a personas reales. Las fechas son
// relativas al día actual para que las ventanas de 7/28 días tengan datos.
//
// Las fechas usan el mismo criterio que la app de producción
// (toISOString, UTC) para que la demo reproduzca su comportamiento actual
// (ver DEF-17 en docs/KNOWN_DEFECTS.md).
//
// El equipo "Primera (demo)" replica el uso real: el formulario QR de RPE
// guarda RPE x 2 en loads.value y la pantalla Sesión guarda RPE x minutos en
// la misma columna (DEF-01). "Sub-18 (demo)" solo tiene cargas en UA, para
// comparar. "Femenino (demo, sin jugadores)" sirve para ver estados vacíos.

export const DEMO_COACH = Object.freeze({
  id: '0d3e0000-0000-4000-8000-000000000001',
  email: 'entrenador@demo.invalid',
});

// PRNG determinista (mulberry32)
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(...parts) {
  let h = 2166136261;
  for (const ch of parts.join('|')) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function demoUuid(...parts) {
  const rnd = mulberry32(hashSeed('uuid', ...parts));
  const hex = () => Math.floor(rnd() * 16).toString(16);
  const block = n => Array.from({ length: n }, hex).join('');
  return `${block(8)}-${block(4)}-4${block(3)}-8${block(3)}-${block(12)}`;
}

function dateDaysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().split('T')[0];
}

function isoDaysAgo(n, hour = 18) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
}

const FIRST = ['Bruno', 'Iván', 'Gael', 'Thiago', 'Mateo', 'Benjamín', 'Joaquín', 'Lautaro',
  'Santino', 'Franco', 'Bautista', 'Emiliano', 'Valentín', 'Ignacio', 'Nahuel', 'Alan',
  'Dylan', 'Ciro', 'Lisandro', 'Ramón', 'Federico', 'Elías', 'Axel', 'Simón', 'Tiziano',
  'Julián', 'Kevin', 'Leonel', 'Marcos', 'Nicanor', 'Octavio', 'Pablo', 'Rafael', 'Teo',
  'Uriel', 'Vicente', 'Zacarías', 'Aarón', 'Camilo', 'Dante'];
const LAST = ['Arbelo', 'Bacigalupo', 'Cendón', 'Dalmasso', 'Echazú', 'Ferrando', 'Garaventa',
  'Herrero', 'Iturbe', 'Jáuregui', 'Lacunza', 'Maidana', 'Noceti', 'Olmedo', 'Pacheco',
  'Quiroga', 'Ravina', 'Saravia', 'Tarditi', 'Urquiza', 'Villafañe', 'Zabala'];
const POSITIONS = ['Arquero', 'Arquero', 'Defensor', 'Defensor', 'Defensor', 'Defensor',
  'Defensor', 'Defensor', 'Defensor', 'Defensor', 'Mediocampista', 'Mediocampista',
  'Mediocampista', 'Mediocampista', 'Mediocampista', 'Mediocampista', 'Mediocampista',
  'Delantero', 'Delantero', 'Delantero', 'Delantero', 'Delantero'];

// Microciclo con partido el domingo (getUTCDay 0). Día sin sesión = sin fila,
// como hace la app hoy con "Descanso".
const MICROCYCLE = {
  0: { rpe: 8, min: 90, label: 'Partido' },
  1: { rpe: 3, min: 40, label: 'Recuperación' },
  2: null,
  3: { rpe: 7, min: 90, label: 'Físico' },
  4: { rpe: 6, min: 80, label: 'Táctico' },
  5: { rpe: 5, min: 65, label: 'Táctico' },
  6: { rpe: 3, min: 50, label: 'Activación' },
};

// Perfiles especiales por índice de jugador del equipo Primera
const PROFILE = {
  4: 'reporta_poco',
  8: 'nuevo',
  12: 'pico_de_carga',
  16: 'lesionado',
  20: 'suplente',
};

function buildTeam({ key, name, category, sex, color, size, mixedQrRows }) {
  const teamId = demoUuid('team', key);
  const team = {
    id: teamId, coach_id: DEMO_COACH.id, name, sport: 'football',
    category, sex, color, created_at: isoDaysAgo(120, 10),
  };
  const players = [];
  const loads = [];
  const wellness = [];
  const evaluations = [];

  for (let i = 0; i < size; i += 1) {
    const rnd = mulberry32(hashSeed(key, 'player', i));
    const playerId = demoUuid('player', key, i);
    const profile = mixedQrRows ? PROFILE[i] : undefined;
    const birthYear = category === 'sub18' ? 2009 + (i % 2) : 1994 + (i % 12);
    players.push({
      id: playerId,
      team_id: teamId,
      name: `${FIRST[(i * 7 + (key.length * 3)) % FIRST.length]} ${LAST[(i * 5 + key.length) % LAST.length]}`,
      position: POSITIONS[i % POSITIONS.length],
      birth_date: `${birthYear}-0${(i % 9) + 1}-1${i % 9}`,
      sport: 'football',
      category,
      sex,
      tag: profile ?? null,
      created_at: profile === 'nuevo' ? isoDaysAgo(10, 9) : isoDaysAgo(110, 9),
    });

    // ── Cargas (UA = RPE x minutos) de los últimos 42 días, sin el día de hoy
    for (let d = 42; d >= 1; d -= 1) {
      if (profile === 'nuevo' && d > 10) continue;
      if (profile === 'lesionado' && d <= 14) continue;
      const date = dateDaysAgo(d);
      const day = MICROCYCLE[new Date(`${date}T12:00:00Z`).getUTCDay()];
      if (!day) continue;
      const r = mulberry32(hashSeed(key, i, 'load', d));
      if (profile === 'reporta_poco' && r() < 0.45) continue;
      if (r() < 0.06) continue; // faltante ocasional
      let rpe = Math.max(1, Math.min(10, day.rpe + Math.round((r() - 0.5) * 2)));
      let min = Math.max(15, day.min + Math.round((r() - 0.5) * 20));
      if (profile === 'suplente' && day.label === 'Partido') min = 25;
      if (profile === 'pico_de_carga' && d <= 7) { rpe = Math.min(10, rpe + 2); min = Math.round(min * 1.25); }
      loads.push({
        id: demoUuid('load', key, i, d), player_id: playerId, coach_id: DEMO_COACH.id,
        date, value: Number((rpe * min).toFixed(1)), notes: null, created_at: isoDaysAgo(d, 20),
      });
      // Fila del formulario QR de RPE en la misma columna (RPE x 2), como en producción
      if (mixedQrRows && r() < 0.35) {
        loads.push({
          id: demoUuid('loadqr', key, i, d), player_id: playerId, coach_id: DEMO_COACH.id,
          date, value: Math.max(1, Math.min(5, Math.round(rpe / 2))) * 2, notes: null,
          created_at: isoDaysAgo(d, 19),
        });
      }
    }

    // ── Hoy: algunos jugadores ya respondieron el QR de RPE; la sesión no se guardó
    if (mixedQrRows && profile !== 'lesionado' && rnd() < 0.62) {
      loads.push({
        id: demoUuid('loadqr-hoy', key, i), player_id: playerId, coach_id: DEMO_COACH.id,
        date: dateDaysAgo(0), value: (2 + Math.floor(rnd() * 4)) * 2, notes: null,
        created_at: new Date().toISOString(),
      });
    }

    // ── Wellness de los últimos 21 días (forma del esquema versionado)
    for (let d = 21; d >= 0; d -= 1) {
      const r = mulberry32(hashSeed(key, i, 'well', d));
      const pReport = profile === 'reporta_poco' ? 0.4 : d === 0 ? 0.6 : 0.85;
      if (r() > pReport) continue;
      if (profile === 'nuevo' && d > 10) continue;
      const injured = profile === 'lesionado';
      const sleep = Math.max(1, Math.min(7, 5 + Math.round((r() - 0.5) * 3)));
      const stress = Math.max(1, Math.min(7, 2 + Math.round(r() * 3)));
      const fatigue = Math.max(1, Math.min(7, (injured ? 5 : 2) + Math.round(r() * 3)));
      const musclePain = Math.max(1, Math.min(7, (injured ? 6 : 2) + Math.round(r() * 2)));
      const row = {
        id: demoUuid('well', key, i, d), player_id: playerId, coach_id: DEMO_COACH.id,
        date: dateDaysAgo(d), sleep, stress, fatigue, muscle_pain: musclePain,
        // Columna generada del esquema versionado: suma cruda, sin invertir el sueño (DEF-07)
        composite: sleep + stress + fatigue + musclePain,
        zones: null, created_at: isoDaysAgo(d, 8),
      };
      // Mapa de dolor: forma que escribe HooperQR (active_zones). En el esquema
      // versionado esa columna no existe (DEF-18); se incluye para poder
      // validar visualmente el mapa.
      if (d <= 2 && (injured || r() < 0.2)) {
        row.active_zones = injured
          ? { isquio_der: 'alto', rodilla_der: 'moderado' }
          : { [r() < 0.5 ? 'cuadricep_izq' : 'aductor_der']: r() < 0.5 ? 'leve' : 'moderado' };
      }
      wellness.push(row);
    }

    // ── Evaluaciones guardadas en Supabase por la app (tipos que escribe el código)
    if (i % 3 === 0 && profile !== 'nuevo') {
      const r = mulberry32(hashSeed(key, i, 'eval'));
      const base10 = 1.68 + r() * 0.22;
      const evDate = dateDaysAgo(18);
      [['sprint10', 10, base10], ['sprint20', 20, base10 + 1.25 + r() * 0.1], ['sprint30', 30, base10 + 2.45 + r() * 0.15]]
        .forEach(([type, dist, t]) => evaluations.push({
          id: demoUuid('ev', key, i, type), player_id: playerId, coach_id: DEMO_COACH.id,
          date: evDate, type, data: { tiempo: Number(t.toFixed(2)), velocidad: Number(((dist / t) * 3.6).toFixed(2)) },
          created_at: isoDaysAgo(18, 11),
        }));
      [['CMJ', 34 + r() * 10], ['SJ', 30 + r() * 9]].forEach(([jumpType, h], k) => {
        const flightTime = Math.round(Math.sqrt((8 * (h / 100)) / 9.81) * 1000);
        evaluations.push({
          id: demoUuid('ev', key, i, jumpType), player_id: playerId, coach_id: DEMO_COACH.id,
          date: dateDaysAgo(25 - k), type: 'jump',
          data: { jumpType, height: Number(h.toFixed(1)), flightTime, power: Math.round(60.7 * h + 45.3 * 75 - 2055), kneeAngle: null },
          created_at: isoDaysAgo(25 - k, 11),
        });
      });
    }
  }

  return { team, players, loads, wellness, evaluations };
}

// Historiales que la app guarda solo en localStorage (Bosco, Goniómetro)
function buildLocalStorageSeed() {
  const bosco = [];
  const tests = [['CMJ', 38], ['SJ', 33], ['DJ', 29]];
  for (let k = 0; k < 6; k += 1) {
    const [testType, base] = tests[k % 3];
    const r = mulberry32(hashSeed('bosco', k));
    const heights = [0, 1, 2].map(() => Math.round(base + (r() - 0.5) * 6));
    bosco.push({
      id: 1700000000000 + k, testType, modo: 'A', lateralidad: 'bilateral',
      jumps: heights.map(h => ({ height: h })),
      stats: { best: Math.max(...heights), avg: Math.round(heights.reduce((a, b) => a + b, 0) / 3), worst: Math.min(...heights) },
      resultadoIzq: null, lsi: null, bodyMass: 75, date: isoDaysAgo(3 + k * 4, 11),
    });
  }
  const goniometro = [
    ['dorsiflex_izq', 'Dorsiflexión Tobillo Izquierdo', 38, 35, { optimo: 35, precaucion: 25 }],
    ['dorsiflex_der', 'Dorsiflexión Tobillo Derecho', 31, 35, { optimo: 35, precaucion: 25 }],
  ].map(([testId, testLabel, angle, normalMin, normal], k) => ({
    id: 1700000100000 + k, testId, testLabel, angle, normalMin, normal, date: isoDaysAgo(6 + k, 10),
  }));
  return {
    [`fieldlab_${DEMO_COACH.id}_bosco`]: bosco,
    [`fieldlab_${DEMO_COACH.id}_goniometro`]: goniometro,
  };
}

export function buildSeed() {
  const teams = [
    buildTeam({ key: 'primera', name: 'Primera (demo)', category: 'senior', sex: 'male', color: '#38bdf8', size: 22, mixedQrRows: true }),
    buildTeam({ key: 'sub18', name: 'Sub-18 (demo)', category: 'sub18', sex: 'male', color: '#22c55e', size: 18, mixedQrRows: false }),
    buildTeam({ key: 'femenino', name: 'Femenino (demo, sin jugadores)', category: 'senior', sex: 'female', color: '#f59e0b', size: 0, mixedQrRows: false }),
  ];
  return {
    tables: {
      teams: teams.map(t => t.team),
      players: teams.flatMap(t => t.players),
      loads: teams.flatMap(t => t.loads),
      wellness: teams.flatMap(t => t.wellness),
      evaluations: teams.flatMap(t => t.evaluations),
      athletes: [],
      mobility_assessments: [],
    },
    localStorage: buildLocalStorageSeed(),
  };
}
