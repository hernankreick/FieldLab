// Protección de red en tiempo de ejecución, solo para el build demo.
//
// Es la tercera capa (las otras: el build demo no incluye @supabase/supabase-js
// y la página trae una Content-Security-Policy con connect-src restringido).
// Bloquea cualquier petición a hosts o rutas de Supabase, aunque algún error de
// configuración llegara a reintroducir un cliente real.

const BLOCKED_HOST = /(^|\.)supabase\.(co|in|net|com)$/i;
const BLOCKED_PATH = /\/(rest|auth|realtime|storage|functions)\/v1(\/|$)/i;

export const blockedRequests = [];

export function isBlockedUrl(input) {
  let url;
  try {
    url = new URL(typeof input === 'string' ? input : input?.url ?? String(input), window.location.href);
  } catch {
    return false;
  }
  return BLOCKED_HOST.test(url.hostname) || BLOCKED_PATH.test(url.pathname);
}

function record(kind, target) {
  const entry = { kind, target: String(target), at: new Date().toISOString() };
  blockedRequests.push(entry);
  window.__FIELDLAB_DEMO_BLOCKED__ = blockedRequests;
  // eslint-disable-next-line no-console
  console.error('[FieldLab demo] Petición bloqueada:', entry.kind, entry.target);
}

export function installNetworkGuard() {
  if (window.__FIELDLAB_DEMO_GUARD__) return;
  window.__FIELDLAB_DEMO_GUARD__ = true;
  window.__FIELDLAB_DEMO_BLOCKED__ = blockedRequests;

  const originalFetch = window.fetch.bind(window);
  window.fetch = (input, init) => {
    if (isBlockedUrl(input)) {
      record('fetch', typeof input === 'string' ? input : input?.url);
      return Promise.reject(new TypeError('Bloqueado por el modo demo: sin conexión a Supabase'));
    }
    return originalFetch(input, init);
  };

  const originalOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function guardedOpen(method, url, ...rest) {
    if (isBlockedUrl(url)) {
      record('xhr', url);
      throw new TypeError('Bloqueado por el modo demo: sin conexión a Supabase');
    }
    return originalOpen.call(this, method, url, ...rest);
  };

  if (window.WebSocket) {
    const OriginalWebSocket = window.WebSocket;
    window.WebSocket = function GuardedWebSocket(url, protocols) {
      if (isBlockedUrl(String(url).replace(/^ws/, 'http'))) {
        record('websocket', url);
        throw new TypeError('Bloqueado por el modo demo: sin conexión a Supabase');
      }
      return new OriginalWebSocket(url, protocols);
    };
    window.WebSocket.prototype = OriginalWebSocket.prototype;
  }

  if (window.EventSource) {
    const OriginalEventSource = window.EventSource;
    window.EventSource = function GuardedEventSource(url, config) {
      if (isBlockedUrl(url)) {
        record('eventsource', url);
        throw new TypeError('Bloqueado por el modo demo: sin conexión a Supabase');
      }
      return new OriginalEventSource(url, config);
    };
  }

  if (navigator.sendBeacon) {
    const originalBeacon = navigator.sendBeacon.bind(navigator);
    navigator.sendBeacon = (url, data) => {
      if (isBlockedUrl(url)) { record('beacon', url); return false; }
      return originalBeacon(url, data);
    };
  }
}
