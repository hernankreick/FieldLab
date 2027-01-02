import { test, expect } from '@playwright/test';
import { acwrFromLoads, teamAcwrTrend } from '../src/utils/calculations';
import { mergeMobility, ankleData, jointData, mobilityMeasurements } from '../src/utils/mobility';
import { localDate } from '../src/utils/date';

// Sin navegador ni cuenta: solo cálculos.
const today = new Date(2026, 5, 30, 12);
const loads = (days, value) => Array.from({ length: days }, (_, i) => {
  const d = new Date(today);
  d.setDate(d.getDate() - i);
  return { date: localDate(d), value: value(i) };
});

test('tendencia ACWR: hoy es el promedio de los ACWR individuales', () => {
  const a = loads(55, i => 300 + (i % 5) * 40);
  const b = loads(55, i => (i < 7 ? 700 : 250));
  const nuevo = loads(5, () => 900); // sin historial mínimo: no entra
  const trend = teamAcwrTrend({ a, b, nuevo }, 28, today);
  const mean = (acwrFromLoads(a, today).ratio + acwrFromLoads(b, today).ratio) / 2;
  expect(trend).toHaveLength(28);
  expect(trend[27]).toMatchObject({ date: '2026-06-30', count: 2 });
  expect(trend[27].acwr).toBeCloseTo(mean, 10);
  expect(trend[0].acwr).not.toBeNull();
});

test('tendencia ACWR: sin historial no inventa valores', () => {
  const trend = teamAcwrTrend({ a: loads(14, () => 400) }, 28, today);
  expect(trend[27].acwr).not.toBeNull();
  expect(trend[26].acwr).toBeNull();
  expect(teamAcwrTrend({}, 28, today).every(p => p.acwr === null)).toBe(true);
});

test('movilidad: una medición suelta no borra el resto de la ficha', () => {
  const ficha = { type: 'mobility', data: { ankle: { der: '30', izq: '31' }, hip: { flexDer: '110' }, shoulder: {}, fms: { deepSquat: '3' } } };
  const vieja = { type: 'mobility', data: { ankle: {}, hip: { extDer: '12' }, shoulder: {}, fms: {} } };
  const tobillo = { type: 'mobility', data: ankleData({ der: 38, source: 'goniometro' }) };
  expect(mergeMobility([tobillo, ficha, vieja])).toEqual({
    ankle: { der: 38, izq: '31' }, hip: { flexDer: '110' }, shoulder: {}, fms: { deepSquat: '3' },
  });
});

test('movilidad: datos del goniómetro', () => {
  const m = { joint: 'cadera', movement: 'rotacion_interna', side: 'izq', angle: 41 };
  expect(jointData(m, 'x').hip).toEqual({ rotIntIzq: 41 });
  const abd = jointData({ ...m, movement: 'abduccion' }, 'x');
  expect(abd.hip).toBeUndefined();
  expect(abd.measurement.angle).toBe(41);
  expect(ankleData({ izq: 40, der: 30, source: 's' }).asimetria).toBe(25);
  expect(mobilityMeasurements([{ id: 1, date: 'd', type: 'mobility', data: ankleData({ izq: 40, der: 30, source: 's' }) }])[0].value)
    .toBe('Izq 40° · Der 30°');
});
