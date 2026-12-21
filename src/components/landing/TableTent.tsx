'use client';
import { useEffect, useState } from 'react';

/** Chevalet de table OUTAM : un vrai QR code qui ouvre ce site sur le téléphone. */
export default function TableTent({ className = '', lang = 'fr', name = 'Chez Fatou' }: { className?: string; lang?: 'fr' | 'en'; name?: string }) {
  const [svg, setSvg] = useState('');
  useEffect(() => {
    let alive = true;
    import('qrcode').then(({ default: QR }) =>
      QR.toString(window.location.origin, { type: 'svg', margin: 0, color: { dark: '#12110F', light: '#0000' } })
    ).then(s => { if (alive) setSvg(s); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  return (
    <div className={'bg-white text-ink-950 rounded-2xl p-4 w-40 shadow-[0_24px_50px_-12px_rgba(0,0,0,0.55)] ' + className}>
      <p className="font-display font-extrabold text-[13px] text-center leading-tight">{name}</p>
      <p className="text-[9px] text-center text-ink-500 mt-0.5">{lang === 'en' ? 'Scan to see the menu' : 'Scannez pour voir le menu'}</p>
      <div className="mt-2.5 aspect-square rounded-lg border-2 border-gold-400 p-2">
        {svg ? <div className="w-full h-full [&>svg]:w-full [&>svg]:h-full" dangerouslySetInnerHTML={{ __html: svg }} /> : <div className="w-full h-full bg-ink-100 rounded animate-pulse" />}
      </div>
      <p className="text-[9px] text-center text-ink-400 mt-2">{lang === 'en' ? 'OUTAM digital menu' : 'Menu digital OUTAM'}</p>
    </div>
  );
}
