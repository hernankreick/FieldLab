// Escenarios de la demo para validar estados de carga, error y guardado.
// Se eligen desde el banner o con ?escenario=<valor> en la URL y duran la sesión
// del navegador.

export const SCENARIOS = Object.freeze({
  NORMAL: 'normal',
  LENTO: 'lento',
  ERROR_LECTURA: 'error-lectura',
  ERROR_GUARDADO: 'error-guardado',
});

export const SCENARIO_LABELS = {
  [SCENARIOS.NORMAL]: 'Normal',
  [SCENARIOS.LENTO]: 'Red lenta (2,5 s)',
  [SCENARIOS.ERROR_LECTURA]: 'Error al leer',
  [SCENARIOS.ERROR_GUARDADO]: 'Error al guardar',
};

const KEY = 'fieldlab_demo_scenario';

export function getScenario() {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get('escenario');
    if (fromUrl && Object.values(SCENARIOS).includes(fromUrl)) {
      sessionStorage.setItem(KEY, fromUrl);
      return fromUrl;
    }
    const saved = sessionStorage.getItem(KEY);
    return Object.values(SCENARIOS).includes(saved) ? saved : SCENARIOS.NORMAL;
  } catch {
    return SCENARIOS.NORMAL;
  }
}

export function setScenario(value) {
  sessionStorage.setItem(KEY, value);
}
