'use client';
import { useCallback, useEffect, useState } from 'react';
import Icon from '@/components/Icon';
import { showToast } from '@/lib/toast';
import { useHotel } from '@/lib/hotel-context';
import {
  canPromptInstall, enableManagerPush, enableManagerPushOrPending, isIOS, isMobile, isStandalone,
  managerPushState, onInstallChange, promptInstall, PushState, testManagerNotification,
} from '@/lib/manager-push';

const DISMISS_KEY = 'outam_hotel_alerts_later';

/**
 * Aide le gérant à recevoir les demandes appli fermée :
 * 1) installer le tableau de bord sur son téléphone, 2) activer les notifications.
 * variant « banner » : rappel en haut des demandes tant que ce n'est pas fait. « settings » : bloc complet dans Réglages.
 */
export default function ManagerAlerts({ variant }: { variant: 'banner' | 'settings' }) {
  const { L, lang } = useHotel();
  const [state, setState] = useState<PushState | null>(null);
  const [installable, setInstallable] = useState(false);
  const [standalone, setStandalone] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [ios, setIos] = useState(false);
  const [busy, setBusy] = useState(false);
  const [hidden, setHidden] = useState(true);

  const refresh = useCallback(async () => {
    setInstallable(canPromptInstall());
    setStandalone(isStandalone());
    setMobile(isMobile());
    setIos(isIOS());
    setState(await managerPushState());
  }, []);

  useEffect(() => {
    refresh();
    try { const t = Number(localStorage.getItem(DISMISS_KEY) || 0); setHidden(Date.now() - t < 3 * 864e5); } catch { setHidden(false); }
    return onInstallChange(refresh);
  }, [refresh]);

  // Garde l'abonnement à jour (langue, appareil renouvelé) sans rien demander.
  useEffect(() => { if (state === 'on') enableManagerPush(lang, false); }, [state, lang]);

  async function enable() {
    setBusy(true);
    const s = await enableManagerPushOrPending(lang, finish);
    setBusy(false);
    if (s === 'pending') showToast(L("Votre appareil n'a pas répondu. Autorisez OUTAM Hôtels dans ses réglages de notifications, puis réessayez.", 'Your device did not answer. Allow OUTAM Hôtels in its notification settings, then try again.'), 'error');
    else finish(s);
  }
  function finish(s: PushState) {
    setState(s);
    if (s === 'on') showToast(L('Notifications activées sur cet appareil', 'Notifications turned on for this device'));
    else if (s === 'denied') showToast(L('Notifications refusées par le navigateur', 'Notifications blocked by the browser'), 'error');
  }
  async function install() {
    await promptInstall(); refresh();
  }
  function later() {
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch { /* ignore */ }
    setHidden(true);
  }

  if (state === null) return null;
  const needInstall = mobile && !standalone;
  const done = state === 'on' && !needInstall;

  if (variant === 'banner') {
    if (done || hidden || state === 'unsupported') return null;
    return (
      <div className="mb-4 p-4 rounded-2xl bg-ink-950 text-white border border-ink-800">
        <div className="flex items-start gap-3">
          <span className="w-9 h-9 rounded-xl bg-gold-400 text-ink-950 flex items-center justify-center flex-shrink-0"><Icon name="bell" size={18} /></span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{L('Recevez les demandes même appli fermée', 'Get requests even when the app is closed')}</p>
            <p className="text-sm text-white/80 mt-1">
              {needInstall
                ? L("Installez OUTAM sur votre téléphone : les nouvelles demandes s'afficheront comme un message, même téléphone en veille.", 'Install OUTAM on your phone: new requests will pop up like a message, even when the phone is locked.')
                : L('Activez les notifications : vous serez prévenu de chaque nouvelle demande sans garder cette page ouverte.', 'Turn on notifications: you will be told about each new request without keeping this page open.')}
            </p>
            <Steps />
            <div className="flex flex-wrap items-center gap-2 mt-3">
              <Actions />
              <button onClick={later} className="text-sm font-semibold text-white/80 underline underline-offset-2 px-2 py-2">{L('Plus tard', 'Later')}</button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="panel p-5 mb-4">
      <h2 className="font-semibold flex items-center gap-2"><Icon name="bell" size={16} /> {L('Alertes sur cet appareil', 'Alerts on this device')}</h2>
      <p className="text-sm text-ink-600 mt-1">
        {L("Installez OUTAM sur le téléphone du gérant et activez les notifications : chaque nouvelle demande s'affiche, même appli fermée. Vous restez connecté sur cet appareil.",
           'Install OUTAM on the manager’s phone and turn on notifications: each new request pops up, even when the app is closed. You stay logged in on this device.')}
      </p>
      <div className="mt-3 text-sm">
        <StatusLine />
      </div>
      <Steps light />
      <div className="flex flex-wrap items-center gap-2 mt-4">
        <Actions light />
      </div>
    </div>
  );

  function StatusLine() {
    const ok = 'text-emerald-800 bg-emerald-50 border-emerald-200';
    const warn = 'text-amber-900 bg-amber-50 border-amber-200';
    const [cls, text] =
      done ? [ok, L('Notifications activées sur cet appareil.', 'Notifications are on for this device.')]
      : state === 'denied' ? [warn, L('Notifications bloquées. Autorisez-les pour outam.app dans les réglages du navigateur, puis rechargez la page.', 'Notifications are blocked. Allow them for outam.app in your browser settings, then reload the page.')]
      : state === 'unsupported' ? [warn, L('Ce navigateur ne permet pas les notifications. Utilisez Chrome sur Android, ou Safari sur iPhone.', 'This browser does not support notifications. Use Chrome on Android, or Safari on iPhone.')]
      : needInstall ? [warn, L("L'application n'est pas encore installée sur ce téléphone.", 'The app is not installed on this phone yet.')]
      : [warn, L('Notifications désactivées sur cet appareil.', 'Notifications are off for this device.')];
    return <p className={'rounded-xl border p-3 ' + cls}>{text}</p>;
  }

  function Steps({ light = false }: { light?: boolean }) {
    // Sur iPhone, l'installation passe forcément par le menu Partager de Safari.
    if (!(needInstall && (ios || !installable))) return null;
    const c = light ? 'text-ink-700' : 'text-white/85';
    return (
      <ol className={'list-decimal pl-5 mt-3 space-y-1 text-sm ' + c}>
        {ios ? (
          <>
            <li>{L('Ouvrez cette page dans Safari.', 'Open this page in Safari.')}</li>
            <li>{L('Touchez le bouton Partager, puis « Sur l’écran d’accueil ».', 'Tap the Share button, then “Add to Home Screen”.')}</li>
            <li>{L('Ouvrez OUTAM Hôtel depuis l’écran d’accueil et connectez-vous une fois.', 'Open OUTAM Hotel from the Home Screen and log in once.')}</li>
            <li>{L('Touchez « Activer les notifications ».', 'Tap “Turn on notifications”.')}</li>
          </>
        ) : (
          <>
            <li>{L('Ouvrez le menu du navigateur (les trois points).', 'Open the browser menu (three dots).')}</li>
            <li>{L('Choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».', 'Choose “Install app” or “Add to Home screen”.')}</li>
            <li>{L('Ouvrez OUTAM Hôtel depuis l’écran d’accueil et activez les notifications.', 'Open OUTAM Hotel from the Home screen and turn on notifications.')}</li>
          </>
        )}
      </ol>
    );
  }

  function Actions({ light = false }: { light?: boolean }) {
    const primary = light ? 'btn-primary' : 'btn-gold';
    const ghost = light ? 'btn-ghost' : 'btn-ghost !bg-transparent !text-white !border-white/40';
    return (
      <>
        {needInstall && installable && <button onClick={install} className={primary}><Icon name="download" size={16} /> {L("Installer l'application", 'Install the app')}</button>}
        {state === 'off' && !(ios && needInstall) && <button onClick={enable} disabled={busy} className={needInstall && installable ? ghost : primary}><Icon name="bell" size={16} /> {busy ? '…' : L('Activer les notifications', 'Turn on notifications')}</button>}
        {state === 'on' && variant === 'settings' && (
          <>
            <button onClick={() => testManagerNotification(L('Essai OUTAM Hôtels', 'OUTAM Hotels test'), L('Les nouvelles demandes s’afficheront ainsi.', 'New requests will show up like this.'))} className="btn-ghost">{L('Tester', 'Test')}</button>
          </>
        )}
      </>
    );
  }
}
