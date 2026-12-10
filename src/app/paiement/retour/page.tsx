'use client';
import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Icon from '@/components/Icon';
import { supabase } from '@/lib/supabase';

// Retour de la page de paiement Bictorys : on attend la confirmation du webhook.
export default function PaymentReturnPage() {
  return <Suspense><PaymentReturn /></Suspense>;
}

type State = 'wait' | 'succes' | 'echoue' | 'expire' | 'slow';

function PaymentReturn() {
  const params = useSearchParams();
  const ref = params.get('ref') || '';
  const rawBack = params.get('back') || '/dashboard';
  const back = rawBack === '/hotel/reglages' ? rawBack : '/dashboard';
  const [en, setEn] = useState(false);
  const [state, setState] = useState<State>('wait');
  const [end, setEnd] = useState<string | null>(null);

  useEffect(() => {
    if (back.startsWith('/hotel')) {
      try { setEn(JSON.parse(localStorage.getItem('outam_hotel_lang') || '"fr"') === 'en'); } catch { setEn(localStorage.getItem('outam_hotel_lang') === 'en'); }
    }
  }, [back]);

  useEffect(() => {
    if (!ref) { setState('echoue'); return; }
    let stop = false, tries = 0;
    const tick = async () => {
      tries++;
      const { data } = await supabase.from('payments').select('status, period_end').eq('id', ref).maybeSingle();
      if (stop) return;
      if (data?.status === 'succes') { setState('succes'); setEnd(data.period_end); return; }
      if (data?.status === 'echoue' || data?.status === 'expire') { setState(data.status); return; }
      if (params.get('err') && tries >= 3) { setState('echoue'); return; }
      if (tries >= 40) { setState('slow'); return; } // environ 2 minutes
      setTimeout(tick, 3000);
    };
    tick();
    return () => { stop = true; };
  }, [ref, params]);

  const L = (fr: string, e: string) => (en ? e : fr);
  const fmt = (d: string) => new Date(d).toLocaleDateString(en ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

  const view = {
    wait: { icon: 'clock', cls: 'text-gold-700', title: L('Paiement en cours de confirmation…', 'Confirming your payment…'), text: L('Ne fermez pas cette page, cela prend quelques secondes.', 'Please keep this page open, it takes a few seconds.') },
    succes: { icon: 'check', cls: 'text-emerald-700', title: L('Abonnement activé', 'Subscription active'), text: end ? L("Merci ! Votre abonnement est valable jusqu'au ", 'Thank you! Your subscription is valid until ') + fmt(end) + '.' : L('Merci !', 'Thank you!') },
    echoue: { icon: 'x', cls: 'text-red-700', title: L("Le paiement n'a pas abouti", 'The payment did not go through'), text: L("Aucun montant n'a été validé. Vous pouvez réessayer.", 'No payment was confirmed. You can try again.') },
    expire: { icon: 'x', cls: 'text-red-700', title: L('Le paiement a expiré', 'The payment expired'), text: L("Il n'a pas été terminé à temps. Vous pouvez réessayer.", 'It was not completed in time. You can try again.') },
    slow: { icon: 'clock', cls: 'text-gold-700', title: L('Confirmation en attente', 'Confirmation pending'), text: L("Nous n'avons pas encore reçu la confirmation. Si vous avez payé, votre abonnement s'activera tout seul dans quelques minutes.", "We haven't received the confirmation yet. If you paid, your subscription will activate by itself within a few minutes.") },
  }[state];

  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-ink-50">
      <div className="panel p-8 max-w-md w-full text-center">
        <div className={'mx-auto mb-4 w-14 h-14 rounded-full bg-ink-50 flex items-center justify-center ' + view.cls}>
          <Icon name={view.icon} size={28} className={state === 'wait' ? 'animate-pulse' : ''} />
        </div>
        <h1 className="text-xl font-bold mb-2">{view.title}</h1>
        <p className="text-sm text-ink-500 mb-6">{view.text}</p>
        {state !== 'wait' && <Link href={back} className="btn-primary">{L('Retour à mon espace', 'Back to my space')}</Link>}
      </div>
    </main>
  );
}
