// Tests científicos (todo): interpretación del COD deficit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSrc } from '../characterization/_helpers/load.mjs';

const { codDeficitType } = await loadSrc('src/utils/speed.js');

test(
  'DEF-16: un COD deficit casi nulo (0.05 s) no debe rotularse como "déficit" (Nimphius et al. 2016/2018: interpretación relativa, sin corte absoluto de 0.3 s)',
  { todo: 'DEF-16: codDeficitType siempre devuelve un tipo de "Déficit" (nunca verde); corte 0.3 s sin fuente' },
  () => {
    const label = codDeficitType(0.05);
    assert.doesNotMatch(String(label), /d[ée]ficit/i);
  },
);
