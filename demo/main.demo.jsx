// Punto de entrada del build demo (vite build --mode demo).
// Producción sigue usando src/main.jsx sin cambios.
import './installGuard';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from '../src/App';
import DemoBanner from './DemoBanner';
import '../src/index.css';

class DemoErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: 24, color: '#fca5a5', fontFamily: 'monospace', background: '#0f172a', minHeight: '60vh' }}>
          <strong>Error de renderizado (demo)</strong>
          <pre style={{ whiteSpace: 'pre-wrap', fontSize: 12 }}>{String(this.state.error)}</pre>
        </div>
      );
    }
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <DemoBanner />
    <DemoErrorBoundary>
      <App />
    </DemoErrorBoundary>
  </React.StrictMode>,
);
