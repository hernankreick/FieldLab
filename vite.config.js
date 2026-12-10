import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fieldlabDemoPlugin from './scripts/vite-plugin-demo.js';

// `vite build` (producción) usa exactamente la misma configuración de siempre.
// `vite build --mode demo` agrega el plugin demo: datos ficticios en memoria,
// sin cliente de Supabase y con protección de red (ver docs/DEMO.md).
export default defineConfig(({ mode }) => ({
  plugins: mode === 'demo' ? [fieldlabDemoPlugin(), react()] : [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          vendor:   ['react', 'react-dom'],
          recharts: ['recharts'],
          pdf:      ['jspdf', 'jspdf-autotable'],
        },
      },
    },
  },
}));
