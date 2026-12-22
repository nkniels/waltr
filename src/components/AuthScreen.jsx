import React, { useState } from 'react';
import { AlertCircle, ArrowRight, Lock, Mail } from 'lucide-react';
import WaltrMascot from './WaltrMascot';

export default function AuthScreen({ onSignIn, onSignUp, lang = 'fr' }) {
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [infoMessage, setInfoMessage] = useState(null);

  const isEn = lang === 'en';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    setInfoMessage(null);

    try {
      if (mode === 'signin') {
        await onSignIn(email, password);
      } else {
        const res = await onSignUp(email, password);
        if (!res?.session) {
          setInfoMessage(
            isEn
              ? 'Account created. Check your email to confirm before signing in.'
              : 'Compte créé. Vérifiez votre email pour confirmer votre inscription.'
          );
          setMode('signin');
        }
      }
    } catch (err) {
      setError(
        err.message ||
          (isEn ? 'Authentication failed.' : 'Identifiants incorrects ou erreur de connexion.')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#fafafa] flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm bg-white rounded-2xl border border-neutral-200/90 shadow-xs p-6 sm:p-7 space-y-6">
        <div className="flex flex-col items-center text-center space-y-2.5">
          <div className="w-12 h-12 rounded-full bg-neutral-50 border border-neutral-200 flex items-center justify-center overflow-hidden">
            <WaltrMascot variant="logo" size={38} />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-neutral-950 flex items-center justify-center gap-1">
              <span>walter</span>
              <span className="text-orange-500 text-xs">●</span>
            </h1>
            <p className="text-xs text-neutral-500 mt-1">
              {isEn
                ? 'Manage your WhatsApp catalog and orders'
                : 'Gérez votre catalogue et vos commandes WhatsApp'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 p-1 rounded-xl bg-neutral-100 text-xs font-medium">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setError(null);
            }}
            className={`py-2 rounded-lg transition-all cursor-pointer ${
              mode === 'signin'
                ? 'bg-white text-neutral-950 shadow-2xs font-semibold'
                : 'text-neutral-500 hover:text-neutral-900'
            }`}
          >
            {isEn ? 'Sign in' : 'Connexion'}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError(null);
            }}
            className={`py-2 rounded-lg transition-all cursor-pointer ${
              mode === 'signup'
                ? 'bg-white text-neutral-950 shadow-2xs font-semibold'
                : 'text-neutral-500 hover:text-neutral-900'
            }`}
          >
            {isEn ? 'Create account' : 'Créer un compte'}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-900 mb-1.5">
              Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="vendeur@boutique.com"
                className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-neutral-200 bg-white focus:border-neutral-950 outline-hidden transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-900 mb-1.5">
              {isEn ? 'Password' : 'Mot de passe'}
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="password"
                required
                minLength={6}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-neutral-200 bg-white focus:border-neutral-950 outline-hidden transition-colors"
              />
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {infoMessage && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
              {infoMessage}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-2.5 px-4 bg-neutral-950 hover:bg-neutral-800 text-white rounded-xl text-sm font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <span>
              {isSubmitting
                ? isEn
                  ? 'Please wait...'
                  : 'Chargement...'
                : mode === 'signin'
                  ? isEn
                    ? 'Sign in'
                    : 'Se connecter'
                  : isEn
                    ? 'Create seller account'
                    : 'Créer mon compte vendeur'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
