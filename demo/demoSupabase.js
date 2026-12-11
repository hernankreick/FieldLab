// Cliente Supabase FICTICIO para el modo demo.
//
// En `vite build --mode demo` este módulo reemplaza a src/lib/supabase.js
// (ver scripts/vite-plugin-demo.js). No importa @supabase/supabase-js ni hace
// ninguna petición de red: todo vive en memoria y en localStorage con el
// prefijo fieldlab_demo_.
//
// Implementa solo la parte de la API que usa la app hoy (from/select/insert/
// upsert/update/delete, filtros eq/neq/gt/gte/lt/lte/in/is, order, limit,
// single/maybeSingle y auth). Es permisivo con las columnas: acepta lo que la
// app escribe, aunque el esquema versionado lo rechazaría (DEF-18). No
// reproduce RLS ni permisos.
//
// A propósito NO expone .catch()/.finally() en el query builder, igual que
// supabase-js 2.x: así la demo reproduce DEF-19 en vez de ocultarlo.

import { buildSeed, DEMO_COACH } from './seed';
import { getScenario, SCENARIOS } from './scenario';

const DB_KEY = 'fieldlab_demo_db_v1';
// Control para pruebas: lista de tablas (separadas por coma) cuya lectura falla.
// Permite probar un error parcial, por ejemplo plantel correcto y cargas con error.
const FAIL_TABLES_KEY = 'fieldlab_demo_fail_tables';

function failingReadTables() {
  try {
    return (sessionStorage.getItem(FAIL_TABLES_KEY) || '').split(',').map(t => t.trim()).filter(Boolean);
  } catch {
    return [];
  }
}
const SIGNED_OUT_KEY = 'fieldlab_demo_signed_out';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SCENARIO_DELAY_MS = { [SCENARIOS.LENTO]: 2500 };

let db = null;

function seedLocalStorage(entries) {
  Object.entries(entries).forEach(([key, value]) => {
    if (localStorage.getItem(key) == null) localStorage.setItem(key, JSON.stringify(value));
  });
}

function loadDb() {
  if (db) return db;
  try {
    const saved = JSON.parse(localStorage.getItem(DB_KEY) || 'null');
    if (saved?.tables) { db = saved; return db; }
  } catch { /* datos corruptos: se regenera */ }
  const seed = buildSeed();
  db = { tables: seed.tables, createdAt: new Date().toISOString() };
  seedLocalStorage(seed.localStorage);
  persist();
  return db;
}

function persist() {
  try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch { /* cuota llena: queda en memoria */ }
}

export function resetDemoData() {
  Object.keys(localStorage)
    .filter(k => k.startsWith('fieldlab_'))
    .forEach(k => localStorage.removeItem(k));
  sessionStorage.removeItem(SIGNED_OUT_KEY);
  db = null;
  loadDb();
}

function newId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return `${Date.now().toString(16).padStart(8, '0')}-0000-4000-8000-${Math.random().toString(16).slice(2, 14).padEnd(12, '0')}`;
}

// Restricciones que el código ya espera (db.js trata 23505 como duplicado)
const UNIQUE_KEYS = { wellness: ['player_id', 'date'] };

function withDefaults(table, row) {
  const out = { id: newId(), created_at: new Date().toISOString(), ...row };
  if (table === 'wellness' && [out.sleep, out.stress, out.fatigue, out.muscle_pain].every(v => v != null)) {
    // Columna generada del esquema: suma cruda, sin invertir el sueño (DEF-07)
    out.composite = out.sleep + out.stress + out.fatigue + out.muscle_pain;
  }
  return out;
}

function compare(a, b) {
  const na = Number(a); const nb = Number(b);
  if (a !== '' && b !== '' && a != null && b != null && !Number.isNaN(na) && !Number.isNaN(nb)
      && typeof a !== 'boolean' && !/^\d{4}-\d{2}-\d{2}/.test(String(a))) {
    return na - nb;
  }
  return String(a).localeCompare(String(b));
}

function splitTopLevel(str) {
  const parts = []; let depth = 0; let cur = '';
  for (const ch of str) {
    if (ch === '(') depth += 1;
    if (ch === ')') depth -= 1;
    if (ch === ',' && depth === 0) { parts.push(cur.trim()); cur = ''; } else cur += ch;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

function project(table, row, columns) {
  if (!columns || columns.trim() === '*') return { ...row };
  const out = {};
  splitTopLevel(columns).forEach(col => {
    const embed = col.match(/^(\w+)\((.*)\)$/);
    if (embed) {
      const [, rel, inner] = embed;
      // Relación muchos-a-uno usada por la app: players -> teams(coach_id)
      const fk = `${rel.replace(/s$/, '')}_id`;
      const target = loadDb().tables[rel]?.find(r => r.id === row[fk]);
      out[rel] = target ? project(rel, target, inner) : null;
    } else if (col === '*') {
      Object.assign(out, row);
    } else {
      out[col] = row[col] === undefined ? null : row[col];
    }
  });
  return out;
}

function demoError(message, code = 'DEMO') {
  return { message, code, details: null, hint: 'Error simulado por el modo demo' };
}

class DemoQuery {
  constructor(table) {
    this.table = table;
    this.op = 'select';
    this.columns = '*';
    this.filters = [];
    this.orders = [];
    this.limitN = null;
    this.singleMode = null;
    this.payload = null;
    this.returning = false;
    this.onConflict = null;
  }

  select(columns = '*') {
    if (this.op === 'select') this.columns = columns;
    else { this.returning = true; this.columns = columns; }
    return this;
  }

  insert(rows) { this.op = 'insert'; this.payload = rows; return this; }

  upsert(rows, opts = {}) { this.op = 'upsert'; this.payload = rows; this.onConflict = opts.onConflict ?? null; return this; }

  update(values) { this.op = 'update'; this.payload = values; return this; }

  delete() { this.op = 'delete'; return this; }

  // Postgres rechaza un texto que no es UUID en columnas uuid (error 22P02);
  // la app depende de ese error para mostrar "QR inválido".
  checkUuid(col, v) {
    if ((col === 'id' || col.endsWith('_id')) && v != null && !UUID_RE.test(String(v))) {
      this.invalid = demoError(`invalid input syntax for type uuid: "${v}"`, '22P02');
    }
  }

  eq(col, v) { this.checkUuid(col, v); this.filters.push(r => r[col] != null && String(r[col]) === String(v)); return this; }

  neq(col, v) { this.filters.push(r => String(r[col]) !== String(v)); return this; }

  gt(col, v) { this.filters.push(r => r[col] != null && compare(r[col], v) > 0); return this; }

  gte(col, v) { this.filters.push(r => r[col] != null && compare(r[col], v) >= 0); return this; }

  lt(col, v) { this.filters.push(r => r[col] != null && compare(r[col], v) < 0); return this; }

  lte(col, v) { this.filters.push(r => r[col] != null && compare(r[col], v) <= 0); return this; }

  in(col, values) { (values ?? []).forEach(v => this.checkUuid(col, v)); const set = new Set((values ?? []).map(String)); this.filters.push(r => set.has(String(r[col]))); return this; }

  is(col, v) { this.filters.push(r => (v === null ? r[col] == null : r[col] === v)); return this; }

  order(col, opts = {}) { this.orders.push({ col, asc: opts.ascending !== false }); return this; }

  limit(n) { this.limitN = n; return this; }

  single() { this.singleMode = 'single'; return this; }

  maybeSingle() { this.singleMode = 'maybe'; return this; }

  then(onFulfilled, onRejected) {
    return this.execute().then(onFulfilled, onRejected);
  }

  async execute() {
    // Registro de lecturas para las pruebas (por ejemplo, comprobar que un refresco periódico se detuvo).
    if (this.op === 'select') {
      try { (window.__fieldlabDemoReads ||= []).push(this.table); } catch { /* sin window */ }
    }
    const scenario = getScenario();
    const delay = SCENARIO_DELAY_MS[scenario] ?? 120;
    await new Promise(res => setTimeout(res, delay));
    const isWrite = this.op !== 'select';
    if (scenario === SCENARIOS.ERROR_LECTURA && !isWrite) {
      return { data: null, error: demoError('Error de lectura simulado (demo)'), status: 500 };
    }
    if (!isWrite && failingReadTables().includes(this.table)) {
      return { data: null, error: demoError(`Error de lectura simulado en ${this.table} (demo)`), status: 500 };
    }
    if (scenario === SCENARIOS.ERROR_GUARDADO && isWrite) {
      return { data: null, error: demoError('Error de guardado simulado (demo)'), status: 500 };
    }
    if (this.invalid) return { data: null, error: this.invalid, status: 400 };
    try {
      return this.run();
    } catch (err) {
      return { data: null, error: demoError(err.message), status: 400 };
    }
  }

  run() {
    const tables = loadDb().tables;
    if (!tables[this.table]) tables[this.table] = [];
    const rows = tables[this.table];
    let result;

    if (this.op === 'insert' || this.op === 'upsert') {
      const incoming = (Array.isArray(this.payload) ? this.payload : [this.payload]).map(r => withDefaults(this.table, r));
      const conflictCols = this.onConflict ? this.onConflict.split(',').map(s => s.trim()) : UNIQUE_KEYS[this.table];
      result = [];
      for (const row of incoming) {
        const existingIdx = conflictCols
          ? rows.findIndex(r => conflictCols.every(c => String(r[c]) === String(row[c])))
          : -1;
        if (existingIdx >= 0 && this.op === 'insert') {
          return { data: null, error: demoError('duplicate key value violates unique constraint', '23505'), status: 409 };
        }
        if (existingIdx >= 0) {
          const { id: _ignored, created_at: _c, ...rest } = row;
          rows[existingIdx] = withDefaults(this.table, { ...rows[existingIdx], ...rest });
          result.push(rows[existingIdx]);
        } else {
          rows.push(row);
          result.push(row);
        }
      }
      persist();
      if (!this.returning) return { data: null, error: null, status: 201 };
    } else if (this.op === 'update') {
      result = rows.filter(r => this.filters.every(f => f(r)));
      result.forEach(r => Object.assign(r, this.payload));
      persist();
      if (!this.returning) return { data: null, error: null, status: 204 };
    } else if (this.op === 'delete') {
      result = rows.filter(r => this.filters.every(f => f(r)));
      tables[this.table] = rows.filter(r => !result.includes(r));
      persist();
      if (!this.returning) return { data: null, error: null, status: 204 };
    } else {
      result = rows.filter(r => this.filters.every(f => f(r)));
    }

    result = [...result];
    if (this.orders.length) {
      result.sort((a, b) => {
        for (const { col, asc } of this.orders) {
          const c = compare(a[col] ?? '', b[col] ?? '');
          if (c !== 0) return asc ? c : -c;
        }
        return 0;
      });
    }
    if (this.limitN != null) result = result.slice(0, this.limitN);
    const data = result.map(r => project(this.table, r, this.columns));

    if (this.singleMode) {
      if (data.length === 1) return { data: data[0], error: null, status: 200 };
      if (data.length === 0 && this.singleMode === 'maybe') return { data: null, error: null, status: 200 };
      return {
        data: null,
        error: demoError(`JSON object requested, multiple (or no) rows returned (${data.length})`, 'PGRST116'),
        status: 406,
      };
    }
    return { data, error: null, status: 200 };
  }
}

// ── Auth ficticia: siempre el mismo entrenador demo, sin contraseña real ─────
const listeners = new Set();

function demoSession() {
  if (sessionStorage.getItem(SIGNED_OUT_KEY) === '1') return null;
  return {
    access_token: 'demo-token-sin-valor',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    refresh_token: 'demo',
    user: {
      id: DEMO_COACH.id, email: DEMO_COACH.email, aud: 'authenticated', role: 'authenticated',
      app_metadata: { provider: 'demo' }, user_metadata: {}, created_at: '2026-01-01T00:00:00Z',
    },
  };
}

function emit(event) {
  const session = demoSession();
  listeners.forEach(cb => setTimeout(() => cb(event, session), 0));
}

const auth = {
  async getSession() { loadDb(); return { data: { session: demoSession() }, error: null }; },
  async getUser() { return { data: { user: demoSession()?.user ?? null }, error: null }; },
  onAuthStateChange(cb) {
    listeners.add(cb);
    setTimeout(() => cb('INITIAL_SESSION', demoSession()), 0);
    return { data: { subscription: { unsubscribe: () => listeners.delete(cb) } } };
  },
  async signInWithPassword() {
    // Cualquier dato entra como el entrenador demo; no se valida ni se guarda.
    sessionStorage.removeItem(SIGNED_OUT_KEY);
    emit('SIGNED_IN');
    return { data: { session: demoSession(), user: demoSession().user }, error: null };
  },
  async signUp() {
    return { data: null, error: { message: 'En la demo no se crean cuentas. Usá "Ingresar" con cualquier dato.' } };
  },
  async signOut() {
    sessionStorage.setItem(SIGNED_OUT_KEY, '1');
    emit('SIGNED_OUT');
    return { error: null };
  },
};

export const supabase = {
  from: table => new DemoQuery(table),
  auth,
  rpc: async () => ({ data: null, error: demoError('RPC no disponible en la demo') }),
  channel: () => ({ on() { return this; }, subscribe() { return this; }, unsubscribe() {} }),
  removeChannel: () => {},
  __demo: true,
};
