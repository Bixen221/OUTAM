'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import AuthLayout, { IconInput } from '@/components/AuthLayout';
import Icon from '@/components/Icon';
import { useStoredLang } from '@/lib/hotel';

type Space = 'restaurant' | 'hotel';
const link = 'font-semibold text-ink-900 underline underline-offset-4 decoration-gold-400 decoration-2';

/**
 * Connexion à UN espace : /auth/login (restaurants) ou /hotel/connexion (hôtels).
 * Pas d'onglets : chaque cible a sa page, ses couleurs de texte, son accueil et son inscription.
 */
export default function SpaceLogin({ space }: { space: Space }) {
  const hotel = space === 'hotel';
  // Côté hôtel, FR/EN comme le reste d'OUTAM Hôtel (même clé que /hotels et l'inscription).
  const [lang, setLang] = useStoredLang('outam_hotel_lang', 'fr');
  const L = (fr: string, en: string) => (hotel && lang === 'en' ? en : fr);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  /** Compte connecté qui appartient à l'autre espace : on le dit au lieu de basculer en silence. */
  const [otherSpace, setOtherSpace] = useState(false);
  const [resetMode, setResetMode] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true); setError(''); setOtherSpace(false);
    const { data, error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (authError || !data.user) { setError(L('Email ou mot de passe incorrect.', 'Incorrect email or password.')); setLoading(false); return; }
    const id = data.user.id;
    const [{ data: r }, { data: h }, { data: a }] = await Promise.all([
      supabase.from('restaurants').select('id').eq('owner_id', id).limit(1),
      supabase.from('hotels').select('id').eq('owner_id', id).limit(1),
      supabase.from('admins').select('user_id').eq('user_id', id).maybeSingle(),
    ]);
    const hasR = !!r?.length, hasH = !!h?.length;
    if (hotel) {
      // Pas encore d'hôtel sur ce compte : l'inscription hôtel le rattache au compte connecté.
      router.push(hasH ? '/hotel' : '/hotel/inscription');
      return;
    }
    if (hasR) { router.push('/dashboard'); return; }
    if (a) { router.push('/admin'); return; }
    if (hasH) { setOtherSpace(true); setLoading(false); return; }
    router.push('/auth/signup');
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail.trim()) { setError(L('Entrez votre email.', 'Enter your email.')); return; }
    setResetLoading(true); setError('');
    const { error } = await supabase.auth.resetPasswordForEmail(resetEmail.trim(), { redirectTo: window.location.origin + '/auth/reset' + (hotel ? '?espace=hotel' : '') });
    if (error) { setError(error.message); setResetLoading(false); return; }
    setResetSent(true); setResetLoading(false);
  };

  const layout = hotel ? {
    home: '/hotels', homeLabel: L('Accueil hôtels', 'Hotels home'), space: L('Hôtels', 'Hotels'),
    headline: <>{L('Vos clients demandent, ', 'Your guests ask, ')}<span className="text-gold-400">{L('vous répondez.', 'you reply.')}</span></>,
    benefits: [
      { icon: 'bell', title: L('Les demandes des chambres', 'Requests from the rooms'), text: L('Répondez, prenez en charge ou refusez avec un motif.', 'Reply, take them on, or decline with a reason.') },
      { icon: 'book', title: L('Votre livret d’accueil', 'Your welcome guide'), text: L('Wifi, horaires, numéros utiles, toujours à jour.', 'Wi-Fi, opening hours, useful numbers, always up to date.') },
      { icon: 'star', title: L('Les avis de vos clients', 'Your guests’ ratings'), text: L('Une note après chaque demande terminée.', 'A rating after each completed request.') },
    ],
    tagline: L('OUTAM Hôtels · Essentiel 25 000 FCFA / an · Standard 60 000 FCFA / an', 'OUTAM Hotels · Essential 25,000 FCFA / year · Standard 60,000 FCFA / year'),
  } : { home: '/', homeLabel: 'Accueil restaurants', space: 'Restaurants' };

  const langSwitch = hotel && (
    <button type="button" onClick={() => setLang(lang === 'fr' ? 'en' : 'fr')} className="text-xs text-ink-600 hover:text-ink-900 inline-flex items-center gap-1">
      <Icon name="globe" size={13} /> {lang === 'fr' ? 'English' : 'Français'}
    </button>
  );

  if (resetMode) {
    return (
      <AuthLayout {...layout} title={L('Mot de passe oublié ?', 'Forgot your password?')} subtitle={L('Recevez un lien pour en choisir un nouveau.', 'Get a link to choose a new one.')} footer={langSwitch || undefined}>
        {resetSent ? (
          <div className="text-center py-2">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto mb-4"><Icon name="mail" size={26} /></div>
            <h2 className="font-display text-xl font-bold text-ink-900 mb-2">{L('Email envoyé !', 'Email sent!')}</h2>
            <p className="text-ink-600 text-sm mb-6">{L('Un lien de réinitialisation a été envoyé à ', 'A reset link was sent to ')}<strong className="text-ink-900">{resetEmail}</strong>. {L('Vérifiez votre boîte mail et les spams.', 'Check your inbox and spam folder.')}</p>
            <button onClick={() => { setResetMode(false); setResetSent(false); }} className="btn-primary w-full !py-3.5">{L('Retour à la connexion', 'Back to log in')}</button>
          </div>
        ) : (
          <form onSubmit={handleReset} className="space-y-4">
            <div><label className="field-label">Email</label><IconInput icon="mail" type="email" autoComplete="email" value={resetEmail} onChange={e => setResetEmail(e.target.value)} placeholder={hotel ? 'reception@hotel.sn' : 'votre@email.com'} required /></div>
            {error && <p className="text-red-700 text-sm bg-red-50 border border-red-100 p-3 rounded-xl">{error}</p>}
            <button type="submit" disabled={resetLoading} className="btn-primary w-full !py-3.5">{resetLoading ? L('Envoi…', 'Sending…') : L('Envoyer le lien', 'Send the link')}</button>
            <button type="button" onClick={() => { setResetMode(false); setError(''); }} className="w-full text-sm font-medium text-ink-600 hover:text-ink-900 flex items-center justify-center gap-1.5"><Icon name="arrowLeft" size={15} /> {L('Retour à la connexion', 'Back to log in')}</button>
          </form>
        )}
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      {...layout}
      title={hotel ? L('Connexion hôtel', 'Hotel log in') : 'Connexion restaurant'}
      subtitle={hotel ? L('Accédez au tableau de bord de votre hôtel.', 'Open your hotel dashboard.') : 'Accédez au menu de votre restaurant.'}
      footer={<div className="space-y-3">
        <p>{hotel
          ? <>{L('Pas encore de compte hôtel ?', 'No hotel account yet?')} <Link href="/hotel/inscription" className={link}>{L('Créer mon espace hôtel', 'Create my hotel space')}</Link></>
          : <>Pas encore de compte ? <Link href="/auth/signup" className={link}>Créer mon restaurant</Link></>}</p>
        <p className="text-ink-600">{hotel
          ? <>{L('Vous avez un restaurant ?', 'You run a restaurant?')} <Link href="/auth/login" className="font-medium text-ink-700 underline underline-offset-4 hover:text-ink-900">{L('Connexion restaurant', 'Restaurant log in')}</Link></>
          : <>Vous gérez un hôtel ? <Link href="/hotel/connexion" className="font-medium text-ink-700 underline underline-offset-4 hover:text-ink-900">Connexion hôtel</Link></>}</p>
        {langSwitch}
      </div>}
    >
      <div className="flex items-center gap-2.5 mb-6 p-3 rounded-2xl bg-ink-50 border border-ink-100">
        <span className="w-9 h-9 rounded-xl bg-ink-900 text-gold-400 flex items-center justify-center flex-shrink-0"><Icon name={hotel ? 'bed' : 'utensils'} size={18} /></span>
        <p className="text-sm text-ink-700">{hotel ? L('Espace hôtel', 'Hotel space') : 'Espace restaurant'}</p>
      </div>
      {otherSpace ? (
        <div className="space-y-4 text-center">
          <p className="text-sm text-ink-700">Ce compte est un <b>compte hôtel</b>. Il n’a pas de restaurant.</p>
          <Link href="/hotel" className="btn-primary w-full !py-3.5">Ouvrir mon espace hôtel <Icon name="arrowRight" size={16} /></Link>
          <Link href="/auth/signup" className="btn-ghost w-full">Créer un restaurant sur ce compte</Link>
        </div>
      ) : (
        <form onSubmit={handleLogin} className="space-y-4">
          <div><label className="field-label">Email</label><IconInput icon="mail" type="email" autoComplete="email" inputMode="email" value={email} onChange={e => setEmail(e.target.value)} placeholder={hotel ? 'reception@hotel.sn' : 'votre@email.com'} required /></div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="field-label !mb-0">{L('Mot de passe', 'Password')}</label>
              <button type="button" onClick={() => { setResetMode(true); setResetEmail(email); setError(''); }} className="text-[13px] font-medium text-gold-700 hover:text-ink-900">{L('Mot de passe oublié ?', 'Forgot password?')}</button>
            </div>
            <IconInput icon="lock" type={showPwd ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} placeholder={L('Votre mot de passe', 'Your password')} required
              right={<button type="button" onClick={() => setShowPwd(!showPwd)} className="btn-icon" aria-label={showPwd ? L('Masquer le mot de passe', 'Hide password') : L('Afficher le mot de passe', 'Show password')}><Icon name={showPwd ? 'eyeOff' : 'eye'} size={18} /></button>} />
          </div>
          {error && <p className="text-red-700 text-sm bg-red-50 border border-red-100 p-3 rounded-xl">{error}</p>}
          <button type="submit" disabled={loading} className="btn-primary w-full !py-3.5">{loading ? L('Connexion…', 'Logging in…') : <>{L('Se connecter', 'Log in')} <Icon name="arrowRight" size={16} /></>}</button>
        </form>
      )}
    </AuthLayout>
  );
}
