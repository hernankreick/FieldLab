// Caracterización: índice de simetría de miembros (LSI) y VBT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcLSI, lsiStatus, vbtDropoff } from '../../../src/utils/biomechanics.js';
import {
  calcMPV, calcPeakVelocity, calcPower, calcFatigueIndex,
} from '../../../src/utils/vbtCalculations.js';

const close = (actual, expected, tol = 1e-9) =>
  assert.ok(Math.abs(actual - expected) <= tol, `esperado ${expected}, obtenido ${actual}`);

test('LSI = (miembro débil / miembro fuerte) × 100, 100 = simetría perfecta (Grindem et al. 2016): 45/50 -> 90 %', () => {
  close(calcLSI(50, 45), 90);
  close(calcLSI(42, 42), 100);
});

test('LSI ≥ 90 % = criterio de retorno al deporte (Grindem et al. 2016; Kyritsis et al. 2016): 90 -> safe', () => {
  assert.equal(lsiStatus(90), 'safe');
  assert.notEqual(lsiStatus(89.9), 'safe');
});

test('VBT: velocidad media propulsiva = media de velocidades positivas Δx/Δt (González-Badillo & Sánchez-Medina 2010)', () => {
  // tramos: 0.10 m en 0.1 s (1.0 m/s) y 0.15 m en 0.1 s (1.5 m/s) -> media 1.25 m/s
  close(calcMPV([0, 0.10, 0.25], [0, 100, 200]), 1.25, 1e-12);
});

test('VBT: velocidad pico = máximo |Δx/Δt| (González-Badillo & Sánchez-Medina 2010)', () => {
  close(calcPeakVelocity([0, 0.10, 0.25], [0, 100, 200]), 1.5, 1e-12);
});

test('VBT: potencia media P = m·g·v (física newtoniana): 100 kg a 0.8 m/s -> 784.8 W', () => {
  close(calcPower(0.8, 100), 784.8, 1e-9);
});

test('VBT: pérdida de velocidad % = (v1 − vúltima)/v1 × 100 (Sánchez-Medina & González-Badillo 2011): 1.0 -> 0.8 = 20 %', () => {
  close(calcFatigueIndex([1.0, 0.9, 0.8]), 20, 1e-9);
  close(vbtDropoff(0.8, 1.0), 20, 1e-9);
});
