'use client';
// Tableau de bord hôtel installé comme une application + notifications push sur l'appareil du gérant.
import { supabase } from '@/lib/supabase';
import { VAPID_PUBLIC_KEY, pushSupported } from '@/lib/push';

const SW_URL = '/hotel-sw.js';
const SW_SCOPE = '/hotel';

// L'évènement d'installation (Android, ordinateur) arrive parfois avant l'affichage de la carte : on le garde.
let installEvent: any = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(f => f());

export function initHotelApp() {
  if (typeof window === 'undefined') return;
  if ('serviceWorker' in navigator) navigator.serviceWorker.register(SW_URL, { scope: SW_SCOPE }).catch(() => {});
  if (!(window as any).__outamInstall) {
    (window as any).__outamInstall = true;
    window.addEventListener('beforeinstallprompt', (e: any) => { e.preventDefault(); installEvent = e; emit(); });
    window.addEventListener('appinstalled', () => { installEvent = null; emit(); });
  }
}

export function onInstallChange(f: () => void) { listeners.add(f); return () => { listeners.delete(f); }; }
export const canPromptInstall = () => !!installEvent;

export async function promptInstall(): Promise<boolean> {
  if (!installEvent) return false;
  installEvent.prompt();
  const choice = await installEvent.userChoice.catch(() => null);
  installEvent = null; emit();
  return choice?.outcome === 'accepted';
}

export function isStandalone() {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
}
export function isIOS() {
  if (typeof navigator === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}
export function isMobile() {
  if (typeof navigator === 'undefined') return false;
  return isIOS() || /android|mobile/i.test(navigator.userAgent);
}

export type PushState = 'on' | 'off' | 'denied' | 'ios_install' | 'unsupported';

async function registration() {
  await navigator.serviceWorker.register(SW_URL, { scope: SW_SCOPE });
  return navigator.serviceWorker.ready.then(() => navigator.serviceWorker.getRegistration(SW_SCOPE));
}

function b64ToUint8(b64: string) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}

export async function managerPushState(): Promise<PushState> {
  // Sur iPhone, les notifications ne marchent que depuis l'application ajoutée à l'écran d'accueil.
  if (isIOS() && !isStandalone()) return 'ios_install';
  if (!pushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  if (Notification.permission !== 'granted') return 'off';
  try {
    const reg = await navigator.serviceWorker.getRegistration(SW_SCOPE);
    const sub = reg && await reg.pushManager.getSubscription();
    return sub ? 'on' : 'off';
  } catch { return 'off'; }
}

// Le système (surtout macOS) peut laisser la demande d'autorisation sans réponse : l'attente n'a alors pas de fin.
const ANSWER_DELAY = 12000;

/**
 * Active les notifications sans jamais bloquer l'écran : renvoie 'pending' si l'appareil n'a pas répondu à temps.
 * La demande reste en cours ; onLate est appelé si la réponse finit par arriver.
 */
export async function enableManagerPushOrPending(lang: string, onLate: (s: PushState) => void): Promise<PushState | 'pending'> {
  const answer = enableManagerPush(lang, true);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<'pending'>(resolve => { timer = setTimeout(() => resolve('pending'), ANSWER_DELAY); });
  const first = await Promise.race([answer, timeout]);
  clearTimeout(timer);
  if (first === 'pending') answer.then(onLate);
  return first;
}

/** Active les notifications sur cet appareil (ask = false : seulement si déjà autorisé, pour garder l'abonnement à jour). */
export async function enableManagerPush(lang: string, ask = true): Promise<PushState> {
  if (isIOS() && !isStandalone()) return 'ios_install';
  if (!pushSupported()) return 'unsupported';
  try {
    if (Notification.permission === 'denied') return 'denied';
    if (Notification.permission !== 'granted') {
      if (!ask) return 'off';
      const p = await Notification.requestPermission();
      if (p !== 'granted') return p === 'denied' ? 'denied' : 'off';
    }
    const reg = await registration();
    if (!reg) return 'off';
    const sub = (await reg.pushManager.getSubscription())
      || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToUint8(VAPID_PUBLIC_KEY) }));
    const j = sub.toJSON();
    const { data, error } = await supabase.rpc('manager_push_subscribe', {
      p_endpoint: j.endpoint, p_p256dh: j.keys?.p256dh, p_auth: j.keys?.auth, p_lang: lang === 'en' ? 'en' : 'fr',
    });
    return !error && data ? 'on' : 'off';
  } catch {
    return 'off';
  }
}

export async function disableManagerPush(): Promise<void> {
  try {
    const reg = await navigator.serviceWorker.getRegistration(SW_SCOPE);
    const sub = reg && await reg.pushManager.getSubscription();
    if (!sub) return;
    await supabase.rpc('manager_push_unsubscribe', { p_endpoint: sub.endpoint });
    await sub.unsubscribe();
  } catch { /* ignore */ }
}

/** Notification d'essai affichée par l'appareil lui-même. */
export async function testManagerNotification(title: string, body: string) {
  const reg = await navigator.serviceWorker.getRegistration(SW_SCOPE);
  await reg?.showNotification(title, { body, icon: '/icons/hotel-192.png', badge: '/icons/hotel-192.png', tag: 'outam-test', data: { url: '/hotel' } });
}

/**
 * Android (Chrome) : l'application est-elle déjà installée sur ce téléphone ?
 * Repose sur related_applications du manifeste ; renvoie false quand le navigateur ne sait pas répondre.
 */
export async function isAppInstalled(): Promise<boolean> {
  try {
    const f = (navigator as any).getInstalledRelatedApps;
    if (!f) return false;
    const apps = await f.call(navigator);
    return Array.isArray(apps) && apps.length > 0;
  } catch { return false; }
}

/** Navigateur intégré d'une autre application (WhatsApp, Facebook, Instagram…) : on ne peut pas y installer. */
export function isInAppBrowser() {
  if (typeof navigator === 'undefined') return false;
  return /FBAN|FBAV|FB_IAB|Instagram|WhatsApp|Line\/|Snapchat|TikTok|; wv\)/i.test(navigator.userAgent);
}

/** Sur iPhone, seul Safari propose « Sur l'écran d'accueil » de façon fiable. */
export function isIOSSafari() {
  if (!isIOS()) return false;
  const ua = navigator.userAgent;
  return /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA|YaBrowser/i.test(ua) && !isInAppBrowser();
}
