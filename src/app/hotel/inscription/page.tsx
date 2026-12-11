'use client';
import { FullPhoneInput } from '@/components/PhoneInput';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import AuthLayout, { IconInput } from '@/components/AuthLayout';
import Icon from '@/components/Icon';
import { DEFAULT_GUIDE, DEFAULT_REQUESTS, makeL, slugify, useStoredLang } from '@/lib/hotel';

type PendingHotel = { name: string; city: string; phone: string; from: string; to: string; lang: string };

/** Crée l'hôtel, ses chambres et les demandes courantes. Renvoie un message d'erreur ou null. */
async function createHotel(uid: string, p: PendingHotel): Promise<string | null> {
  const slug = (slugify(p.name) || 'hotel') + '-' + Date.now().toString(36).slice(-4);
  const { data: hotel, error } = await supabase.from('hotels').insert({
    owner_id: uid, name: p.name, slug, city: p.city || null, phone: p.phone || null, lang: p.lang === 'en' ? 'en' : 'fr', guide: DEFAULT_GUIDE,
  }).select().single();
  if (error || !hotel) return error?.message || 'Erreur';
  const numbers: string[] = [];
  if (p.from && p.to && /^\d+$/.test(p.from) && /^\d+$/.test(p.to) && +p.to >= +p.from && +p.to - +p.from <= 300) for (let n = +p.from; n <= +p.to; n++) numbers.push(String(n));
  else if (p.from) numbers.push(p.from);
  await Promise.all([
    numbers.length ? supabase.from('hotel_rooms').insert(numbers.map(number => ({ hotel_id: hotel.id, number }))) : Promise.resolve(),
    supabase.from('hotel_items').insert(DEFAULT_REQUESTS.map((d, i) => ({ ...d, hotel_id: hotel.id, kind: 'request', sort_order: i }))),
  ]);
  return null;
}

export default function HotelSignUp() {
  const router = useRouter();
  const [lang, setLang] = useStoredLang('outam_hotel_lang', 'fr');
  const L = makeL(lang);
  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [phone, setPhone] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [existing, setExisting] = useState(false);

  // Déjà connecté : soit un compte qui vient de confirmer son email (l'hôtel saisi à
  // l'inscription est créé tout seul), soit un compte existant qui ajoute son hôtel.
  useEffect(() => {
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return;
      const { data } = await supabase.from('hotels').select('id').eq('owner_id', user.id).maybeSingle();
      if (data) { router.replace('/hotel'); return; }
      const pending = user.user_metadata?.pending_hotel as PendingHotel | undefined;
      if (pending?.name) {
        setLoading(true);
        const err = await createHotel(user.id, pending);
        if (!err) { await supabase.auth.updateUser({ data: { pending_hotel: null } }); router.replace('/hotel'); return; }
        setError(err); setLoading(false);
      }
      setUserId(user.id);
    });
  }, [router]);

  function next(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) { setError(L("Indiquez le nom de l'hôtel.", 'Enter the hotel name.')); return; }
    if (to && (!/^\d+$/.test(from) || !/^\d+$/.test(to) || +to < +from || +to - +from > 300)) { setError(L('Plage de chambres invalide (300 maximum).', 'Invalid room range (300 max).')); return; }
    setError(''); setStep(2);
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const info: PendingHotel = { name: name.trim(), city: city.trim(), phone: phone.trim(), from: from.trim(), to: to.trim(), lang };
    let uid = userId;
    if (!uid && email.trim() && password) {
      // Email déjà inscrit (ex : compte restaurant) avec ce mot de passe : l'hôtel s'ajoute à ce compte.
      setLoading(true);
      const { data: si } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      setLoading(false);
      if (si?.user) {
        uid = si.user.id;
        const { data: has } = await supabase.from('hotels').select('id').eq('owner_id', uid).maybeSingle();
        if (has) { router.push('/hotel'); return; }
      }
    }
    if (!uid) {
      if (password.length < 8) { setError(L('Le mot de passe doit contenir au moins 8 caractères.', 'Password must be at least 8 characters.')); return; }
      if (password !== password2) { setError(L('Les mots de passe ne correspondent pas.', 'Passwords do not match.')); return; }
      setLoading(true);
      // Les infos de l'hôtel voyagent avec le compte : si Supabase demande de confirmer
      // l'email, l'hôtel sera créé à la première connexion.
      const { data, error: authError } = await supabase.auth.signUp({
        email: email.trim(), password,
        options: { data: { outam_space: 'hotel', pending_hotel: info }, emailRedirectTo: window.location.origin + '/hotel/inscription' },
      });
      if (authError || !data.user) { setError(authError?.message || 'Erreur'); setLoading(false); return; }
      // Email déjà utilisé (ex : compte restaurant) : Supabase ne renvoie ni erreur ni email.
      // On tente la connexion avec ce mot de passe ; si c'est le bon, l'hôtel s'ajoute au même compte.
      if (!data.session && (data.user.identities?.length ?? 0) === 0) {
        const { data: signIn, error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (signInError || !signIn.user) {
          setError(L('Cet email a déjà un compte OUTAM (par exemple votre restaurant). Entrez le même mot de passe que pour ce compte, ou connectez-vous puis ajoutez votre hôtel.',
                     'This email already has an OUTAM account (for example your restaurant). Enter the same password as that account, or log in and then add your hotel.'));
          setExisting(true); setLoading(false); return;
        }
        uid = signIn.user.id;
        const { data: has } = await supabase.from('hotels').select('id').eq('owner_id', uid).maybeSingle();
        if (has) { router.push('/hotel'); return; }
      } else if (!data.session) { setSentTo(email.trim()); setLoading(false); return; }
      else uid = data.user.id;
    }
    setLoading(true);
    const err = await createHotel(uid, info);
    if (err) { setError(err); setLoading(false); return; }
    if (!userId) await supabase.auth.updateUser({ data: { pending_hotel: null } }).catch(() => {});
    router.push('/hotel');
  }

  return (
    <AuthLayout
      home="/hotels" homeLabel={L('Accueil hôtels', 'Hotels home')} space={L('Hôtels', 'Hotels')}
      title={L('Créez votre espace hôtel', 'Create your hotel space')}
      subtitle={L("1 mois d'essai gratuit, sans engagement.", '1-month free trial, no commitment.')}
      headline={<>{L('Vos clients demandent, ', 'Your guests ask, ')}<span className="text-gold-400">{L('vous répondez.', 'you reply.')}</span></>}
      benefits={[
        { icon: 'qr', title: L('Un QR code par chambre', 'One QR code per room'), text: L('Demandes, room service et livret d’accueil sur le téléphone du client.', 'Requests, room service and welcome guide on the guest’s phone.') },
        { icon: 'bell', title: L('Tout arrive dans OUTAM', 'Everything lands in OUTAM'), text: L('Une alerte, un statut, une réponse. Sans WhatsApp personnel.', 'An alert, a status, a reply. No personal WhatsApp.') },
        { icon: 'star', title: L('Un avis après chaque demande', 'A rating after each request'), text: L('Suivez vos délais et la satisfaction de vos clients.', 'Track response times and guest satisfaction.') },
      ]}
      tagline="Essentiel 25 000 FCFA / an · Standard 60 000 FCFA / an · Alertes WhatsApp et email incluses"
      footer={<div className="space-y-2">
        <p>{L('Déjà un compte ?', 'Already have an account?')} <Link href="/hotel/connexion" className="font-semibold text-ink-900 underline underline-offset-4 decoration-gold-400 decoration-2">{L('Se connecter', 'Log in')}</Link></p>
        <button type="button" onClick={() => setLang(lang === 'fr' ? 'en' : 'fr')} className="text-xs text-ink-500 inline-flex items-center gap-1"><Icon name="globe" size={13} /> {lang === 'fr' ? 'English' : 'Français'}</button>
      </div>}
    >
      {sentTo ? (
        <div className="space-y-4 animate-fade-up text-center">
          <div className="w-14 h-14 rounded-2xl bg-gold-100 text-ink-900 flex items-center justify-center mx-auto"><Icon name="mail" size={26} /></div>
          <h2 className="font-semibold text-lg">{L('Confirmez votre email', 'Confirm your email')}</h2>
          <p className="text-sm text-ink-600">{L('Un lien de confirmation a été envoyé à ', 'A confirmation link was sent to ')}<b>{sentTo}</b>. {L('Cliquez dessus, puis connectez-vous : votre espace hôtel sera créé automatiquement avec les informations saisies.', 'Click it, then log in: your hotel space will be created automatically with the details you entered.')}</p>
          <Link href="/hotel/connexion" className="btn-primary w-full !py-3.5">{L('Se connecter', 'Log in')}</Link>
        </div>
      ) : step === 1 ? (
        <form onSubmit={next} className="space-y-4 animate-fade-up">
          <div><label className="field-label">{L("Nom de l'hôtel *", 'Hotel name *')}</label><IconInput icon="bed" value={name} onChange={e => setName(e.target.value)} placeholder={L('ex : Auberge Les Palétuviers', 'e.g. Les Palétuviers Lodge')} maxLength={120} autoFocus required /></div>
          <div><label className="field-label">{L('Ville', 'City')}</label><IconInput icon="mapPin" value={city} onChange={e => setCity(e.target.value)} placeholder="Saly" maxLength={80} /></div>
          <div><label className="field-label">{L('Téléphone de la réception', 'Reception phone')}</label><FullPhoneInput value={phone} onChange={setPhone} lang={lang} /></div>
          <div>
            <label className="field-label">{L('Vos chambres (facultatif, modifiable ensuite)', 'Your rooms (optional, editable later)')}</label>
            <div className="grid grid-cols-2 gap-3">
              <input className="input-field" value={from} onChange={e => setFrom(e.target.value)} placeholder={L('De : 101', 'From: 101')} maxLength={20} />
              <input className="input-field" value={to} onChange={e => setTo(e.target.value)} placeholder={L('À : 120', 'To: 120')} inputMode="numeric" maxLength={5} />
            </div>
          </div>
          {error && <p className="text-red-700 text-sm bg-red-50 border border-red-100 p-3 rounded-xl">{error}</p>}
          <button type="submit" className="btn-primary w-full !py-3.5">{L('Continuer', 'Continue')} <Icon name="arrowRight" size={16} /></button>
        </form>
      ) : (
        <form onSubmit={create} className="space-y-4 animate-fade-up">
          {userId ? (
            <p className="text-sm text-ink-600 bg-ink-50 rounded-xl p-3">{L("Vous êtes déjà connecté : l'hôtel sera rattaché à ce compte.", 'You are already logged in: the hotel will be linked to this account.')}</p>
          ) : (
            <>
              <div><label className="field-label">Email *</label><IconInput icon="mail" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="reception@hotel.sn" required autoFocus /></div>
              <div><label className="field-label">{L('Mot de passe *', 'Password *')}</label><IconInput icon="lock" type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} placeholder={L('8 caractères minimum', 'At least 8 characters')} required /></div>
              <div><label className="field-label">{L('Confirmer *', 'Confirm *')}</label><IconInput icon="lock" type="password" autoComplete="new-password" value={password2} onChange={e => setPassword2(e.target.value)} required /></div>
              <p className="text-xs text-ink-500">{L('Un seul compte pour l’hôtel, partagé par la réception.', 'One account for the hotel, shared by reception.')}</p>
            </>
          )}
          {error && <p className="text-red-700 text-sm bg-red-50 border border-red-100 p-3 rounded-xl">{error}</p>}
          {existing && <Link href="/hotel/connexion" className="btn-ghost w-full">{L('Me connecter avec mon compte existant', 'Log in with my existing account')}</Link>}
          <div className="flex gap-2">
            <button type="button" onClick={() => { setStep(1); setError(''); }} className="btn-ghost !px-4" aria-label={L('Retour', 'Back')}><Icon name="arrowLeft" size={16} /></button>
            <button type="submit" disabled={loading} className="btn-primary flex-1 !py-3.5">{loading ? '…' : L('Créer mon espace hôtel', 'Create my hotel space')}</button>
          </div>
        </form>
      )}
    </AuthLayout>
  );
}
