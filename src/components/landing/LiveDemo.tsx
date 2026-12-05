'use client';
import { useState } from 'react';
import Icon from '@/components/Icon';

const fmt = (n: number) => n.toLocaleString('fr-FR').replace(/ | /g, ' ') + ' F';
const SPECIALS = ['Aucun', 'Soupou kandja', 'Caldou'];

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)}
      className="w-full flex items-center justify-between gap-3 py-3 text-left">
      <span className="text-[15px] text-ink-800">{label}</span>
      <span className={'relative w-11 h-6 rounded-full transition-colors flex-shrink-0 ' + (on ? 'bg-ink-900' : 'bg-ink-200')}>
        <span className={'absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ' + (on ? 'translate-x-5 !bg-gold-400' : '')} />
      </span>
    </button>
  );
}

/** Démo interactive : le patron change son menu, le téléphone du client se met à jour. */
export default function LiveDemo() {
  const [special, setSpecial] = useState('Soupou kandja');
  const [yassa, setYassa] = useState(3000);
  const [promo, setPromo] = useState(false);
  const [bissapOut, setBissapOut] = useState(false);
  const [flash, setFlash] = useState('');
  const touch = (id: string) => { setFlash(id); window.setTimeout(() => setFlash(f => (f === id ? '' : f)), 900); };
  const hl = (id: string) => (flash === id ? 'bg-gold-100' : 'bg-transparent');

  const thieb = promo ? 2800 : 3500;

  return (
    <div className="grid lg:grid-cols-[minmax(0,520px)_300px] justify-center gap-5 lg:gap-16 items-center">
      {/* Côté patron */}
      <div className="bg-white rounded-3xl border border-ink-100 p-5 sm:p-7 shadow-[0_1px_2px_rgba(18,17,15,0.04)]">
        <div className="flex items-center gap-2.5 pb-4 border-b border-ink-100">
          <span className="w-9 h-9 rounded-xl bg-ink-950 text-gold-400 flex items-center justify-center"><Icon name="store" size={18} /></span>
          <div>
            <p className="font-semibold leading-tight">Votre espace OUTAM</p>
            <p className="text-xs text-ink-400">Ce que vous voyez sur votre téléphone</p>
          </div>
        </div>

        <div className="pt-4">
          <p className="text-[15px] text-ink-800 mb-2.5">Plat du jour</p>
          <div className="flex flex-wrap gap-2">
            {SPECIALS.map(s => (
              <button key={s} type="button" onClick={() => { setSpecial(s); touch('special'); }}
                className={'chip ' + (special === s ? 'chip-on' : 'chip-off')} aria-pressed={special === s}>{s}</button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 py-3 mt-2 border-t border-ink-100">
          <span className="text-[15px] text-ink-800">Prix du yassa poulet</span>
          <div className="flex items-center gap-1">
            <button type="button" aria-label="Baisser le prix" onClick={() => { setYassa(p => Math.max(1500, p - 250)); touch('yassa'); }} className="btn-icon border border-ink-200">−</button>
            <span className="w-20 text-center font-semibold tabular-nums">{fmt(yassa)}</span>
            <button type="button" aria-label="Augmenter le prix" onClick={() => { setYassa(p => Math.min(6000, p + 250)); touch('yassa'); }} className="btn-icon border border-ink-200">+</button>
          </div>
        </div>
        <div className="border-t border-ink-100"><Switch on={promo} onChange={v => { setPromo(v); touch('thieb'); }} label="Promo −20 % sur le thiéboudienne" /></div>
        <div className="border-t border-ink-100"><Switch on={bissapOut} onChange={v => { setBissapOut(v); touch('bissap'); }} label="Bissap épuisé : il sort du menu" /></div>
      </div>

      {/* Côté client */}
      <div className="order-first lg:order-none mx-auto w-full max-w-[280px] lg:max-w-none lg:w-[300px]">
        <div className="rounded-[2.2rem] bg-ink-950 p-2.5 shadow-[0_30px_60px_-20px_rgba(18,17,15,0.45)]">
          <div className="rounded-[1.7rem] overflow-hidden bg-white h-[415px] lg:h-[460px] flex flex-col" aria-live="polite">
            <div className="bg-gold-400 text-ink-950 text-center pt-5 pb-3.5 lg:pt-6 lg:pb-4 px-4">
              <p className="font-display font-extrabold text-xl leading-none">Chez Fatou</p>
              <p className="text-xs mt-1.5 text-ink-800">Médina, Dakar</p>
              <span className="inline-block mt-3 text-[11px] font-semibold bg-ink-950 text-white rounded-full px-3 py-1">Menu</span>
            </div>
            <div className="flex-1 overflow-hidden px-4 py-3 text-[13px] space-y-3">
              {special !== 'Aucun' && (
                <div className={'rounded-2xl border border-gold-300 p-3 flex items-center gap-3 transition-colors duration-500 ' + (flash === 'special' ? 'bg-gold-100' : 'bg-gold-50')}>
                  <span className="w-9 h-9 rounded-xl bg-ink-950 text-gold-400 flex items-center justify-center"><Icon name="flame" size={17} /></span>
                  <div className="min-w-0">
                    <p className="text-[11px] text-ink-500">Plat du jour</p>
                    <p className="font-semibold truncate">{special}</p>
                  </div>
                  <span className="ml-auto font-semibold whitespace-nowrap">2 500 F</span>
                </div>
              )}
              <div>
                <p className="font-display font-bold text-[15px] mb-1">Plats</p>
                <div className={'flex items-center justify-between gap-2 py-1.5 px-1.5 -mx-1.5 rounded-lg transition-colors duration-500 ' + hl('thieb')}>
                  <span className="flex items-center gap-1.5 min-w-0">{promo && <span className="text-[10px] font-bold text-white bg-red-600 rounded px-1 flex-shrink-0">−20%</span>}<span className="truncate">Thiéboudienne</span></span>
                  <span className="tabular-nums whitespace-nowrap">{promo && <s className="text-ink-300 text-[11px] mr-1">3 500</s>}<b>{fmt(thieb)}</b></span>
                </div>
                <div className={'flex items-center justify-between py-1.5 px-1.5 -mx-1.5 rounded-lg transition-colors duration-500 ' + hl('yassa')}>
                  <span>Yassa poulet</span><b className="tabular-nums">{fmt(yassa)}</b>
                </div>
                <div className="flex items-center justify-between py-1.5"><span>Mafé</span><b>2 500 F</b></div>
              </div>
              <div>
                <p className="font-display font-bold text-[15px] mb-1">Boissons</p>
                {!bissapOut && <div className="flex items-center justify-between py-1.5 animate-fade-in"><span>Bissap</span><b>500 F</b></div>}
                <div className="flex items-center justify-between py-1.5"><span>Bouye</span><b>700 F</b></div>
              </div>
            </div>
          </div>
        </div>
        <p className="hidden lg:block text-center text-sm text-ink-500 mt-4">Le téléphone de votre client</p>
      </div>
    </div>
  );
}
