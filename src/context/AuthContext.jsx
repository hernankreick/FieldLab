import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

const AuthContext = createContext(null);

// Se lee al cargar: supabase-js borra el hash del enlace de recuperación.
const FROM_RECOVERY_LINK = window.location.hash.includes('type=recovery');

export function AuthProvider({ children }) {
  const [user,    setUser]    = useState(null);
  const [loading, setLoading] = useState(true);
  const [recovering, setRecovering] = useState(FROM_RECOVERY_LINK);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setUser(session?.user ?? null);
        if (_event === 'PASSWORD_RECOVERY') setRecovering(true);
        if (_event === 'SIGNED_OUT') window.location.replace('/login');
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  async function signIn(email, password) {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }

  async function signUp(email, password) {
    const { error } = await supabase.auth.signUp({ email, password });
    if (error) throw error;
  }

  async function requestPasswordReset(email) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
    if (error) throw error;
  }

  async function updatePassword(password) {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    setRecovering(false);
  }

  async function signOut() {
    await supabase.auth.signOut();
  }

  // Backward-compat aliases — Dashboard, PlayerProfile and other views use
  // coach/logout/login; keep them so existing code compiles without changes.
  const coach  = user ? { id: user.id, email: user.email, name: user.email } : null;
  const logout = signOut;
  const login  = signIn;

  return (
    <AuthContext.Provider value={{ user, loading, recovering, requestPasswordReset, updatePassword, signIn, signUp, signOut, coach, logout, login }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
