'use client';
import { FullPhoneInput } from '@/components/PhoneInput';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import AuthLayout, { IconInput } from '@/components/AuthLayout';
import Icon from '@/components/Icon';
import { createRestaurant, PendingRestaurant } from '@/lib/restaurant-signup';


export default function SignUp() {
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [restaurantName, setRestaurantName] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const themeColor = '#1A1917';
  const [locating, setLocating] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [userId, setUserId] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState('');
  const router = useRouter();

  // Déjà connecté sans restaurant (ex : compte hôtel qui ajoute son restaurant) :
  // pas besoin de recréer un compte, on crée seulement le restaurant.
  useEffect(() => {
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return;
      const { data } = await supabase.from('restaurants').select('id').eq('owner_id', user.id).maybeSingle();
      if (data || user.user_metadata?.pending_restaurant?.name) { router.replace('/dashboard'); return; }
      setUserId(user.id);
      if (user.email) setEmail(user.email);
    });
  }, [router]);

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
    const info: PendingRestaurant = { name: restaurantName.trim(), address: address.trim(), phone: phone.trim(), theme_color: themeColor };
    let uid = userId;
    if (!uid) {
      if (password !== confirmPassword) { setError('Les mots de passe ne correspondent pas.'); return; }
      if (password.length < 6) { setError('Le mot de passe doit contenir au moins 6 caractères.'); return; }
      setLoading(true);
      // Les infos du restaurant voyagent avec le compte : si Supabase demande de confirmer
      // l'email, le restaurant sera créé à la première connexion (voir dashboard-context).
      const { data, error: authError } = await supabase.auth.signUp({
        email: email.trim(), password,
        options: { data: { outam_space: 'restaurant', pending_restaurant: info }, emailRedirectTo: window.location.origin + '/dashboard' },
      });
      if (authError || !data.user) { setError(authError?.message || 'Erreur lors de la création du compte.'); setLoading(false); return; }
      if (!data.session && (data.user.identities?.length ?? 0) === 0) {
        // Email déjà inscrit (ex : compte hôtel) : Supabase ne renvoie ni erreur ni session.
        // Avec le bon mot de passe, le restaurant s'ajoute à ce compte.
        const { data: signIn, error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (signInError || !signIn.user) {
          setError('Cet email a déjà un compte OUTAM. Entrez le mot de passe de ce compte, ou connectez-vous.');
          setLoading(false); return;
        }
        uid = signIn.user.id;
        const { data: has } = await supabase.from('restaurants').select('id').eq('owner_id', uid).maybeSingle();
        if (has) { router.push('/dashboard'); return; }
      } else if (!data.session) { setSentTo(email.trim()); setLoading(false); return; }
      else uid = data.user.id;
    }
    setLoading(true);
    const err = await createRestaurant(uid, info);
    if (err) { setError(err); setLoading(false); return; }
    await supabase.auth.updateUser({ data: { pending_restaurant: null } }).catch(() => {});
    router.push('/dashboard');
  };

  const mismatch = !!confirmPassword && confirmPassword !== password;
  const match = !!confirmPassword && confirmPassword === password;
  const strength = password.length === 0 ? 0 : password.length < 6 ? 1 : password.length < 10 ? 2 : 3;

  return (
    <AuthLayout
      title="Créez votre menu digital"
      subtitle="Gratuit pour toujours, sans pub la première année. Prêt en 2 minutes."
      home="/" homeLabel="Accueil restaurants" space="Restaurants"
      footer={<div className="space-y-3">
        <p>Déjà un compte ? <Link href="/auth/login" className="font-semibold text-ink-900 underline underline-offset-4 decoration-gold-400 decoration-2">Se connecter</Link></p>
        <p className="text-ink-600">Vous gérez un hôtel ? <Link href="/hotels" className="font-medium text-ink-700 underline underline-offset-4 hover:text-ink-900">Découvrir OUTAM Hôtels</Link></p>
      </div>}
    >
      {/* Étapes */}
      <div className="flex items-center gap-3 mb-6">
        {[{ n: 1, l: 'Restaurant' }, { n: 2, l: 'Compte' }].map((s, i) => (
          <div key={s.n} className="flex items-center gap-2 flex-1">
            <span className={'w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 transition-colors ' + (step > s.n ? 'bg-emerald-700 text-white' : step === s.n ? 'bg-ink-900 text-white' : 'bg-ink-100 text-ink-500')}>
              {step > s.n ? <Icon name="check" size={14} strokeWidth={3} /> : s.n}
            </span>
            <span className={'text-sm font-medium ' + (step >= s.n ? 'text-ink-900' : 'text-ink-500')}>{s.l}</span>
            {i === 0 && <span className={'flex-1 h-0.5 rounded-full ' + (step > 1 ? 'bg-emerald-600' : 'bg-ink-100')} />}
          </div>
        ))}
      </div>

      {sentTo ? (
        <div className="space-y-4 animate-fade-up text-center">
          <div className="w-14 h-14 rounded-2xl bg-gold-100 text-ink-900 flex items-center justify-center mx-auto"><Icon name="mail" size={26} /></div>
          <h2 className="font-semibold text-lg">Confirmez votre email</h2>
          <p className="text-sm text-ink-600">Un lien de confirmation a été envoyé à <b>{sentTo}</b>. Cliquez dessus, puis connectez-vous : votre restaurant sera créé automatiquement avec les informations saisies.</p>
          <p className="text-xs text-ink-500">Pensez à regarder dans les spams.</p>
          <Link href="/auth/login" className="btn-primary w-full !py-3.5">Se connecter</Link>
        </div>
      ) : step === 1 ? (
        <form onSubmit={goStep2} className="space-y-4 animate-fade-up">
          <div><label className="field-label">Nom du restaurant *</label><IconInput icon="store" type="text" value={restaurantName} onChange={e => setRestaurantName(e.target.value)} placeholder="ex : Chez Fatou" autoFocus required /></div>
          <div><label className="field-label">Téléphone</label><FullPhoneInput value={phone} onChange={setPhone} /></div>
          <div>
            <label className="field-label">Adresse du restaurant</label>
            <IconInput icon="mapPin" type="text" value={address} onChange={e => setAddress(e.target.value)} placeholder="ex : Rue 10, Médina, Dakar"
              right={<button type="button" onClick={getLocation} disabled={locating} className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-ink-100 text-ink-700 hover:bg-ink-200 disabled:opacity-50" aria-label="Me localiser"><Icon name="locate" size={14} /> <span className="hidden sm:inline">{locating ? '…' : 'Localiser'}</span></button>} />
          </div>
          {error && <p className="text-red-700 text-sm bg-red-50 border border-red-100 p-3 rounded-xl">{error}</p>}
          <button type="submit" className="btn-primary w-full !py-3.5">Continuer</button>
        </form>
      ) : (
        <form onSubmit={handleSignUp} className="space-y-4 animate-fade-up">
          <div className="flex items-center gap-3 p-3 rounded-2xl bg-ink-50 border border-ink-100">
            <span className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-white flex-shrink-0" style={{ background: themeColor }}>{restaurantName.trim()[0]?.toUpperCase()}</span>
            <div className="min-w-0 flex-1"><p className="font-semibold text-ink-900 truncate">{restaurantName}</p><p className="text-xs text-ink-500 truncate">{address || phone || 'Restaurant'}</p></div>
            <button type="button" onClick={() => { setStep(1); setError(''); }} className="text-xs font-semibold text-ink-500 hover:text-ink-900">Modifier</button>
          </div>
          {userId ? (
            <p className="text-sm text-ink-600">Connecté avec <b>{email}</b>. Votre restaurant sera ajouté à ce compte.</p>
          ) : (<>
          <div><label className="field-label">Email *</label><IconInput icon="mail" type="email" inputMode="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="votre@email.com" autoFocus required /></div>
          <div>
            <label className="field-label">Mot de passe *</label>
            <IconInput icon="lock" type={showPwd ? 'text' : 'password'} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Minimum 6 caractères" required minLength={6}
              right={<button type="button" onClick={() => setShowPwd(!showPwd)} className="btn-icon" aria-label={showPwd ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}><Icon name={showPwd ? 'eyeOff' : 'eye'} size={18} /></button>} />
            {password && (
              <div className="flex items-center gap-2 mt-2">
                <div className="flex gap-1 flex-1">{[1, 2, 3].map(i => <span key={i} className={'h-1 flex-1 rounded-full ' + (strength >= i ? (strength === 1 ? 'bg-red-400' : strength === 2 ? 'bg-amber-400' : 'bg-emerald-600') : 'bg-ink-100')} />)}</div>
                <span className="text-[11px] text-ink-500 w-16 text-right">{strength === 1 ? 'Trop court' : strength === 2 ? 'Correct' : 'Solide'}</span>
              </div>
            )}
          </div>
          <div>
            <label className="field-label">Confirmer le mot de passe *</label>
            <IconInput icon="lock" type={showPwd ? 'text' : 'password'} autoComplete="new-password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="Retapez le mot de passe" required
              className={mismatch ? '!border-red-400' : match ? '!border-emerald-400' : ''} />
            {mismatch && <p className="text-red-700 text-xs mt-1.5">Les mots de passe ne correspondent pas</p>}
            {match && <p className="text-emerald-700 text-xs mt-1.5 flex items-center gap-1"><Icon name="check" size={12} strokeWidth={3} /> Les mots de passe correspondent</p>}
          </div>
          </>)}
          {error && <p className="text-red-700 text-sm bg-red-50 border border-red-100 p-3 rounded-xl">{error}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={() => { setStep(1); setError(''); }} className="btn-ghost !px-4">Retour</button>
            <button type="submit" disabled={loading || (!userId && mismatch)} className="btn-primary flex-1 !py-3.5">{loading ? 'Création en cours…' : 'Créer mon restaurant'}</button>
          </div>
          <p className="text-[11px] text-ink-500 text-center">OUTAM est gratuit pour tous les restaurants, sans limite. Aucune publicité sur votre menu la première année.</p>
        </form>
      )}
    </AuthLayout>
  );
}
