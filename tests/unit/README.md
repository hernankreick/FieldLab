# Tests unitarios de FieldLab (`tests/unit/`)

Tests con el runner nativo de Node (`node:test` + `node:assert/strict`). **Sin dependencias nuevas.** Requiere Node 22.

## Cómo ejecutar

Desde la raíz del repo:

```bash
node --test "tests/unit/**/*.test.mjs"
# salida detallada:
node --test --test-reporter=spec "tests/unit/**/*.test.mjs"
```

El comando termina con código 0 mientras todos los tests de caracterización pasen. Los tests científicos pendientes aparecen como `todo` (con su fallo visible) y no rompen la suite.

## Dos categorías

### 1. `characterization/` — comportamiento actual correcto o neutral
Fijan lo que la app hace HOY y que se considera científicamente correcto (o neutral): h = g·t²/8, RSI, potencia de Sayers, IUE, LSI como índice de simetría (100 = perfecto), aritmética EWMA del ACWR sobre una serie diaria completa, fórmula del COD deficit, velocidad y parciales, VBT.

- Cada nombre de test declara la fórmula y la referencia bibliográfica.
- **Nunca** se fija un valor que se sabe incorrecto.
- Si uno falla después de un cambio, se rompió un cálculo correcto: se corrige el producto, no el test.

### 2. `scientific/` — valor científicamente correcto, defecto conocido
Cada test afirma el valor **correcto** (con su referencia) para un defecto conocido (DEF-xx) y lleva la opción `{ todo: 'DEF-xx: …' }`. Hoy fallan a propósito: el runner informa el fallo como `todo` sin romper la suite.

- **Nunca** se debilita el valor esperado para que pase.
- Si un test `todo` empieza a pasar sin que nadie haya corregido el defecto a propósito, hay que investigar por qué.

## Regla de conversión
Un test científico `todo` se convierte en un test normal (se le quita la opción `todo`) **sólo cuando el dueño aprueba la corrección** del defecto correspondiente y esa corrección se integra en el mismo PR. Desde ese momento pasa a proteger contra regresiones como cualquier otro test.

## Notas técnicas
- `characterization/_helpers/` registra un hook de resolución sólo para tests: el código de producción usa imports sin extensión (estilo Vite, p. ej. `./thresholds` en `src/utils/speed.js`), que Node ESM no resuelve. No modifica la producción.
- Sólo se importan módulos puros que cargan en Node (`src/utils/*.js` sin jsPDF y `src/hooks/useManualTimer.js`, cuyas funciones exportadas no necesitan DOM).
- Algunos tests científicos replican **literalmente** la composición que hace una vista (p. ej. `Dashboard.jsx:168-169`, `EvaluacionesView.jsx:99-101`) porque la lógica está inline en el JSX. Cuando se extraiga a un util, el test debe apuntar al util.
- Las fórmulas de Yo-Yo IR1 por distancia (Bangsbo 2008) y Cooper (1968) están inline en `EvaluacionesView.jsx` y no se pueden testear sin extraerlas.
