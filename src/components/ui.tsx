'use client';
import { useEffect, useState, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon';

/** Fenêtre : feuille qui monte du bas sur mobile, boîte centrée sur ordinateur. */
export function Sheet({ open, onClose, title, subtitle, children, footer, wide = false }: {
  open: boolean; onClose: () => void; title: ReactNode; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode; wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey); };
  }, [open, onClose]);

  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!open || !mounted) return null;
  // Rendu dans <body> : la fenêtre couvre tout l'écran, barre d'onglets comprise
  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-ink-950/50 backdrop-blur-sm animate-fade-in" onClick={onClose} />
      <div className={'relative bg-white w-full rounded-t-3xl sm:rounded-3xl max-h-[92vh] sm:max-h-[85vh] flex flex-col shadow-2xl animate-sheet-up sm:animate-pop-in ' + (wide ? 'sm:max-w-2xl' : 'sm:max-w-lg')}>
        <div className="sm:hidden flex justify-center pt-2.5"><div className="w-10 h-1 rounded-full bg-ink-200" /></div>
        <div className="flex items-start justify-between gap-3 px-5 sm:px-6 pt-3 sm:pt-5 pb-4 border-b border-ink-100">
          <div className="min-w-0">
            <h2 className="font-display font-bold text-lg text-ink-900 leading-tight">{title}</h2>
            {subtitle && <p className="text-sm text-ink-500 mt-0.5">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="btn-icon -mr-2 -mt-1" aria-label="Fermer"><Icon name="x" /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 overscroll-contain">{children}</div>
        {footer && <div className="px-5 sm:px-6 pt-4 border-t border-ink-100 pb-[calc(1rem+env(safe-area-inset-bottom))]">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}

export function Toggle({ on, onChange, label, dark = false }: { on: boolean; onChange: () => void; label?: string; dark?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={!!on}
      aria-label={label}
      onClick={onChange}
      className={'relative w-12 h-7 rounded-full transition-colors flex-shrink-0 ' + (on ? 'bg-emerald-600' : dark ? 'bg-white/15' : 'bg-ink-200')}
    >
      <span className={'absolute top-[3px] w-[22px] h-[22px] rounded-full bg-white shadow transition-all ' + (on ? 'left-[23px]' : 'left-[3px]')} />
    </button>
  );
}

export function StatCard({ label, value, icon, tone = 'ink', hint }: { label: string; value: ReactNode; icon: string; tone?: 'ink' | 'gold' | 'green' | 'blue' | 'violet'; hint?: ReactNode }) {
  const tones = {
    ink: 'bg-ink-100 text-ink-700',
    gold: 'bg-gold-100 text-gold-700',
    green: 'bg-emerald-50 text-emerald-700',
    blue: 'bg-sky-50 text-sky-700',
    violet: 'bg-violet-50 text-violet-700',
  };
  return (
    <div className="panel p-3.5 sm:p-4">
      <div className="flex items-center justify-between gap-2 mb-2 sm:mb-3">
        <span className="text-[12px] font-medium text-ink-500 leading-tight">{label}</span>
        <span className={'w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex-shrink-0 flex items-center justify-center ' + tones[tone]}><Icon name={icon} size={16} /></span>
      </div>
      <div className="font-display text-xl sm:text-2xl font-bold text-ink-900 leading-none">{value}</div>
      {hint && <div className="text-[11px] text-ink-500 mt-1.5">{hint}</div>}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-5">
      <div className="min-w-0">
        <h1 className="font-display text-2xl sm:text-[28px] font-bold text-ink-900 leading-tight">{title}</h1>
        {subtitle && <p className="text-sm text-ink-500 mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
    </div>
  );
}

export function EmptyState({ icon, title, text, action }: { icon: string; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="panel border-dashed px-6 py-10 text-center">
      <div className="w-12 h-12 rounded-2xl bg-ink-50 text-ink-500 flex items-center justify-center mx-auto mb-3"><Icon name={icon} size={22} /></div>
      <p className="font-semibold text-ink-800">{title}</p>
      {text && <p className="text-sm text-ink-500 mt-1 max-w-sm mx-auto">{text}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function Avatar({ src, name, color, size = 44 }: { src?: string; name?: string; color?: string; size?: number }) {
  // Lettre dorée sur fond noir : contraste fort quelle que soit la couleur passée
  void color;
  if (src) return <img src={src} alt="" className="rounded-xl object-cover flex-shrink-0 bg-ink-50" style={{ width: size, height: size }} />;
  return (
    <div className="rounded-xl flex items-center justify-center font-bold flex-shrink-0" style={{ width: size, height: size, background: '#12110F', color: '#E0CD57', fontSize: size * 0.4 }}>
      {(name || '?')[0]?.toUpperCase()}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-4">
      <div className="skeleton h-8 w-48" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{[1, 2, 3, 4].map(i => <div key={i} className="skeleton h-24" />)}</div>
      <div className="skeleton h-40" />
      <div className="skeleton h-24" />
    </div>
  );
}
