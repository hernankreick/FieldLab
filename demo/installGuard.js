// Se importa primero en main.demo.jsx: la protección de red queda activa antes
// de que cargue cualquier módulo de la app.
import { installNetworkGuard } from './networkGuard';

installNetworkGuard();
window.__FIELDLAB_DEMO_BUILD__ = true;
