// Plugin de Vite que solo se activa con `--mode demo`.
//
// 1. Redirige src/lib/supabase.js -> demo/demoSupabase.js (cliente en memoria).
// 2. Reemplaza @supabase/supabase-js por un módulo que falla al importarse:
//    si algún archivo nuevo lo importara directamente, el build demo no tendría
//    un cliente real que pueda conectarse.
// 3. Cambia el punto de entrada a demo/main.demo.jsx (banner + protección de red).
// 4. Agrega en el HTML de build una Content-Security-Policy con connect-src
//    restringido, noindex y un título que identifica la demo.
//
// El build de producción (`vite build`) no usa este plugin.
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const REAL_CLIENT = path.join(ROOT, 'src/lib/supabase.js');
const DEMO_CLIENT = path.join(ROOT, 'demo/demoSupabase.js');
const BLOCKED_SDK_ID = '\0fieldlab-demo-blocked-supabase-sdk';

// Hosts externos que la app usa hoy y que no son Supabase: tipografías
// (index.css) y modelos/wasm de MediaPipe (VBT, goniómetro, sprint por video).
const CONNECT_SRC = [
  "'self'", 'blob:', 'data:',
  'https://fonts.googleapis.com', 'https://fonts.gstatic.com',
  'https://cdn.jsdelivr.net', 'https://storage.googleapis.com',
].join(' ');

export default function fieldlabDemoPlugin() {
  return {
    name: 'fieldlab-demo',
    enforce: 'pre',

    config() {
      return {
        // Ignora cualquier variable de Supabase presente en el entorno.
        define: {
          'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(''),
          'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(''),
          __FIELDLAB_DEMO__: 'true',
        },
        build: { outDir: 'dist-demo', emptyOutDir: true },
      };
    },

    async resolveId(source, importer, options) {
      if (source === '@supabase/supabase-js' || source.startsWith('@supabase/')) {
        return BLOCKED_SDK_ID;
      }
      if (!importer || !/supabase/.test(source)) return null;
      const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
      if (resolved && path.normalize(resolved.id) === REAL_CLIENT) return DEMO_CLIENT;
      return null;
    },

    load(id) {
      if (id === BLOCKED_SDK_ID) {
        return "throw new Error('FieldLab demo: @supabase/supabase-js no está disponible en el build demo');";
      }
      return null;
    },

    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        let out = html
          .replace('/src/main.jsx', '/demo/main.demo.jsx')
          .replace('<title>FieldLab</title>', '<title>FieldLab DEMO (datos ficticios)</title>');
        const metas = ['<meta name="robots" content="noindex, nofollow">'];
        // En `vite` (dev) el HMR usa websockets locales: la CSP solo va en el build.
        if (!ctx.server) {
          metas.push(`<meta http-equiv="Content-Security-Policy" content="connect-src ${CONNECT_SRC}">`);
        }
        return out.replace('<head>', `<head>\n    ${metas.join('\n    ')}`);
      },
    },
  };
}
