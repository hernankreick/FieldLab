// Caracterización: velocidad, sprint y déficit de cambio de dirección (fórmula, no interpretación).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSrc } from './_helpers/load.mjs';
import { calcSprintCurvo } from '../../../src/utils/calculations.js';

// speed.js importa './thresholds' sin extensión (estilo Vite): se carga con el hook de tests.
const { calcVelocity, calcCodDeficit, sprintStatus } = await loadSrc('src/utils/speed.js');

const close = (actual, expected, tol = 1e-9) =>
  assert.ok(Math.abs(actual - expected) <= tol, `esperado ${expected}, obtenido ${actual}`);

test('velocidad media v = d / t (cinemática): 30 m en 4.0 s -> 7.5 m/s', () => {
  close(calcVelocity(30, 4), 7.5);
});

test('velocidad del parcial 10–20 m = 10 m / (t20 − t10) (cinemática de splits): 1.80 s y 3.00 s -> 8.33 m/s', () => {
  close(calcVelocity(10, 3.00 - 1.80), 10 / 1.2, 1e-9);
});

test('velocidad en km/h = (d / t) × 3.6: sprint curvo 20 m en 3.0 s -> 24 km/h', () => {
  assert.equal(calcSprintCurvo(20, 3).velocidad, 24);
});

test('COD deficit = t(COD) − t(sprint lineal de igual distancia) (Nimphius et al. 2016): 2.50 − 1.80 = 0.70 s', () => {
  assert.equal(calcCodDeficit(2.5, 1.8), 0.7);
});

test('sprint: menor tiempo = mejor rendimiento (dirección de la clasificación con referencias explícitas)', () => {
  const ref = { safe: 1.75, warning: 1.90 };
  assert.equal(sprintStatus(1.70, ref), 'safe');
  assert.equal(sprintStatus(1.80, ref), 'warning');
  assert.equal(sprintStatus(2.00, ref), 'danger');
});
