import { test, expect } from '@playwright/test';
import { openApp, goTo, NAV_LABELS, PRIMERA, SEED, SUPABASE_RE, SUPABASE_PATH_RE, ALLOWED_HOSTS } from './helpers.js';

test.describe('Aislamiento de producción (build demo)', () => {
  test('ninguna petición sale hacia Supabase ni hacia hosts no permitidos', async ({ page, context }) => {
    const requests = [];
    context.on('request', r => requests.push(r.url()));
    await openApp(page);
    expect(await page.evaluate(() => window.__FIELDLAB_DEMO_BUILD__)).toBe(true);
    await expect(page).toHaveTitle(/DEMO/);

    for (const label of NAV_LABELS) {
      await goTo(page, label);
      await expect(page.locator('main')).not.toBeEmpty();
    }
    const player = SEED.players.find(p => p.team_id === PRIMERA.id);
    for (const path of [`/rpe/${PRIMERA.id}`, `/hooper/${PRIMERA.id}`, `/wellness?player_id=${player.id}&player_name=x`]) {
      await page.goto(path);
      await page.getByTestId('demo-banner').waitFor();
      await page.waitForLoadState('networkidle');
    }

    const offenders = requests.filter(u => SUPABASE_RE.test(u) || SUPABASE_PATH_RE.test(new URL(u).pathname));
    expect(offenders, 'peticiones a Supabase').toEqual([]);
    const foreign = requests.map(u => new URL(u)).filter(u => !u.protocol.startsWith('data') && !u.protocol.startsWith('blob'))
      .map(u => u.host).filter(h => !ALLOWED_HOSTS.includes(h));
    expect([...new Set(foreign)], 'hosts fuera de la lista permitida').toEqual([]);
    expect(await page.evaluate(() => window.__FIELDLAB_DEMO_BLOCKED__.length)).toBe(0);
    test.info().attach('hosts-contactados.json', { body: JSON.stringify([...new Set(requests.map(u => new URL(u).host))], null, 2), contentType: 'application/json' });
  });

  test('la protección en tiempo de ejecución bloquea fetch y XHR a Supabase', async ({ page, context }) => {
    const reached = [];
    context.on('request', r => { if (SUPABASE_RE.test(r.url())) reached.push(r.url()); });
    await openApp(page);
    const result = await page.evaluate(async () => {
      const out = {};
      try { await fetch('https://abcdefghijklmnop.supabase.co/rest/v1/loads'); out.fetch = 'enviado'; } catch (e) { out.fetch = 'bloqueado'; }
      try { await fetch('/rest/v1/loads'); out.fetchPath = 'enviado'; } catch (e) { out.fetchPath = 'bloqueado'; }
      try { const x = new XMLHttpRequest(); x.open('GET', 'https://abcdefghijklmnop.supabase.co/auth/v1/user'); x.send(); out.xhr = 'enviado'; } catch (e) { out.xhr = 'bloqueado'; }
      try { new WebSocket('wss://abcdefghijklmnop.supabase.co/realtime/v1/websocket'); out.ws = 'enviado'; } catch (e) { out.ws = 'bloqueado'; }
      out.recorded = window.__FIELDLAB_DEMO_BLOCKED__.length;
      return out;
    });
    expect(result).toEqual({ fetch: 'bloqueado', fetchPath: 'bloqueado', xhr: 'bloqueado', ws: 'bloqueado', recorded: 4 });
    expect(reached).toEqual([]);
  });

  test('la Content-Security-Policy bloquea hosts no permitidos', async ({ page, context }) => {
    const reached = [];
    context.on('request', r => { if (r.url().includes('example.com')) reached.push(r.url()); });
    await openApp(page);
    const outcome = await page.evaluate(async () => {
      try { await fetch('https://example.com/'); return 'enviado'; } catch { return 'bloqueado'; }
    });
    expect(outcome).toBe('bloqueado');
    expect(reached).toEqual([]);
  });
});
