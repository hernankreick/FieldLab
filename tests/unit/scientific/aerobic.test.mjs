// Tests científicos (todo): Course Navette y Yo-Yo IR1.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcNavette, yoyoIR1 } from '../../../src/utils/calculations.js';

test(
  'DEF-15: Course Navette 20 m, velocidad de la etapa n = 8.0 + 0.5·n km/h (etapa 1 = 8.5 km/h; Léger et al. 1988)',
  { todo: 'DEF-15: calcNavette usa 8.5 + 0.5·palier (desfase de +0.5 km/h)' },
  () => {
    assert.equal(calcNavette(1, 0).vam, 8.5);
    assert.equal(calcNavette(10, 0).vam, 13.0);
  },
);

test(
  'DEF-15: VO2max adultos (≥18 a) = −24.4 + 6.0·VAM (Léger et al. 1988): etapa 10 (13.0 km/h) -> 53.6 ml/kg/min',
  { todo: 'DEF-15: calcNavette usa VO2 = 3.5·VAM − 3.5, fórmula no correspondiente al 20 m SRT' },
  () => {
    assert.equal(calcNavette(10, 0).vo2max, 53.6);
  },
);

test(
  'DEF-23: Yo-Yo IR1, velocidad por nivel (Krustrup et al. 2003; Bangsbo et al. 2008): nivel 9 = 12 km/h, nivel 23 = 19 km/h',
  { todo: 'DEF-23: tabla yoyoIR1 sin fuente (niveles 6–8 inexistentes, velocidades desplazadas); función no usada por las vistas' },
  () => {
    assert.equal(yoyoIR1(9).vam, 12.0);
    assert.equal(yoyoIR1(23).vam, 19.0);
  },
);
