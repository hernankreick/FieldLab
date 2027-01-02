// Caracterización: salto y potencia (Batería de Bosco).
// Fija el comportamiento ACTUAL que se considera científicamente correcto.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  jumpHeightFromFlightTime, sayersPower, calcRSI, calcIUE,
} from '../../../src/utils/biomechanics.js';
import {
  flightToHeight, heightToSayers, calcRSI as calcRSIcmMs, calcElasticEfficiency,
} from '../../../src/hooks/useManualTimer.js';

const close = (actual, expected, tol = 1e-9) =>
  assert.ok(Math.abs(actual - expected) <= tol, `esperado ${expected}, obtenido ${actual}`);

test('altura por tiempo de vuelo h = g·t²/8 (Bosco et al. 1983): t=0.5 s -> 0.3066 m', () => {
  close(jumpHeightFromFlightTime(0.5), (9.81 * 0.5 * 0.5) / 8);
  close(jumpHeightFromFlightTime(0.5), 0.3065625);
});

test('altura por tiempo de vuelo h = g·t²/8 en cm redondeado (Bosco 1983): 500 ms -> 31 cm, 600 ms -> 44 cm', () => {
  assert.equal(flightToHeight(500), 31);
  assert.equal(flightToHeight(600), 44);
});

test('h = g·t²/8 es cuadrática: duplicar t multiplica h por 4 (Bosco 1983)', () => {
  close(jumpHeightFromFlightTime(0.6) / jumpHeightFromFlightTime(0.3), 4, 1e-12);
});

test('potencia pico de Sayers P = 60.7·h(cm) + 45.3·masa(kg) − 2055 (Sayers et al. 1999): 40 cm, 80 kg -> 3997 W', () => {
  close(sayersPower(40, 80), 3997, 1e-9);
  assert.equal(heightToSayers(40, 80), 3997);
  assert.equal(heightToSayers(40.4, 80), 4021); // redondeo a W enteros
});

test('RSI = altura (m) / tiempo de contacto (s) (Flanagan & Comyns 2008): 0.30 m / 0.20 s = 1.5', () => {
  close(calcRSI(0.30, 0.20), 1.5, 1e-12);
});

test('RSI = altura / contacto con entradas en cm y ms (Flanagan & Comyns 2008): 30 cm / 200 ms = 1.50 (string 2 decimales)', () => {
  assert.equal(calcRSIcmMs(30, 200), '1.50');
});

test('índice de utilización elástica IUE = (CMJ − SJ)/SJ × 100 (Bosco 1983; Komi & Bosco 1978): CMJ 40, SJ 36 -> 11.1 %', () => {
  close(calcIUE(40, 36), (4 / 36) * 100, 1e-9);
  assert.equal(calcElasticEfficiency(40, 36), 11);
});
