'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import AuthLayout, { IconInput } from '@/components/AuthLayout';
import Icon from '@/components/Icon';

const COLORS = ['#3300FF', '#1E40AF', '#0284C7', '#0891B2', '#0F766E', '#16A34A', '#65A30D', '#CA8A04', '#D97706', '#EA580C', '#DC2626', '#E11D48', '#C026D3', '#7C3AED', '#4F46E5', '#1A1917', '#E0CD57', '#78716C', '#0D9488', '#6D28D9', '#BE185D', '#B45309', '#15803D', '#1D4ED8'];

export default function SignUp() {
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [restaurantName, setRestaurantName] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [themeColor, setThemeColor] = useState('#3300FF');
  const [locating, setLocating] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  const getLocation = () => {
    if (!navigator.geolocation) { setError('La géolocalisation n’est pas supportée sur cet appareil.'); return; }
    setLocating(true); setError('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const resp = await fetch('https://nominatim.openstreetmap.org/reverse?format=json&lat=' + pos.coords.latitude + '&lon=' + pos.coords.longitude + '&accept-language=fr');
          const data = await resp.json();
          setAddress((data.display_name || '').split(',').slice(0, 3).join(',').trim());
        } catch (e) { setAddress(pos.coords.latitude + ', ' + pos.coords.longitude); }
        setLocating(false);
      },
      () => { setError('Impossible d’obtenir votre position. Saisissez l’adresse à la main.'); setLocating(false); }
    );
  };

  const goStep2 = (e: React.FormEvent) => {
    e.preventDefault();
    if (!restaurantName.trim()) { setError('Indiquez le nom de votre restaurant.'); return; }
    setError(''); setStep(2);
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password !== confirmPassword) { setError('Les mots de passe ne correspondent pas.'); return; }
    if (password.length < 6) { setError('Le mot de passe doit contenir au moins 6 caractères.'); return; }
    setLoading(true);

    const { data: authData, error: authError } = await supabase.auth.signUp({ email: email.trim(), password });
    if (authError) { setError(authError.message); setLoading(false); return; }

    const slug = restaurantName.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const { error: restoError } = await supabase.from('restaurants').insert({
      owner_id: authData.user?.id, name: restaurantName.trim(), slug: slug + '-' + Date.now().toString(36).slice(-4),
      address: address.trim(), phone: phone.trim(), theme_color: themeColor,
    });
    if (restoError) { setError(restoError.message); setLoading(false); return; }
    router.push('/dashboard');
  };

  const mismatch = !!confirmPassword && confirmPassword !== password;
  const match = !!confirmPassword && confirmPassword === password;
  const strength = password.length === 0 ? 0 : password.length < 6 ? 1 : password.length < 10 ? 2 : 3;

  return (
    <AuthLayout
      title="Créez votre menu digital"
      subtitle="Gratuit, prêt en 2 minutes."
      footer={<>Déjà un compte ? <Link href="/auth/login?espace=restaurant" className="font-semibold text-ink-900 underline underline-offset-4 decoration-gold-400 decoration-2">Se connecter</Link></>}
    >
      {/* Étapes */}
      <div className="flex items-center gap-3 mb-6">
        {[{ n: 1, l: 'Restaurant' }, { n: 2, l: 'Compte' }].map((s, i) => (
          <div key={s.n} className="flex items-center gap-2 flex-1">
            <span className={'w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 transition-colors ' + (step > s.n ? 'bg-emerald-500 text-white' : step === s.n ? 'bg-ink-900 text-white' : 'bg-ink-100 text-ink-400')}>
              {step > s.n ? <Icon name="check" size={14} strokeWidth={3} /> : s.n}
            </span>
            <span className={'text-sm font-medium ' + (step >= s.n ? 'text-ink-900' : 'text-ink-400')}>{s.l}</span>
            {i === 0 && <span className={'flex-1 h-0.5 rounded-full ' + (step > 1 ? 'bg-emerald-500' : 'bg-ink-100')} />}
          </div>
        ))}
      </div>

      {step === 1 ? (
        <form onSubmit={goStep2} className="space-y-4 animate-fade-up">
          <div><label className="field-label">Nom du restaurant *</label><IconInput icon="store" type="text" value={restaurantName} onChange={e => setRestaurantName(e.target.value)} placeholder="ex : Chez Fatou" autoFocus required /></div>
          <div><label className="field-label">Téléphone</label><IconInput icon="phone" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+221 77 000 00 00" /></div>
          <div>
            <label className="field-label">Adresse du restaurant</label>
            <IconInput icon="mapPin" type="text" value={address} onChange={e => setAddress(e.target.value)} placeholder="ex : Rue 10, Médina, Dakar"
              right={<button type="button" onClick={getLocation} disabled={locating} className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-ink-100 text-ink-700 hover:bg-ink-200 disabled:opacity-50" aria-label="Me localiser"><Icon name="locate" size={14} /> <span className="hidden sm:inline">{locating ? '…' : 'Localiser'}</span></button>} />
          </div>
          <div>
            <label className="field-label">Couleur de votre menu</label>
            <div className="grid grid-cols-8 gap-2">
              {COLORS.map(c => (
                <button key={c} type="button" onClick={() => setThemeColor(c)} aria-label={'Couleur ' + c}
                  className={'aspect-square rounded-full flex items-center justify-center transition-all ' + (themeColor === c ? 'ring-2 ring-offset-2 ring-ink-900' : 'hover:scale-105')} style={{ background: c }}>
                  {themeColor === c && <Icon name="check" size={14} strokeWidth={3} className="text-white" />}
                </button>
              ))}
            </div>
          </div>
          {error && <p className="text-red-600 text-sm bg-red-50 border border-red-100 p-3 rounded-xl">{error}</p>}
          <button type="submit" className="btn-primary w-full !py-3.5">Continuer <Icon name="arrowRight" size={16} /></button>
        </form>
      ) : (
        <form onSubmit={handleSignUp} className="space-y-4 animate-fade-up">
          <div className="flex items-center gap-3 p-3 rounded-2xl bg-ink-50 border border-ink-100">
            <span className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-white flex-shrink-0" style={{ background: themeColor }}>{restaurantName.trim()[0]?.toUpperCase()}</span>
            <div className="min-w-0 flex-1"><p className="font-semibold text-ink-900 truncate">{restaurantName}</p><p className="text-xs text-ink-400 truncate">{address || phone || 'Restaurant'}</p></div>
            <button type="button" onClick={() => { setStep(1); setError(''); }} className="text-xs font-semibold text-ink-500 hover:text-ink-900">Modifier</button>
          </div>
          <div><label className="field-label">Email *</label><IconInput icon="mail" type="email" inputMode="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="votre@email.com" autoFocus required /></div>
          <div>
            <label className="field-label">Mot de passe *</label>
            <IconInput icon="lock" type={showPwd ? 'text' : 'password'} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Minimum 6 caractères" required minLength={6}
              right={<button type="button" onClick={() => setShowPwd(!showPwd)} className="btn-icon" aria-label={showPwd ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}><Icon name={showPwd ? 'eyeOff' : 'eye'} size={18} /></button>} />
            {password && (
              <div className="flex items-center gap-2 mt-2">
                <div className="flex gap-1 flex-1">{[1, 2, 3].map(i => <span key={i} className={'h-1 flex-1 rounded-full ' + (strength >= i ? (strength === 1 ? 'bg-red-400' : strength === 2 ? 'bg-amber-400' : 'bg-emerald-500') : 'bg-ink-100')} />)}</div>
                <span className="text-[11px] text-ink-400 w-16 text-right">{strength === 1 ? 'Trop court' : strength === 2 ? 'Correct' : 'Solide'}</span>
              </div>
            )}
          </div>
          <div>
            <label className="field-label">Confirmer le mot de passe *</label>
            <IconInput icon="lock" type={showPwd ? 'text' : 'password'} autoComplete="new-password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="Retapez le mot de passe" required
              className={mismatch ? '!border-red-400' : match ? '!border-emerald-400' : ''} />
            {mismatch && <p className="text-red-500 text-xs mt-1.5">Les mots de passe ne correspondent pas</p>}
            {match && <p className="text-emerald-600 text-xs mt-1.5 flex items-center gap-1"><Icon name="check" size={12} strokeWidth={3} /> Les mots de passe correspondent</p>}
          </div>
          {error && <p className="text-red-600 text-sm bg-red-50 border border-red-100 p-3 rounded-xl">{error}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={() => { setStep(1); setError(''); }} className="btn-ghost !px-4" aria-label="Retour"><Icon name="arrowLeft" size={16} /></button>
            <button type="submit" disabled={loading || mismatch} className="btn-primary flex-1 !py-3.5">{loading ? 'Création en cours…' : 'Créer mon restaurant'}</button>
          </div>
          <p className="text-[11px] text-ink-400 text-center">Gratuit : menu complet et 2 plats du jour. Abonnement à 5 000 F / an : plats du jour illimités et 5 kits QR code offerts.</p>
        </form>
      )}
    </AuthLayout>
  );
}
