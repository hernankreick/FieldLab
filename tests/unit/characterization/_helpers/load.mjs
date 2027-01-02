// Registra el hook de extensiones y expone un import dinámico relativo a la raíz del repo.
import { register } from 'node:module';

register('./extensionless-hook.mjs', import.meta.url);

const ROOT = new URL('../../../../', import.meta.url);

export function loadSrc(relPath) {
  return import(new URL(relPath, ROOT).href);
}
