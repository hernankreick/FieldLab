// Caracterización: tests aeróbicos (sólo aritmética neutral importable desde src/utils).
// Nota: las fórmulas de Yo-Yo IR1 por distancia (Bangsbo et al. 2008) y de Cooper (1968)
// viven inline en src/views/EvaluacionesView.jsx y no son importables en Node sin extraerlas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcUNCa, yoyoIR1, yoyoIR2 } from '../../../src/utils/calculations.js';

test('Test UNCa: zonas como % de la VFA (García, Cappa y Secchi 2013): VFA 20 km/h -> 60–69 %, 70 %, 90 %, 100–110 %', () => {
  const { zones } = calcUNCa(20);
  assert.deepEqual(zones.regenerativo, { min: 12, max: 14, label: 'Regenerativo' });
  assert.equal(zones.aerobicoBase.min, 14);
  assert.equal(zones.umbralAnaer.min, 18);
  assert.equal(zones.hiit.min, 20);
  assert.equal(zones.hiit.max, 22);
});

test('Yo-Yo IR1/IR2: nivel inexistente devuelve valores nulos en lugar de inventar un resultado', () => {
  assert.deepEqual(yoyoIR1(99), { vam: null, vo2max: null });
  assert.deepEqual(yoyoIR2(3), { vam: null, vo2max: null });
});
