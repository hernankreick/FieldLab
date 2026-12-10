// Tests científicos (todo): fechas locales y datos faltantes en storage.getPlayerRecentLoads.
// La zona horaria se fija ANTES de usar Date; el reloj se simula con mock.timers.
process.env.TZ = 'America/Argentina/Buenos_Aires';

import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { getPlayerRecentLoads } from '../../../src/utils/storage.js';

// localStorage vacío (Node no lo trae)
globalThis.localStorage = {
  getItem: () => null, setItem: () => {}, removeItem: () => {}, key: () => null, length: 0,
};

test(
  'DEF-17: la fecha de la sesión es la fecha LOCAL del club: 10/03 23:30 en Buenos Aires -> último día "2026-03-10"',
  { todo: 'DEF-17: storage usa toISOString() (UTC) y devuelve "2026-03-11"' },
  () => {
    mock.timers.enable({ apis: ['Date'], now: new Date('2026-03-11T02:30:00Z') });
    try {
      const series = getPlayerRecentLoads('p1', 7);
      assert.equal(series.at(-1).date, '2026-03-10');
    } finally {
      mock.timers.reset();
    }
  },
);

test(
  'DEF-06: un día sin sesión registrada es "dato faltante" (null), no carga 0 UA (Williams et al. 2017; Windt & Gabbett 2016)',
  { todo: 'DEF-06: getPlayerRecentLoads rellena con load 0 los días sin registro' },
  () => {
    const series = getPlayerRecentLoads('p1', 3);
    assert.equal(series.length, 3);
    for (const d of series) assert.equal(d.load, null);
  },
);
