// Evaluaciones de movilidad en `evaluations` (type 'mobility').
//
// El perfil guarda la ficha completa: { ankle, hip, shoulder, fms }.
// Las mediciones con cámara o goniómetro guardan solo lo medido, con `source`:
//   { source, label, ankle: { der } , ... }

const SECTIONS = ['ankle', 'hip', 'shoulder', 'fms'];

// Ficha vigente a partir de las evaluaciones, de la más nueva a la más vieja.
// Las mediciones sueltas pisan solo su campo; la última ficha completa cierra la
// búsqueda, para no revivir un valor que el entrenador borró.
export function mergeMobility(evals) {
  const out = { ankle: {}, hip: {}, shoulder: {}, fms: {} };
  for (const e of evals ?? []) {
    if (e.type !== 'mobility') continue;
    const d = e.data ?? {};
    for (const s of SECTIONS) {
      for (const [field, v] of Object.entries(d[s] ?? {})) {
        if (out[s][field] === undefined && v !== '' && v != null) out[s][field] = v;
      }
    }
    if (!d.source) break;
  }
  return out;
}

export function asymmetryPct(a, b) {
  const max = Math.max(a, b);
  return max > 0 ? Math.round((Math.abs(a - b) / max) * 100) : 0;
}

export function ankleData({ izq, der, source, mode }) {
  const ankle = {};
  if (izq != null) ankle.izq = izq;
  if (der != null) ankle.der = der;
  const data = { source, label: 'Dorsiflexión de tobillo', ankle };
  if (izq != null && der != null) data.asimetria = asymmetryPct(izq, der);
  if (mode) data.mode = mode;
  return data;
}

// Campo de la ficha del perfil para cada movimiento; los que no están
// (p. ej. abducción de cadera) quedan solo en `measurement`.
const PROFILE_FIELD = {
  cadera: { section: 'hip',      flexion: 'flex', extension: 'ext', rotacion_interna: 'rotInt', rotacion_externa: 'rotExt' },
  hombro: { section: 'shoulder', flexion: 'flex', abduccion: 'abd', rotacion_interna: 'rotInt', rotacion_externa: 'rotExt' },
};

// entry: medición del goniómetro de cadera/hombro.
export function jointData(entry, label) {
  const { joint, movement, side, angle, optimo, status, asiPct } = entry;
  const data = {
    source: 'goniometro',
    label,
    measurement: { joint, movement, side, angle, optimo, status, asiPct },
  };
  const map = PROFILE_FIELD[joint];
  const field = map?.[movement];
  if (field) data[map.section] = { [`${field}${side === 'der' ? 'Der' : 'Izq'}`]: angle };
  return data;
}

// Mediciones sueltas para listar: [{ id, date, label, value }], más nueva primero.
export function mobilityMeasurements(evals) {
  return (evals ?? [])
    .filter(e => e.type === 'mobility' && e.data?.source)
    .map(e => {
      const { label, ankle, measurement, angle } = e.data;
      const value = ankle
        ? [['Izq', ankle.izq], ['Der', ankle.der]]
            .filter(([, v]) => v != null).map(([s, v]) => `${s} ${v}°`).join(' · ')
        : measurement
        ? `${measurement.side === 'der' ? 'Der' : 'Izq'} ${measurement.angle}°`
        : `${angle}°`;
      return { id: e.id, date: e.date, label, value };
    });
}
