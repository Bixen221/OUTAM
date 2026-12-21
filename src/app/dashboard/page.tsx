'use client';
import { useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { useDashboard } from '@/lib/dashboard-context';
import { showToast } from '@/lib/toast';
import Icon from '@/components/Icon';
import { StatCard, Toggle } from '@/components/ui';
import { QR_KITS_OFFERED, SUBSCRIPTION_PRICE_LABEL, subscribeLink } from '@/lib/plans';
import { startCheckout } from '@/lib/pay';
import { SUPPORT_EMAIL, SUPPORT_WHATSAPP_LABEL, SUPPORT_WHATSAPP_URL } from '@/lib/contact';

export default function DashboardHome() {
  const { restaurant, setRestaurant, categories, dishes, dailySpecials, scansCount, scansToday, qrUrl, isSubscribed, showSubscription } = useDashboard();
  const [paying, setPaying] = useState(false);

  // Paiement en ligne Bictorys. Tant que le paiement n'est pas ouvert à tous (mode test), on passe par WhatsApp.
  async function pay() {
    setPaying(true);
    const err = await startCheckout('restaurant');
    if (!err) return; // redirection vers la page de paiement
    setPaying(false);
    if (err === 'not_open') { window.open(subscribeLink(restaurant), '_blank'); return; }
    showToast('Le paiement n\'a pas pu démarrer (' + err + ')', 'error');
  }

  async function toggleBranding() {
    const v = !restaurant?.hide_branding;
    await supabase.from('restaurants').update({ hide_branding: v }).eq('id', restaurant.id);
    setRestaurant((prev: any) => ({ ...prev, hide_branding: v }));
    showToast(v ? 'Mention OUTAM masquée' : 'Mention OUTAM affichée');
  }

  const menuUrl = (typeof window !== 'undefined' ? window.location.origin : '') + '/menu/' + restaurant?.slug;

  const steps = [
    { done: !!restaurant?.logo_url, label: 'Ajoutez votre logo et vos informations', href: '/dashboard/settings', cta: 'Configurer' },
    { done: categories.length > 0, label: 'Créez vos catégories (Entrées, Plats, Boissons…)', href: '/dashboard/menu', cta: 'Créer' },
    { done: dishes.length > 0, label: 'Ajoutez vos plats avec photos et prix', href: '/dashboard/menu', cta: 'Ajouter' },
    { done: scansCount > 0, label: 'Partagez votre QR code et recevez vos premiers clients', href: '#partage', cta: 'Partager' },
  ];
  const doneCount = steps.filter(s => s.done).length;
  const showOnboarding = categories.length === 0 || dishes.length === 0 || !restaurant?.logo_url;

  async function copyLink() {
    try { await navigator.clipboard.writeText(menuUrl); showToast('Lien copié'); }
    catch { showToast('Copie impossible, sélectionnez le lien', 'error'); }
  }

  function printQR() {
    if (!qrUrl) return;
    const w = window.open('', '_blank');
    if (!w) { showToast('Autorisez les fenêtres pour imprimer, ou téléchargez le QR', 'error'); return; }
    w.document.write('<!doctype html><html><head><title>QR code ' + (restaurant?.name || '').replace(/[<>&]/g, '') + '</title>'
      + '<style>@page{margin:12mm}html,body{margin:0;height:100%}body{display:flex;align-items:center;justify-content:center}img{max-width:min(100%,600px);max-height:100vh}</style>'
      + '</head><body><img src="' + qrUrl + '" onload="setTimeout(function(){window.print()},150)"></body></html>');
    w.document.close();
  }

  async function share() {
    if (navigator.share) {
      try { await navigator.share({ title: restaurant?.name, text: 'Découvrez notre menu', url: menuUrl }); } catch { /* annulé */ }
    } else {
      window.open('https://wa.me/?text=' + encodeURIComponent('Découvrez notre menu : ' + menuUrl), '_blank');
    }
  }

  const hour = new Date().getHours();
  const hello = hour < 18 ? 'Bonjour' : 'Bonsoir';

  return (
    <div className="space-y-5">
      {/* En-tête */}
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-ink-500">{hello} 👋</p>
          <h1 className="font-display text-2xl sm:text-[28px] font-bold text-ink-900 leading-tight truncate">{restaurant?.name}</h1>
        </div>
        <Link href={'/menu/' + restaurant?.slug} target="_blank" className="btn-ghost hidden sm:inline-flex"><Icon name="eye" size={16} /> Voir mon menu</Link>
      </div>

      {/* Chiffres clés */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label="Scans aujourd'hui" value={scansToday} icon="scan" tone="gold" />
        <StatCard label="Scans au total" value={scansCount.toLocaleString('fr-FR')} icon="trend" tone="green" />
        <StatCard label="Plats" value={dishes.length} icon="utensils" tone="ink" />
        <StatCard label="Catégories" value={categories.length} icon="folder" tone="blue" />
      </div>

      {/* Démarrage */}
      {showOnboarding && (
        <div className="panel p-5">
          <div className="flex items-center justify-between gap-3 mb-1">
            <h2 className="font-semibold text-ink-900">Bienvenue sur Outam !</h2>
            <span className="text-xs font-semibold text-ink-500">{doneCount}/4</span>
          </div>
          <p className="text-sm text-ink-500 mb-3">Suivez ces étapes pour configurer votre menu digital.</p>
          <div className="h-1.5 bg-ink-100 rounded-full overflow-hidden mb-4"><div className="h-full bg-gold-400 rounded-full transition-all" style={{ width: (doneCount / 4) * 100 + '%' }} /></div>
          <div className="space-y-1">
            {steps.map((s, i) => (
              <div key={i} className="flex items-center gap-3 py-2">
                <span className={'w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ' + (s.done ? 'bg-emerald-50 text-emerald-700' : 'bg-ink-100 text-ink-500')}>
                  {s.done ? <Icon name="check" size={14} strokeWidth={3} /> : i + 1}
                </span>
                <span className={'text-sm flex-1 ' + (s.done ? 'line-through text-ink-500' : 'text-ink-700 font-medium')}>{s.label}</span>
                {!s.done && (s.href.startsWith('#')
                  ? <a href={s.href} className="text-xs font-semibold text-ink-900 underline decoration-gold-600 decoration-2 underline-offset-2 hover:decoration-ink-900 flex-shrink-0">{s.cta}</a>
                  : <Link href={s.href} className="text-xs font-semibold text-ink-900 underline decoration-gold-600 decoration-2 underline-offset-2 hover:decoration-ink-900 flex-shrink-0">{s.cta}</Link>)}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-5 gap-5">
        {/* Partage */}
        <div id="partage" className={'panel p-5 scroll-mt-20 ' + (showSubscription ? 'lg:col-span-3' : 'lg:col-span-5')}>
          <h2 className="font-semibold text-ink-900 mb-4 flex items-center gap-2"><Icon name="qr" size={18} /> Partagez votre menu</h2>
          <div className="flex flex-col sm:flex-row gap-5 items-center sm:items-start">
            <div className="w-40 flex-shrink-0">
              {qrUrl ? <img src={qrUrl} alt="QR code du menu" className="w-40 h-auto rounded-xl border border-ink-100" /> : <div className="skeleton w-40 h-48" />}
            </div>
            <div className="flex-1 w-full space-y-3">
              <div>
                <p className="field-label">Lien de votre menu</p>
                <div className="flex gap-2">
                  <input type="text" value={menuUrl} readOnly className="input-field !py-2.5 flex-1 min-w-0 text-ink-500" onFocus={e => e.target.select()} />
                  <button onClick={copyLink} className="btn-primary !px-3.5 !py-2.5" aria-label="Copier le lien"><Icon name="copy" size={16} /></button>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <a href={qrUrl || undefined} download={'qr-' + restaurant?.slug + '.png'} className={'btn-ghost ' + (!qrUrl ? 'pointer-events-none opacity-50' : '')}><Icon name="download" size={16} /> Télécharger</a>
                <button onClick={printQR} disabled={!qrUrl} className="btn-ghost disabled:opacity-50"><Icon name="printer" size={16} /> Imprimer</button>
                <button onClick={share} className="btn-ghost col-span-2 sm:col-span-1"><Icon name="share" size={16} /> Partager</button>
              </div>
              <p className="text-xs text-ink-500">Votre QR code est prêt à l&apos;emploi aux couleurs OUTAM, avec votre nom. Gardez-le pour réimprimer si un support s&apos;abîme.</p>
              <Link href="/dashboard/supports" className="flex items-center gap-3 rounded-xl border border-ink-200 bg-ink-50 p-3 hover:border-ink-900 transition-colors">
                <span className="w-10 h-10 rounded-xl bg-ink-950 text-gold-400 flex items-center justify-center flex-shrink-0"><Icon name="qr" size={20} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-ink-900">Commander des supports imprimés</span>
                  <span className="block text-xs text-ink-500">Autocollants, chevalets de table, supports acryliques, livrés chez vous.</span>
                </span>
                <span className="text-sm font-semibold text-ink-900 underline flex-shrink-0">Voir</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Offre : tout est gratuit, financé par la pub. Abonnement pour retirer la pub.
            Pendant la 1re année (pas de pub), l'offre n'est pas affichée. */}
        {showSubscription && <div className="lg:col-span-2">
          {!isSubscribed ? (
            <div className="rounded-2xl p-5 bg-ink-950 text-white relative overflow-hidden h-full">
              <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-gold-400/10" />
              <div className="relative">
                <div className="flex items-center gap-2 mb-2"><Icon name="crown" size={18} className="text-gold-400" /><h3 className="font-bold text-gold-400">Retirez la pub de votre menu</h3></div>
                <p className="text-sm text-white/70 leading-relaxed">Votre menu est gratuit et sans limite. En échange, des publicités s&apos;affichent en bas du menu. Avec l&apos;abonnement, vos clients ne voient plus que vos plats.</p>
                <ul className="mt-3 space-y-1.5 text-sm">
                  {['Menu sans publicité', 'Mention OUTAM masquable', `${QR_KITS_OFFERED} autocollants QR offerts`].map(f => (
                    <li key={f} className="flex items-center gap-2"><Icon name="check" size={15} className="text-gold-400 shrink-0" />{f}</li>
                  ))}
                </ul>
                <div className="flex items-center justify-between gap-3 mt-5">
                  <p className="font-display font-bold text-gold-400 text-lg">{SUBSCRIPTION_PRICE_LABEL}<span className="text-xs text-white/70 font-sans font-normal"> / an</span></p>
                  <button type="button" onClick={pay} disabled={paying} className="btn-gold">{paying ? '…' : 'Payer'}</button>
                </div>
                <p className="text-[11px] text-white/70 mt-2">Wave, Orange Money ou carte bancaire · <a href={subscribeLink(restaurant)} target="_blank" rel="noreferrer" className="underline">Besoin d&apos;aide ?</a></p>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl p-5 bg-ink-950 text-white h-full">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2"><Icon name="crown" size={18} className="text-gold-400" /><h2 className="font-bold text-gold-400">Menu sans pub</h2></div>
                {restaurant?.premium_expires_at && <span className="text-[11px] text-white/70 text-right">Jusqu&apos;au {new Date(restaurant.premium_expires_at).toLocaleDateString('fr-FR')}<br /><button type="button" onClick={pay} disabled={paying} className="underline text-gold-400">{paying ? '…' : "Prolonger d'un an"}</button></span>}
              </div>
              <p className="text-sm text-white/70 leading-relaxed mb-4">Aucune publicité ne s&apos;affiche sur votre menu.</p>
              <div className="flex items-center justify-between gap-3 rounded-xl bg-white/5 border border-white/10 px-3.5 py-3">
                <div className="min-w-0"><p className="text-sm font-medium">Masquer la mention OUTAM</p><p className="text-[11px] text-white/70 mt-0.5">Retire « Menu créé avec Outam » du menu public.</p></div>
                <Toggle dark on={!!restaurant?.hide_branding} onChange={toggleBranding} label="Masquer la mention OUTAM" />
              </div>
            </div>
          )}
        </div>}
      </div>

      {/* Raccourcis */}
      <div className="grid grid-cols-2 gap-3">
        <Link href="/dashboard/menu?nouveau=1" className="panel p-4 flex items-center gap-3 hover:border-ink-300 transition-colors">
          <span className="w-10 h-10 rounded-xl bg-ink-900 text-white flex items-center justify-center"><Icon name="plus" size={18} /></span>
          <span className="text-sm font-semibold text-ink-800 leading-tight">Ajouter un plat</span>
        </Link>
        <Link href="/dashboard/specials" className="panel p-4 flex items-center gap-3 hover:border-ink-300 transition-colors">
          <span className="w-10 h-10 rounded-xl bg-amber-700 text-white flex items-center justify-center"><Icon name="flame" size={18} /></span>
          <span className="text-sm font-semibold text-ink-800 leading-tight">Plats du jour <span className="text-ink-500 font-normal">({dailySpecials.length})</span></span>
        </Link>
      </div>

      {/* Aide */}
      <div className="panel p-4 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
        <div className="flex items-center gap-3"><span className="w-10 h-10 rounded-xl bg-ink-50 text-ink-500 flex items-center justify-center"><Icon name="help" size={18} /></span><div><p className="text-sm font-semibold text-ink-800">Besoin d&apos;aide ?</p><p className="text-xs text-ink-500">WhatsApp {SUPPORT_WHATSAPP_LABEL} · {SUPPORT_EMAIL}</p></div></div>
        <div className="flex gap-2">
          <a href={'mailto:' + SUPPORT_EMAIL} className="btn-ghost flex-1 sm:flex-none"><Icon name="mail" size={16} /> Email</a>
          <a href={SUPPORT_WHATSAPP_URL} target="_blank" rel="noreferrer" className="btn-ghost flex-1 sm:flex-none !text-emerald-700"><Icon name="message" size={16} /> WhatsApp</a>
        </div>
      </div>
    </div>
  );
}
