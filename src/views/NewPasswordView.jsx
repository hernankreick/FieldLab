import { useState } from 'react';
import { useAuth } from '../context/AuthContext';

// Se muestra al entrar desde el enlace de recuperación.
export default function NewPasswordView() {
  const { updatePassword } = useAuth();
  const [pass,    setPass]    = useState('');
  const [error,   setError]   = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await updatePassword(pass);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <form onSubmit={handleSubmit} className="w-full max-w-sm bg-slate-800 rounded-xl border border-white/10 p-8 space-y-4">
        <h1 className="text-lg font-bold text-slate-100">Elegí tu nueva clave</h1>
        <input
          type="password" aria-label="Nueva clave" placeholder="Mínimo 8 caracteres"
          minLength={8} required value={pass} onChange={e => setPass(e.target.value)}
          className="w-full bg-slate-900 border border-white/10 rounded-lg px-3 py-2.5 text-sm text-slate-100"
        />
        {error && <p className="text-xs text-red-400">{error}</p>}
        <button type="submit" disabled={loading}
          className="w-full bg-blue-600 text-white font-bold py-2.5 rounded-lg text-sm disabled:opacity-40">
          {loading ? 'Guardando…' : 'Guardar clave'}
        </button>
      </form>
    </div>
  );
}
