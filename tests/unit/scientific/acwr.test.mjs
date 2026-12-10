// Tests científicos (todo): ACWR. Afirman el valor CORRECTO; fallan con el código actual.
// Se convierten en tests normales sólo cuando el dueño aprueba la corrección.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcACWR } from '../../../src/utils/calculations.js';
import { getPlayerAlerts } from '../../../src/utils/alerts.js';

const CLASSIFIED = ['undertrain', 'optimal', 'caution', 'high'];
const close = (actual, expected, tol = 1e-4) =>
  assert.ok(Math.abs(actual - expected) <= tol, `esperado ${expected}, obtenido ${actual}`);

test(
  'DEF-06: con 1 día de historial no hay carga crónica (ventana de 28 d, Gabbett 2016; Williams et al. 2017) -> no debe clasificar el riesgo',
  { todo: 'DEF-06: calcACWR clasifica "optimal" (ratio 1.0) con un solo día; EWMA sembrada con el primer valor' },
  () => {
    const r = calcACWR([500]);
    assert.ok(!CLASSIFIED.includes(r.risk), `risk="${r.risk}", ratio=${r.ratio}: debería marcar datos insuficientes`);
  },
);

test(
  'DEF-06: días sin registro (null) no son carga 0; 20 de 28 días faltantes -> datos insuficientes, no "high" (Williams et al. 2017: requiere período de arranque)',
  { todo: 'DEF-06: faltante tratado como 0 y semilla 0 inflan el ratio' },
  () => {
    const series = [...Array(20).fill(null), ...Array(8).fill(400)];
    const r = calcACWR(series);
    assert.ok(!CLASSIFIED.includes(r.risk), `risk="${r.risk}", ratio=${r.ratio.toFixed(2)}: con 8/28 días no hay crónica válida`);
  },
);

test(
  'DEF-05: el ACWR se calcula sobre DÍAS, no sobre filas (Williams et al. 2017): composición de Dashboard.jsx:168-169 con doble sesión -> ratio 1.169',
  { todo: 'DEF-05: Dashboard pasa filas de loads (varias por día, sin días vacíos) a calcACWR' },
  () => {
    // 28 días con 1 sesión de 300 UA + una 2.ª sesión de 300 UA el último día.
    const days = Array.from({ length: 28 }, (_, i) => `2026-03-${String(i + 1).padStart(2, '0')}`);
    const rows = [...days.map(date => ({ date, value: 300 })), { date: days[27], value: 300 }];
    // Réplica exacta de Dashboard.jsx:168-169 (getLoadsBatch -> map value -> calcACWR)
    const loadValues = rows.map(l => Number(l.value));
    const dashboard = calcACWR(loadValues);
    // Correcto: serie diaria con suma por día
    const LA = 0.25, LC = 2 / 29;
    const expected = (300 + LA * 300) / (300 + LC * 300);
    close(dashboard.ratio, expected);
  },
);

test(
  'DEF-08: ACWR > 1.5 no debe presentarse como predictor de lesión (Impellizzeri et al. 2020; Lolli et al. 2019)',
  { todo: 'DEF-08: alerts.js etiqueta "Riesgo de Lesión" y "alto riesgo de lesión"' },
  () => {
    const [alert] = getPlayerAlerts({ id: 1, name: 'Test' }, { ratio: 1.6 }, new Date().toISOString());
    assert.ok(alert, 'debe existir una alerta de carga');
    assert.doesNotMatch(`${alert.label} ${alert.message}`, /riesgo de lesi[oó]n/i);
  },
);
