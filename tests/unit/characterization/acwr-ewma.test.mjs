// Caracterización: ACWR por EWMA sobre una serie DIARIA completa (28 días, sin huecos).
// Sólo se fija la aritmética EWMA; NO se fija el manejo de datos faltantes ni de historiales
// cortos (ver tests/unit/scientific/acwr.test.mjs, DEF-05/DEF-06).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcACWR } from '../../../src/utils/calculations.js';
import { acwrStatus } from '../../../src/utils/biomechanics.js';

const close = (actual, expected, tol = 1e-6) =>
  assert.ok(Math.abs(actual - expected) <= tol, `esperado ${expected}, obtenido ${actual}`);

const LA = 2 / (7 + 1);   // 0.25
const LC = 2 / (28 + 1);  // 0.0690

test('EWMA ACWR con λa = 2/(7+1) y λc = 2/(28+1) (Williams et al. 2017): 28 días constantes -> ratio 1.0', () => {
  const r = calcACWR(Array(28).fill(400));
  close(r.acute, 400);
  close(r.chronic, 400);
  close(r.ratio, 1);
});

test('EWMA ACWR (Williams et al. 2017): escalón 21 d × 400 UA + 7 d × 600 UA coincide con la forma cerrada', () => {
  const series = [...Array(21).fill(400), ...Array(7).fill(600)];
  const r = calcACWR(series);
  const acute = 600 - 200 * (1 - LA) ** 7;
  const chronic = 600 - 200 * (1 - LC) ** 7;
  close(r.acute, acute);
  close(r.chronic, chronic);
  close(r.ratio, acute / chronic);
  close(r.ratio, 1.19758, 1e-4);
});

test('EWMA ACWR (Williams et al. 2017): sesión doble del mismo día sumada en UNA entrada diaria', () => {
  const series = [...Array(27).fill(300), 600];
  const r = calcACWR(series);
  close(r.acute, 300 + LA * 300);
  close(r.chronic, 300 + LC * 300);
});

test('Zonas descriptivas del ratio (Gabbett 2016): 0.8–1.3 safe, 1.3–1.5 warning, >1.5 danger, <0.8 warning', () => {
  assert.equal(acwrStatus(1.0), 'safe');
  assert.equal(acwrStatus(0.8), 'safe');
  assert.equal(acwrStatus(1.3), 'safe');
  assert.equal(acwrStatus(1.4), 'warning');
  assert.equal(acwrStatus(1.6), 'danger');
  assert.equal(acwrStatus(0.7), 'warning');
});
