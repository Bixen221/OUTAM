'use client';
import { useCallback, useEffect, useState } from 'react';
import Icon from '@/components/Icon';
import FlagSwitch from '@/components/FlagSwitch';
import { showToast } from '@/lib/toast';
import { useHotel } from '@/lib/hotel-context';
import {
  canPromptInstall, enableManagerPush, enableManagerPushOrPending, isAppInstalled, isInAppBrowser, isIOS, isIOSSafari, isMobile,
  isStandalone, managerPushState, onInstallChange, promptInstall, PushState, testManagerNotification,
} from '@/lib/manager-push';

// Sur ordinateur, si le navigateur bloque ou ne gère pas les notifications, on laisse passer pour la journée.
const DESKTOP_SKIP_KEY = 'outam_hotel_desktop_skip';

type Env = {
  mobile: boolean; ios: boolean; standalone: boolean; installable: boolean;
  installed: boolean; inApp: boolean; iosSafari: boolean; push: PushState;
};

/**
 * Mise en route obligatoire du gérant, avant d'utiliser le tableau de bord :
 * téléphone : 1) installer l'application, 2) autoriser les notifications (depuis l'application installée).
 * ordinateur (réception) : autoriser les notifications seulement.
 * Tant que ce n'est pas fait, cet écran recouvre le tableau de bord.
 */
export default function ManagerSetupGate() {
  const { L, lang, setLang, logout } = useHotel();
  const [env, setEnv] = useState<Env | null>(null);
  const [busy, setBusy] = useState(false);
  const [asked, setAsked] = useState(false);
  const [stuck, setStuck] = useState(false);
  const [justInstalled, setJustInstalled] = useState(false);
  const [skipped, setSkipped] = useState(false);

  const refresh = useCallback(async () => {
    const mobile = isMobile();
    const standalone = isStandalone();
    const [push, installed] = await Promise.all([
      managerPushState(),
      mobile && !standalone && !isIOS() ? isAppInstalled() : Promise.resolve(false),
    ]);
    setEnv({
      mobile, ios: isIOS(), standalone, installable: canPromptInstall(), installed,
      inApp: isInAppBrowser(), iosSafari: isIOSSafari(), push,
    });
  }, []);

  useEffect(() => {
    refresh();
    try { setSkipped(Date.now() - Number(localStorage.getItem(DESKTOP_SKIP_KEY) || 0) < 864e5); } catch { /* ignore */ }
    // Retour depuis les réglages du téléphone ou depuis l'écran d'installation : on revérifie.
    const onVis = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', onVis);
    const off = onInstallChange(refresh);
    return () => { document.removeEventListener('visibilitychange', onVis); window.removeEventListener('focus', onVis); off(); };
  }, [refresh]);

  // Garde l'abonnement à jour (langue, appareil renouvelé) sans rien demander.
  useEffect(() => { if (env?.push === 'on') enableManagerPush(lang, false); }, [env?.push, lang]);

  const open = !!env && (env.mobile && !env.standalone || env.push !== 'on') && !skipped;
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  if (!env || !open) return null;

  const needInstall = env.mobile && !env.standalone;
  const step = needInstall ? 1 : 2;
  // Ordinateur (bloqué, non géré ou sans réponse du système), ou téléphone qui ne gère pas les notifications :
  // on ne peut pas exiger l'impossible.
  const canSkip = !env.mobile ? (stuck || env.push === 'denied' || env.push === 'unsupported') : (!needInstall && env.push === 'unsupported');

  async function install() {
    const ok = await promptInstall();
    if (ok) setJustInstalled(true);
    refresh();
  }
  async function enable() {
    setBusy(true);
    const s = await enableManagerPushOrPending(lang, finish);
    setBusy(false); setAsked(true);
    if (s === 'pending') setStuck(true);
    else finish(s);
  }
  function finish(s: PushState) {
    if (s === 'on') {
      showToast(L('Notifications activées. Vous êtes prêt.', 'Notifications on. You are all set.'));
      testManagerNotification(L('OUTAM Hôtels est prêt', 'OUTAM Hotels is ready'), L('Les nouvelles demandes s’afficheront ainsi.', 'New requests will show up like this.')).catch(() => {});
    }
    refresh();
  }
  function skip() {
    try { localStorage.setItem(DESKTOP_SKIP_KEY, String(Date.now())); } catch { /* ignore */ }
    setSkipped(true);
  }
  async function copyLink() {
    const url = window.location.origin + '/hotel';
    try { await navigator.clipboard.writeText(url); showToast(L('Lien copié', 'Link copied')); }
    catch { showToast(url); }
  }

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="setup-title" className="fixed inset-0 z-[60] bg-ink-950 text-white overflow-y-auto">
      <div className="min-h-full max-w-md mx-auto px-5 pt-6 pb-10 flex flex-col">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <img src="/icons/hotel-192.png" alt="" className="w-9 h-9 rounded-xl" />
            <span className="font-semibold">OUTAM <span className="text-gold-400">{L('Hôtels', 'Hotels')}</span></span>
          </div>
          <FlagSwitch lang={lang} onChange={setLang} />
        </div>

        <h1 id="setup-title" className="text-2xl font-bold mt-8">{L('Préparez votre appareil', 'Set up your device')}</h1>
        <p className="text-white/80 mt-2 text-[15px] leading-relaxed">
          {env.mobile
            ? L('Pour ne manquer aucune demande de vos clients, OUTAM Hôtel doit être installé sur ce téléphone avec les notifications activées. Elles arrivent même quand le téléphone est en veille.',
                'So you never miss a guest request, OUTAM Hotel must be installed on this phone with notifications turned on. They arrive even when the phone is locked.')
            : L('Pour ne manquer aucune demande de vos clients, activez les notifications sur cet ordinateur. Elles s’affichent même quand cette page est en arrière-plan.',
                'So you never miss a guest request, turn on notifications on this computer. They show up even when this page is in the background.')}
        </p>

        {env.mobile && (
          <ol className="flex gap-2 mt-6" aria-label={L('Étapes', 'Steps')}>
            <StepPill n={1} label={L("Installer l'application", 'Install the app')} state={step > 1 ? 'done' : 'current'} />
            <StepPill n={2} label={L('Activer les notifications', 'Turn on notifications')} state={step === 2 ? 'current' : 'todo'} />
          </ol>
        )}

        <div className="mt-6 rounded-2xl bg-white/5 border border-white/10 p-5">
          {needInstall ? <InstallStep /> : <NotifyStep />}
        </div>

        <div className="mt-auto pt-8 flex flex-col items-center gap-3 text-sm">
          {canSkip && (
            <button onClick={skip} className="font-semibold text-white/80 underline underline-offset-2">
              {L('Continuer sans notifications', 'Continue without notifications')}
            </button>
          )}
          <button onClick={logout} className="text-white/60 hover:text-white">{L('Se déconnecter', 'Log out')}</button>
        </div>
      </div>
    </div>
  );

  function InstallStep() {
    if (!env) return null;
    if (env.inApp || (env.ios && !env.iosSafari)) {
      const browser = env.ios ? 'Safari' : 'Chrome';
      return (
        <>
          <StepTitle icon="external">{L('Ouvrez cette page dans ' + browser, 'Open this page in ' + browser)}</StepTitle>
          <p className="text-sm text-white/80 mt-2">
            {env.ios
              ? L("Sur iPhone, l'installation se fait depuis Safari. Copiez le lien, ouvrez Safari et collez-le dans la barre d'adresse.", 'On iPhone, installing works from Safari. Copy the link, open Safari and paste it in the address bar.')
              : L("Ce navigateur ne permet pas l'installation. Copiez le lien, ouvrez Chrome et collez-le dans la barre d'adresse.", 'This browser cannot install apps. Copy the link, open Chrome and paste it in the address bar.')}
          </p>
          <button onClick={copyLink} className="btn-gold w-full mt-4"><Icon name="copy" size={16} /> {L('Copier le lien', 'Copy the link')}</button>
        </>
      );
    }
    if (env.ios) {
      return (
        <>
          <StepTitle icon="download">{L("Ajoutez OUTAM Hôtel à l'écran d'accueil", 'Add OUTAM Hotel to the Home Screen')}</StepTitle>
          <ol className="mt-4 space-y-3 text-[15px]">
            <Li n={1}>{L('Touchez le bouton Partager', 'Tap the Share button')} <span className="inline-flex align-middle mx-1 p-1 rounded-md bg-white/10"><Icon name="share" size={16} /></span> {L("en bas de l'écran (ou en haut sur iPad).", 'at the bottom of the screen (top on iPad).')}</Li>
            <Li n={2}>{L('Faites défiler et choisissez « Sur l’écran d’accueil ».', 'Scroll and choose “Add to Home Screen”.')}</Li>
            <Li n={3}>{L('Touchez « Ajouter » en haut à droite.', 'Tap “Add” in the top right corner.')}</Li>
            <Li n={4}>{L("Ouvrez OUTAM Hôtel depuis l'écran d'accueil et connectez-vous une dernière fois.", 'Open OUTAM Hotel from the Home Screen and log in one last time.')}</Li>
          </ol>
          <p className="text-xs text-white/60 mt-4">{L("Sur iPhone, les notifications ne fonctionnent que depuis l'application ajoutée à l'écran d'accueil.", 'On iPhone, notifications only work from the app added to the Home Screen.')}</p>
        </>
      );
    }
    // Android
    if (justInstalled || env.installed) {
      return (
        <>
          <StepTitle icon="check">{L('OUTAM Hôtel est installé', 'OUTAM Hotel is installed')}</StepTitle>
          <p className="text-[15px] text-white/85 mt-2">
            {L("Fermez cette page et ouvrez OUTAM Hôtel depuis l'écran d'accueil de votre téléphone. Vous y activerez les notifications.", 'Close this page and open OUTAM Hotel from your phone’s Home screen. You will turn on notifications there.')}
          </p>
        </>
      );
    }
    return (
      <>
        <StepTitle icon="download">{L('Installez OUTAM Hôtel sur ce téléphone', 'Install OUTAM Hotel on this phone')}</StepTitle>
        {env.installable ? (
          <>
            <p className="text-sm text-white/80 mt-2">{L("Une icône OUTAM Hôtel sera ajoutée à votre écran d'accueil, comme une application.", 'An OUTAM Hotel icon will be added to your Home screen, like an app.')}</p>
            <button onClick={install} className="btn-gold w-full mt-4"><Icon name="download" size={16} /> {L("Installer l'application", 'Install the app')}</button>
          </>
        ) : (
          <ol className="mt-4 space-y-3 text-[15px]">
            <Li n={1}>{L('Ouvrez le menu du navigateur (les trois points en haut à droite).', 'Open the browser menu (three dots, top right).')}</Li>
            <Li n={2}>{L('Choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».', 'Choose “Install app” or “Add to Home screen”.')}</Li>
            <Li n={3}>{L("Ouvrez OUTAM Hôtel depuis l'écran d'accueil.", 'Open OUTAM Hotel from the Home screen.')}</Li>
          </ol>
        )}
      </>
    );
  }

  function NotifyStep() {
    if (!env) return null;
    if (env.push === 'unsupported') {
      return (
        <>
          <StepTitle icon="bell">{L('Notifications non disponibles', 'Notifications not available')}</StepTitle>
          <p className="text-sm text-white/80 mt-2">
            {env.ios
              ? L("Mettez à jour votre iPhone (iOS 16.4 ou plus récent) pour recevoir les notifications.", 'Update your iPhone (iOS 16.4 or later) to receive notifications.')
              : L('Ce navigateur ne gère pas les notifications. Utilisez Chrome, Edge ou Firefox.', 'This browser does not support notifications. Use Chrome, Edge or Firefox.')}
          </p>
        </>
      );
    }
    if (env.push === 'denied') {
      return (
        <>
          <StepTitle icon="bell">{L('Les notifications sont bloquées', 'Notifications are blocked')}</StepTitle>
          <p className="text-sm text-white/80 mt-2">{L('Autorisez-les une fois, puis revenez ici :', 'Allow them once, then come back here:')}</p>
          <p className="text-[15px] mt-3 rounded-xl bg-white/5 p-3">
            {env.ios
              ? L('Réglages de l’iPhone, puis Notifications, puis OUTAM Hôtel : activez « Autoriser les notifications ».', 'iPhone Settings, then Notifications, then OUTAM Hotel: turn on “Allow Notifications”.')
              : env.mobile
                ? L('Réglages du téléphone, puis Applications, puis OUTAM Hôtel (ou Chrome), puis Notifications : autorisez-les.', 'Phone Settings, then Apps, then OUTAM Hotel (or Chrome), then Notifications: allow them.')
                : L("Cliquez sur le cadenas à gauche de l'adresse outam.app, puis mettez Notifications sur « Autoriser ».", 'Click the lock to the left of the outam.app address, then set Notifications to “Allow”.')}
          </p>
          <button onClick={() => window.location.reload()} className="btn-gold w-full mt-4"><Icon name="restore" size={16} /> {L("C'est fait, vérifier", 'Done, check again')}</button>
        </>
      );
    }
    return (
      <>
        <StepTitle icon="bell">{L('Activez les notifications', 'Turn on notifications')}</StepTitle>
        <p className="text-sm text-white/80 mt-2">
          {L('Chaque nouvelle demande s’affichera avec un son, même application fermée.', 'Each new request will pop up with a sound, even when the app is closed.')}
        </p>
        <button onClick={enable} disabled={busy} className="btn-gold w-full mt-4"><Icon name="bell" size={16} /> {busy ? '…' : L('Activer les notifications', 'Turn on notifications')}</button>
        {asked && (env.mobile || !stuck) && <p className="text-sm text-gold-300 mt-3">{L('Quand votre appareil le demande, choisissez « Autoriser ».', 'When your device asks, choose “Allow”.')}</p>}
        {stuck && !env.mobile && (
          <div role="status" className="text-sm mt-4 rounded-xl bg-white/5 p-3">
            <p className="font-semibold text-gold-300">{L("Votre ordinateur n'a pas encore répondu.", 'Your computer has not answered yet.')}</p>
            <ul className="list-disc pl-5 mt-2 space-y-1 text-white/85">
              <li>{L('Une demande d’autorisation est peut-être affichée en haut de l’écran : choisissez « Autoriser ».', 'A permission request may be showing at the top of the screen: choose “Allow”.')}</li>
              <li>{L('Sur Mac : Réglages Système, puis Notifications, puis OUTAM Hôtels (et votre navigateur) : activez « Autoriser les notifications ».', 'On Mac: System Settings, then Notifications, then OUTAM Hôtels (and your browser): turn on “Allow notifications”.')}</li>
              <li>{L('Sur Windows : Paramètres, puis Système, puis Notifications.', 'On Windows: Settings, then System, then Notifications.')}</li>
            </ul>
            <p className="mt-2 text-white/85">{L('Revenez ensuite ici et cliquez à nouveau sur le bouton.', 'Then come back here and click the button again.')}</p>
          </div>
        )}
      </>
    );
  }
}

function StepPill({ n, label, state }: { n: number; label: string; state: 'done' | 'current' | 'todo' }) {
  const cls = state === 'current' ? 'bg-gold-400 text-ink-950' : state === 'done' ? 'bg-white/10 text-white' : 'bg-white/5 text-white/50';
  return (
    <li aria-current={state === 'current' ? 'step' : undefined} className={'flex-1 rounded-xl px-3 py-2 text-xs font-semibold flex items-center gap-2 ' + cls}>
      <span className={'w-5 h-5 rounded-full flex items-center justify-center text-[11px] ' + (state === 'current' ? 'bg-ink-950 text-gold-400' : 'bg-white/15')}>
        {state === 'done' ? <Icon name="check" size={12} /> : n}
      </span>
      {label}
    </li>
  );
}

function StepTitle({ icon, children }: { icon: string; children: React.ReactNode }) {
  return (
    <h2 className="font-semibold text-lg flex items-center gap-2">
      <span className="w-8 h-8 rounded-lg bg-gold-400 text-ink-950 flex items-center justify-center flex-shrink-0"><Icon name={icon} size={16} /></span>
      {children}
    </h2>
  );
}

function Li({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="w-6 h-6 rounded-full bg-white/10 text-gold-400 text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5">{n}</span>
      <span className="text-white/90">{children}</span>
    </li>
  );
}
