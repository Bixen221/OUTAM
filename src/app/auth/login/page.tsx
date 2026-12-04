'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import AuthLayout, { IconInput } from '@/components/AuthLayout';
import Icon from '@/components/Icon';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [resetMode, setResetMode] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (authError) { setError('Email ou mot de passe incorrect.'); setLoading(false); return; }
    router.push('/dashboard');
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail.trim()) { setError('Entrez votre email.'); return; }
    setResetLoading(true);
    setError('');
    const { error } = await supabase.auth.resetPasswordForEmail(resetEmail.trim(), { redirectTo: window.location.origin + '/auth/reset' });
    if (error) { setError(error.message); setResetLoading(false); return; }
    setResetSent(true);
    setResetLoading(false);
  };

  if (resetMode) {
    return (
      <AuthLayout title="Mot de passe oublié ?" subtitle="Recevez un lien pour en choisir un nouveau.">
        {resetSent ? (
          <div className="text-center py-2">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-4"><Icon name="mail" size={26} /></div>
            <h2 className="font-display text-xl font-bold text-ink-900 mb-2">Email envoyé !</h2>
            <p className="text-ink-500 text-sm mb-6">Un lien de réinitialisation a été envoyé à <strong className="text-ink-900">{resetEmail}</strong>. Vérifiez votre boîte mail et les spams.</p>
            <button onClick={() => { setResetMode(false); setResetSent(false); }} className="btn-primary w-full !py-3.5">Retour à la connexion</button>
          </div>
        ) : (
          <form onSubmit={handleReset} className="space-y-4">
            <div><label className="field-label">Email</label><IconInput icon="mail" type="email" autoComplete="email" value={resetEmail} onChange={e => setResetEmail(e.target.value)} placeholder="votre@email.com" required /></div>
            {error && <p className="text-red-600 text-sm bg-red-50 border border-red-100 p-3 rounded-xl">{error}</p>}
            <button type="submit" disabled={resetLoading} className="btn-primary w-full !py-3.5">{resetLoading ? 'Envoi…' : 'Envoyer le lien'}</button>
            <button type="button" onClick={() => { setResetMode(false); setError(''); }} className="w-full text-sm font-medium text-ink-500 hover:text-ink-900 flex items-center justify-center gap-1.5"><Icon name="arrowLeft" size={15} /> Retour à la connexion</button>
          </form>
        )}
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Bon retour !"
      subtitle="Connectez-vous pour gérer votre restaurant."
      footer={<>Pas encore de compte ? <Link href="/auth/signup" className="font-semibold text-ink-900 underline underline-offset-4 decoration-gold-400 decoration-2">Créer mon restaurant</Link></>}
    >
      <form onSubmit={handleLogin} className="space-y-4">
        <div><label className="field-label">Email</label><IconInput icon="mail" type="email" autoComplete="email" inputMode="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="votre@email.com" required /></div>
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="field-label !mb-0">Mot de passe</label>
            <button type="button" onClick={() => { setResetMode(true); setResetEmail(email); setError(''); }} className="text-[13px] font-medium text-gold-600 hover:text-gold-700">Mot de passe oublié ?</button>
          </div>
          <IconInput icon="lock" type={showPwd ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Votre mot de passe" required
            right={<button type="button" onClick={() => setShowPwd(!showPwd)} className="btn-icon" aria-label={showPwd ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}><Icon name={showPwd ? 'eyeOff' : 'eye'} size={18} /></button>} />
        </div>
        {error && <p className="text-red-600 text-sm bg-red-50 border border-red-100 p-3 rounded-xl">{error}</p>}
        <button type="submit" disabled={loading} className="btn-primary w-full !py-3.5">{loading ? 'Connexion…' : <>Se connecter <Icon name="arrowRight" size={16} /></>}</button>
      </form>
    </AuthLayout>
  );
}
