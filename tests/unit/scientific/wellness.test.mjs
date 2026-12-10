// Tests científicos (todo): escala Hooper.
// Nota: biomechanics.hooperStatus no es usada hoy por ninguna vista (código muerto), pero es
// una función pública y su convención de sueño está invertida respecto de Hooper.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hooperStatus } from '../../../src/utils/biomechanics.js';

test(
  'DEF-07: escala Hooper 1–7 con 1 = muy bueno (Hooper & Mackinnon 1995): sin dolor (1) y sueño muy bueno (1) -> safe',
  { todo: 'DEF-07: hooperStatus trata sueño bajo como malo (escala invertida)' },
  () => {
    assert.equal(hooperStatus(1, 1), 'safe');
  },
);

test(
  'DEF-07: escala Hooper 1–7 (Hooper & Mackinnon 1995): dolor 7 y sueño 7 (peor posible) -> danger',
  { todo: 'DEF-07: hooperStatus usa doms > 7 (imposible en escala 1–7) y sueño invertido' },
  () => {
    assert.equal(hooperStatus(7, 7), 'danger');
  },
);
