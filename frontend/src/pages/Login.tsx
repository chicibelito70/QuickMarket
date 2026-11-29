import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { getErrorMessage } from '../lib/errors';
import { findEmailByUsername } from '../services/auth';
import { LogIn, ShoppingBag, AlertCircle, Loader2, Mail, Lock, User, X, CheckCircle } from 'lucide-react';
import { LogIn, ShoppingBag, AlertCircle, Loader2, Mail, Lock, User, ArrowRight, X, CheckCircle, Eye, EyeOff } from 'lucide-react';

const Login = () => {
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Forgot password states
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [resetSuccess, setResetSuccess] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      let emailToUse = identifier;

      // If it doesn't look like an email, it's likely a username
      if (!identifier.includes('@')) {
        const email = await findEmailByUsername(identifier).catch(() => null);
        if (!email) {
          throw new Error('Usuario no encontrado. Verifica tu nombre de usuario o usa tu correo.');
        }
        emailToUse = email;
      }

      const { error: authError } = await supabase.auth.signInWithPassword({
        email: emailToUse,
        password,
      });

      if (authError) {
        if (authError.message === 'Invalid login credentials') {
          throw new Error('Credenciales inválidas. Por favor intenta de nuevo.');
        }
        throw authError;
      }

      navigate('/');
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo iniciar sesión.'));
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetLoading(true);
    setError(null);

    const { error: resetError } = await supabase.auth.resetPasswordForEmail(resetEmail, {
      redirectTo: `${window.location.origin}/reset-password`,
    });

    if (resetError) {
      setError(resetError.message);
      setResetLoading(false);
    } else {
      setResetSuccess(true);
      setResetLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4 transition-colors duration-300 font-sans">
      <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 p-8 flex flex-col gap-8 transition-colors duration-300 relative overflow-hidden">
        
        {/* Background Accent */}
        <div className="absolute top-0 right-0 w-32 h-32 bg-primary-600/5 blur-3xl -mr-16 -mt-16 rounded-full" />

        <div className="flex flex-col items-center gap-3 relative">
          <div className="p-4 bg-primary-600 text-white rounded-2xl shadow-xl shadow-primary-500/20">
            <ShoppingBag size={40} />
          </div>
          <div className="text-center">
            <h1 className="text-3xl font-black text-slate-800 dark:text-white tracking-tighter">QUICKMARKET</h1>
            <p className="text-slate-400 dark:text-slate-500 font-bold text-[10px] uppercase tracking-[0.2em] mt-1">Gestión de Minimarket</p>
          </div>
        </div>

        <form onSubmit={handleLogin} className="flex flex-col gap-5">
          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest ml-1">Usuario o Correo</label>
            <div className="relative">
              <User className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <input 
                type="text" 
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="w-full pl-12 pr-4 py-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary-500 outline-none transition-all font-bold placeholder:text-slate-300"
                placeholder="usuario123 o correo@mail.com"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center px-1">
              <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">Contraseña</label>
              <button 
                type="button"
                onClick={() => setShowForgotModal(true)}
                className="text-[10px] font-black text-primary-600 dark:text-primary-400 uppercase tracking-widest hover:underline"
              >
                ¿Olvidaste tu clave?
              </button>
            </div>
            <div className="relative">
              <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <input 
                type={showPassword ? "text" : "password"} 
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-12 pr-12 py-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary-500 outline-none transition-all font-bold"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {error && (
            <div className="p-4 bg-red-50 dark:bg-red-950/20 text-red-600 dark:text-red-400 rounded-2xl text-xs flex items-center gap-3 border border-red-100 dark:border-red-900/30 font-bold">
              <AlertCircle size={20} className="shrink-0" />
              {error}
            </div>
          )}

          <button 
            type="submit" 
            disabled={loading}
            className="w-full bg-primary-600 text-white font-black py-4 rounded-2xl hover:bg-primary-700 transition-all flex items-center justify-center gap-2 shadow-xl shadow-primary-500/20 disabled:opacity-70 disabled:cursor-not-allowed mt-2 uppercase text-xs tracking-widest"
          >
            {loading ? <Loader2 className="animate-spin" size={20} /> : <LogIn size={20} />}
            {loading ? 'Iniciando Sesión...' : 'Ingresar al Sistema'}
          </button>
        </form>

        <div className="text-center pt-2">
          <p className="text-[10px] text-slate-300 dark:text-slate-600 font-bold uppercase tracking-widest">© 2026 QuickMarket Solution</p>
        </div>
      </div>

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-in fade-in duration-300">
          <div className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-3xl p-8 flex flex-col gap-6 shadow-2xl relative animate-in zoom-in-95 duration-300 border border-slate-200 dark:border-slate-800">
            <button 
              onClick={() => { setShowForgotModal(false); setResetSuccess(false); }} 
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600"
            >
              <X size={20} />
            </button>

            {!resetSuccess ? (
              <>
                <div className="text-center space-y-2">
                  <h2 className="text-xl font-black text-slate-800 dark:text-white uppercase tracking-tighter">Recuperar Clave</h2>
                  <p className="text-slate-500 text-xs font-medium">Te enviaremos un link para restablecer tu contraseña.</p>
                </div>

                <form onSubmit={handleForgotPassword} className="flex flex-col gap-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Correo Electrónico</label>
                    <div className="relative">
                      <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                      <input 
                        type="email" 
                        required
                        value={resetEmail}
                        onChange={(e) => setResetEmail(e.target.value)}
                        className="w-full pl-12 pr-4 py-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-primary-500 font-bold"
                        placeholder="tu@correo.com"
                      />
                    </div>
                  </div>
                  <button 
                    type="submit" 
                    disabled={resetLoading}
                    className="w-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-black py-4 rounded-2xl hover:opacity-90 transition-all flex items-center justify-center gap-2 uppercase text-[10px] tracking-widest disabled:opacity-50"
                  >
                    {resetLoading ? <Loader2 className="animate-spin" size={18} /> : 'Enviar Enlace'}
                  </button>
                </form>
              </>
            ) : (
              <div className="text-center py-4 space-y-4 animate-in fade-in zoom-in duration-300">
                <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
                  <CheckCircle size={32} />
                </div>
                <div className="space-y-1">
                  <h3 className="font-black text-slate-800 dark:text-white uppercase tracking-tighter">Correo Enviado</h3>
                  <p className="text-xs text-slate-500 font-medium leading-relaxed">Revisa tu bandeja de entrada para continuar con el proceso.</p>
                </div>
                <button 
                  onClick={() => setShowForgotModal(false)}
                  className="w-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-black py-3 rounded-xl uppercase text-[10px] tracking-widest mt-2"
                >
                  Entendido
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Login;
