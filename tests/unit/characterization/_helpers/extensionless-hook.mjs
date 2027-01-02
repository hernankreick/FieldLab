// Hook de resolución SOLO para tests: el código de producción (pensado para Vite)
// usa imports relativos sin extensión (p. ej. `import ... from './thresholds'` en
// src/utils/speed.js). Node ESM exige la extensión; este hook reintenta con ".js".
// No modifica ningún archivo de producción ni agrega dependencias.
export async function resolve(specifier, context, nextResolve) {
  try {
    return await nextResolve(specifier, context);
  } catch (err) {
    const isRelative = specifier.startsWith('./') || specifier.startsWith('../');
    const hasExt = /\.[cm]?[jt]sx?$/.test(specifier);
    if (err?.code === 'ERR_MODULE_NOT_FOUND' && isRelative && !hasExt) {
      return nextResolve(`${specifier}.js`, context);
    }
    throw err;
  }
}
