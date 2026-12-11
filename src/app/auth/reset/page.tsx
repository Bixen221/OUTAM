'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import AuthLayout, { IconInput } from '@/components/AuthLayout';
import Icon from '@/components/Icon';

export default function ResetPassword() {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [isHotel, setIsHotel] = useState(false);
  useEffect(() => { if (new URLSearchParams(window.location.search).get('espace') === 'hotel') setIsHotel(true); }, []);
  const home = isHotel ? '/hotel' : '/dashboard';
  const space = isHotel ? { home: '/hotels', homeLabel: 'Accueil hôtels', space: 'Hôtels' } : { home: '/', homeLabel: 'Accueil restaurants', space: 'Restaurants' };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password !== confirmPassword) { setError('Les mots de passe ne correspondent pas.'); return; }
    if (password.length < 6) { setError('Le mot de passe doit contenir au moins 6 caractères.'); return; }
    setLoading(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    if (err) { setError(err.message); setLoading(false); return; }
    setSuccess(true);
    setLoading(false);
  };

  const mismatch = !!confirmPassword && confirmPassword !== password;
  const match = !!confirmPassword && confirmPassword === password;

  if (success) {
    return (
      <AuthLayout {...space} title="Mot de passe modifié" subtitle="Vous pouvez retourner à votre tableau de bord.">
        <div className="text-center py-2">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto mb-4"><Icon name="check" size={28} strokeWidth={2.5} /></div>
          <p className="text-ink-500 text-sm mb-6">Votre mot de passe a été réinitialisé avec succès.</p>
          <Link href={home} className="btn-primary w-full !py-3.5">Accéder à mon tableau de bord</Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout {...space} title="Nouveau mot de passe" subtitle="Choisissez un nouveau mot de passe pour votre compte.">
      <form onSubmit={handleReset} className="space-y-4">
        <div>
          <label className="field-label">Nouveau mot de passe *</label>
          <IconInput icon="lock" type={showPwd ? 'text' : 'password'} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Minimum 6 caractères" required minLength={6}
            right={<button type="button" onClick={() => setShowPwd(!showPwd)} className="btn-icon" aria-label={showPwd ? 'Masquer' : 'Afficher'}><Icon name={showPwd ? 'eyeOff' : 'eye'} size={18} /></button>} />
        </div>
        <div>
          <label className="field-label">Confirmer *</label>
          <IconInput icon="lock" type={showPwd ? 'text' : 'password'} autoComplete="new-password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="Retapez le mot de passe" required className={mismatch ? '!border-red-400' : match ? '!border-emerald-400' : ''} />
          {mismatch && <p className="text-red-700 text-xs mt-1.5">Les mots de passe ne correspondent pas</p>}
          {match && <p className="text-emerald-700 text-xs mt-1.5">Les mots de passe correspondent</p>}
        </div>
        {error && <p className="text-red-700 text-sm bg-red-50 border border-red-100 p-3 rounded-xl">{error}</p>}
        <button type="submit" disabled={loading || mismatch} className="btn-primary w-full !py-3.5">{loading ? 'Modification…' : 'Changer le mot de passe'}</button>
      </form>
    </AuthLayout>
  );
}
