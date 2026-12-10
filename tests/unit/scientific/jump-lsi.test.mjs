// Tests científicos (todo): LSI de saltos unilaterales.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcLSI, lsiStatus, jumpHeightFromFlightTime } from '../../../src/utils/biomechanics.js';

const close = (actual, expected, tol = 0.05) =>
  assert.ok(Math.abs(actual - expected) <= tol, `esperado ${expected}, obtenido ${actual}`);

test(
  'DEF-13: LSI de salto se calcula sobre ALTURA (h = g·t²/8, Bosco 1983), no sobre tiempo de vuelo: TV 0.50/0.45 s -> LSI 81 %, no 90 %',
  { todo: 'DEF-13: EvaluacionesView.jsx:101 pasa tiempos de vuelo crudos a calcLSI' },
  () => {
    const tvIzq = 0.50, tvDer = 0.45;
    // Réplica exacta de EvaluacionesView.jsx:99-101 (entradas "TV Pierna Izq/Der (s)")
    const viewLsi = calcLSI(Math.max(tvIzq, tvDer), Math.min(tvIzq, tvDer));
    const hI = jumpHeightFromFlightTime(tvIzq), hD = jumpHeightFromFlightTime(tvDer);
    const expected = calcLSI(Math.max(hI, hD), Math.min(hI, hD)); // (0.45/0.50)^2 × 100 = 81
    close(expected, 81);
    close(viewLsi, expected);
    assert.equal(lsiStatus(viewLsi), 'danger'); // 81 % < 85 %: asimetría significativa
  },
);
