'use client';
import { Fragment, useEffect, useState, useRef, useCallback, type CSSProperties } from 'react';
import { supabase } from '@/lib/supabase';
import { useParams } from 'next/navigation';
import { renderListImage, downloadCanvas } from '@/lib/share-image';
import { hasFullAccess } from '@/lib/plans';

// Clés du panier : 'd<id>' pour un plat de la carte, 's<id>' pour un plat du jour
// qui n'existe pas dans la carte (évite les collisions d'id entre les deux tables).
type CartKey = string;

export default function MenuPage() {
  const params = useParams();
  const slug = params.slug as string;
  const [restaurant, setRestaurant] = useState<any>(null);
  const [categories, setCategories] = useState<any[]>([]);
  const [dishes, setDishes] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [selectedDish, setSelectedDish] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [cart, setCart] = useState<Record<CartKey, number>>({});
  const [showCart, setShowCart] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [dark, setDark] = useState(false);
  const [dailySpecials, setDailySpecials] = useState<any[]>([]);
  const [ads, setAds] = useState<any[]>([]);
  const [adImages, setAdImages] = useState<any[]>([]);
  const [grid, setGrid] = useState(true);
  const [tableNum, setTableNum] = useState('');
  const [activeSec, setActiveSec] = useState<string>('');
  const [bump, setBump] = useState(0);
  const cartRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const chipsRef = useRef<HTMLDivElement>(null);
  const lockSpy = useRef(0);

  useEffect(() => { loadMenu(); }, [slug]);

  useEffect(() => {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
    const off = () => setIsOffline(true);
    const on = () => setIsOffline(false);
    window.addEventListener('offline', off);
    window.addEventListener('online', on);
    setIsOffline(!navigator.onLine);
    return () => { window.removeEventListener('offline', off); window.removeEventListener('online', on); };
  }, []);

  async function loadMenu() {
    const { data: r } = await supabase.from('restaurants').select('*').eq('slug', slug).single();
    if (!r) { setNotFound(true); setLoading(false); return; }
    setRestaurant(r);
    supabase.from('menu_scans').insert({ restaurant_id: r.id, user_agent: navigator.userAgent || '' }).then(() => {});
    const today = new Date().toISOString().split('T')[0];
    // Tout est chargé en parallèle : beaucoup plus rapide sur réseau mobile.
    const [catsRes, dishRes, specRes, adsRes] = await Promise.all([
      supabase.from('categories').select('*').eq('restaurant_id', r.id).eq('is_active', true).is('deleted_at', null).order('sort_order'),
      supabase.from('dishes').select('*').eq('restaurant_id', r.id).eq('is_available', true).is('deleted_at', null).order('sort_order'),
      supabase.from('daily_specials').select('*').eq('restaurant_id', r.id).eq('valid_date', today).eq('is_active', true),
      supabase.from('ads').select('*').eq('is_active', true).order('priority', { ascending: false }),
    ]);
    setCategories(catsRes.data || []);
    setDishes(dishRes.data || []);
    setDailySpecials(specRes.data || []);
    const validAds = (adsRes.data || []).filter((a: any) => !a.expires_at || new Date(a.expires_at) >= new Date());
    setAds(validAds);
    setLoading(false);
    if (validAds.length > 0) {
      const { data: imgs } = await supabase.from('ad_images').select('*').order('sort_order');
      setAdImages(imgs || []);
      for (const ad of validAds) { supabase.from('ad_impressions').insert({ ad_id: ad.id, restaurant_id: r.id }).then(() => {}); }
    }
  }

  function isPro(d: any) { return d.promo_price && (!d.promo_expires_at || new Date(d.promo_expires_at) > new Date()); }
  function getP(d: any) { return isPro(d) ? d.promo_price : d.price; }
  function keyOf(d: any): CartKey {
    if (d._special) {
      const same = dishes.find(x => x.name === d.name);
      return same ? 'd' + same.id : 's' + d.id;
    }
    return 'd' + d.id;
  }
  function addC(k: CartKey) {
    setCart(p => ({ ...p, [k]: (p[k] || 0) + 1 }));
    setBump(b => b + 1);
    try { navigator.vibrate?.(12); } catch {}
  }
  function remC(k: CartKey) { setCart(p => { const n = { ...p }; if (n[k] > 1) n[k]--; else delete n[k]; return n; }); }
  function clrC() { setCart({}); setShowCart(false); }

  const cItems = Object.entries(cart).map(([k, q]) => {
    const id = parseInt(k.slice(1));
    const d = k[0] === 's' ? dailySpecials.find(x => x.id === id) : dishes.find(x => x.id === id);
    return d ? { ...d, key: k, qty: q, sub: getP(d) * q } : null;
  }).filter(Boolean) as any[];
  const cTotal = cItems.reduce((s: number, i: any) => s + i.sub, 0);
  const cCount = Object.values(cart).reduce((s, q) => s + q, 0);

  const fmt = (n: number) => Number(n || 0).toLocaleString('fr-FR').replace(/ | /g, ' ');
  function pct(d: any) { return d.price > 0 ? Math.round((1 - d.promo_price / d.price) * 100) : 0; }
  function promoLeft(d: any) {
    if (!d.promo_expires_at) return '';
    const ms = new Date(d.promo_expires_at).getTime() - Date.now();
    const h = Math.floor(ms / 3600000);
    if (h < 1) return 'Derniers instants';
    if (h < 24) return 'Plus que ' + h + ' h';
    const j = Math.ceil(h / 24);
    return j <= 7 ? 'Plus que ' + j + ' j' : 'Jusqu\'au ' + new Date(d.promo_expires_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  }
  function menuUrl() { return typeof window !== 'undefined' ? window.location.origin + '/menu/' + slug : ''; }
  function fileName(kind: string) { return kind + '-' + (restaurant?.name || 'resto').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase() + '.png'; }
  function nowLabel() { const n = new Date(); return n.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) + ' · ' + n.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); }

  // Image PNG de la commande (icône de téléchargement dans « Ma commande »).
  async function downloadImage() {
    setDownloading(true);
    try {
      const c = renderListImage({
        title: restaurant?.name || '', subtitle: nowLabel(), badge: tableNum ? 'Table ' + tableNum : 'Ma commande',
        color: '#1A1917',
        footer: 'Menu créé avec Outam · ' + menuUrl().replace(/^https?:\/\//, ''),
        sections: [{ rows: cItems.map((i: any) => ({ left: i.qty + 'x  ' + i.name, right: fmt(i.sub) + ' F' })) }],
        totalLabel: 'Total', totalValue: fmt(cTotal) + ' FCFA',
      });
      await downloadCanvas(c, fileName('commande'));
    } finally {
      setDownloading(false);
    }
  }

  // ----- Sections et onglets collés en haut -----
  const q = search.trim().toLowerCase();
  const filt = q ? dishes.filter(d => d.name.toLowerCase().includes(q) || (d.description || '').toLowerCase().includes(q)) : dishes;
  const promoDishes = dishes.filter(isPro).sort((a, b) => pct(b) - pct(a));
  const grp: Record<number, any[]> = {};
  filt.forEach(d => { if (!grp[d.category_id]) grp[d.category_id] = []; grp[d.category_id].push(d); });
  const shownCats = categories.filter(c => grp[c.id]?.length);
  const showSpecials = dailySpecials.length > 0 && !q;
  const showPromos = promoDishes.length > 0 && !q;
  const sections: { id: string; label: string }[] = [
    ...(showSpecials ? [{ id: 'sec-jour', label: 'Menu du jour' }] : []),
    ...(showPromos ? [{ id: 'sec-promos', label: 'Promos' }] : []),
    ...shownCats.map(c => ({ id: 'sec-' + c.id, label: c.name })),
  ];
  const secKey = sections.map(s => s.id).join('|');

  const barH = () => (barRef.current?.offsetHeight || 56);

  const spy = useCallback(() => {
    if (Date.now() < lockSpy.current) return;
    const ids = secKey ? secKey.split('|') : [];
    let cur = ids[0] || '';
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el && el.getBoundingClientRect().top - barH() - 24 <= 0) cur = id;
    }
    setActiveSec(cur);
  }, [secKey]);

  useEffect(() => {
    let raf = 0;
    const onScroll = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(spy); };
    window.addEventListener('scroll', onScroll, { passive: true });
    spy();
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf); };
  }, [spy]);

  // Garde l'onglet actif visible dans la barre des catégories.
  useEffect(() => {
    const box = chipsRef.current;
    const chip = box?.querySelector('[data-sec="' + activeSec + '"]') as HTMLElement | null;
    if (box && chip) box.scrollTo({ left: chip.offsetLeft - box.offsetWidth / 2 + chip.offsetWidth / 2, behavior: 'smooth' });
  }, [activeSec]);

  function goTo(id: string) {
    const el = document.getElementById(id);
    if (!el) return;
    setActiveSec(id);
    lockSpy.current = Date.now() + 800;
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - barH() - 8, behavior: 'smooth' });
  }

  // Couleurs : noir et blanc uniquement, pour un contraste maximal (pas de couleur choisie par le restaurant).
  const G = dark ? '#FFFFFF' : '#111111';
  const GText = dark ? '#000000' : '#FFFFFF';
  const isPremium = hasFullAccess(restaurant); // abonné ou en essai gratuit
  const BG = dark ? '#000000' : '#FAFAF8';
  const TX = dark ? '#FFFFFF' : '#111111';
  const TX2 = dark ? 'rgba(255,255,255,0.78)' : '#4B5563';
  const TX3 = dark ? 'rgba(255,255,255,0.62)' : '#6B7280';
  const CARD = dark ? '#121212' : '#FFFFFF';
  const CARDB = dark ? 'rgba(255,255,255,0.16)' : '#E5E7EB';
  const IMGBG = dark ? '#1C1C1C' : '#F3F4F6';
  const MODAL = dark ? '#121212' : '#FFFFFF';
  const INPUTBG = dark ? '#121212' : '#FFFFFF';
  const INPUTB = dark ? 'rgba(255,255,255,0.22)' : '#D1D5DB';
  const BTNBG = dark ? 'rgba(255,255,255,0.14)' : '#F3F4F6';
  const BTNC = dark ? '#FFFFFF' : '#111111';
  const PRC = TX;
  // Promos : rouge foncé lisible en mode clair, blanc sur noir en mode sombre.
  const RED = dark ? '#FFFFFF' : '#BE123C';
  const REDT = dark ? '#000000' : '#FFFFFF';
  const AMB = dark ? '#FFFFFF' : '#92400E';
  const FONT = "'Inter',sans-serif";
  const TITLE = "'Montserrat',sans-serif";

  if (loading) return <MenuSkeleton />;

  if (notFound) return (
    <div style={{ minHeight: '100vh', background: '#FAFAF8', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#1A1917', textAlign: 'center', padding: 32 }}>
      <div><div style={{ fontSize: 48, marginBottom: 16 }}>😕</div><p style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>Restaurant introuvable</p><p style={{ color: '#6B7280', fontSize: 14 }}>Vérifiez le lien ou le QR code</p></div>
    </div>
  );

  // Bouton + ou sélecteur − n + selon la quantité déjà commandée.
  function Qty({ k, size = 34, solid = true }: { k: CartKey; size?: number; solid?: boolean }) {
    const n = cart[k] || 0;
    if (n === 0) return (
      <button aria-label="Ajouter" onClick={(e) => { e.stopPropagation(); addC(k); }} style={{ width: size, height: size, borderRadius: '50%', border: 'none', cursor: 'pointer', background: solid ? G : MODAL, color: solid ? GText : TX, fontSize: size * 0.55, fontWeight: 700, lineHeight: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 8px rgba(0,0,0,0.15)', flexShrink: 0 }}>+</button>
    );
    const b: CSSProperties = { width: size - 6, height: size - 6, borderRadius: '50%', border: 'none', cursor: 'pointer', fontSize: 16, fontWeight: 700, lineHeight: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' };
    return (
      <div onClick={e => e.stopPropagation()} style={{ display: 'flex', alignItems: 'center', gap: 4, padding: 3, borderRadius: 50, background: MODAL, border: '1px solid ' + CARDB, boxShadow: '0 2px 8px rgba(0,0,0,0.12)', flexShrink: 0 }}>
        <button aria-label="Retirer" onClick={() => remC(k)} style={{ ...b, background: BTNBG, color: BTNC }}>−</button>
        <span style={{ minWidth: 18, textAlign: 'center', fontWeight: 800, fontSize: 14, color: TX }}>{n}</span>
        <button aria-label="Ajouter" onClick={() => addC(k)} style={{ ...b, background: G, color: GText }}>+</button>
      </div>
    );
  }

  function Price({ d, size = 15 }: { d: any; size?: number }) {
    return isPro(d) ? (
      <span style={{ display: 'inline-flex', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
        <span style={{ color: RED, fontWeight: 800, fontSize: size }}>{fmt(d.promo_price)} F</span>
        <span style={{ color: TX3, fontSize: size - 3, textDecoration: 'line-through' }}>{fmt(d.price)}</span>
      </span>
    ) : <span style={{ color: PRC, fontWeight: 700, fontSize: size }}>{fmt(d.price)} F</span>;
  }

  function Badge({ d, big }: { d: any; big?: boolean }) {
    if (!isPro(d)) return null;
    return <span style={{ background: RED, color: REDT, fontWeight: 800, fontSize: big ? 13 : 11, padding: big ? '4px 8px' : '2px 6px', borderRadius: 6 }}>-{pct(d)}%</span>;
  }

  // Ligne compacte : texte à gauche, photo (si elle existe) à droite.
  function Row({ d }: { d: any }) {
    const k = keyOf(d);
    return (
      <div onClick={() => setSelectedDish(d)} style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '14px 0', borderBottom: '1px solid ' + CARDB, cursor: 'pointer' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
            <h3 style={{ fontWeight: 600, fontSize: 15, lineHeight: 1.3 }}>{d.name}</h3>
            {!d.image_url && Badge({ d: d })}
          </div>
          {d.description && <p className="lc2" style={{ color: TX2, fontSize: 13, lineHeight: 1.45 }}>{d.description}</p>}
          <div style={{ marginTop: 6 }}>{Price({ d: d })}</div>
        </div>
        {d.image_url ? (
          <div style={{ position: 'relative', flexShrink: 0, width: 96, height: 96, marginBottom: 6 }}>
            <img src={d.image_url} alt="" loading="lazy" style={{ width: 96, height: 96, borderRadius: 14, objectFit: 'cover', display: 'block', background: IMGBG }} />
            {isPro(d) && <span style={{ position: 'absolute', top: 6, left: 6 }}>{Badge({ d: d })}</span>}
            <div style={{ position: 'absolute', right: -4, bottom: -8 }}>{Qty({ k: k, size: 32 })}</div>
          </div>
        ) : Qty({ k: k })}
      </div>
    );
  }

  // Carte visuelle (vue grille), uniquement pour les plats avec photo.
  function Card({ d }: { d: any }) {
    const k = keyOf(d);
    return (
      <div onClick={() => setSelectedDish(d)} style={{ background: CARD, border: '1px solid ' + (cart[k] ? G : CARDB), borderRadius: 16, overflow: 'hidden', cursor: 'pointer', display: 'flex', flexDirection: 'column' }}>
        <div style={{ position: 'relative' }}>
          <img src={d.image_url} alt="" loading="lazy" style={{ width: '100%', aspectRatio: '1 / 0.85', objectFit: 'cover', display: 'block', background: IMGBG }} />
          {isPro(d) && <span style={{ position: 'absolute', top: 8, left: 8 }}>{Badge({ d: d, big: true })}</span>}
        </div>
        <div style={{ padding: '10px 10px 12px', display: 'flex', flexDirection: 'column', flex: 1 }}>
          <h3 className="lc2" style={{ fontWeight: 600, fontSize: 14, lineHeight: 1.3, marginBottom: 8 }}>{d.name}</h3>
          <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
            {Price({ d: d, size: 14 })}
            {Qty({ k: k, size: 30 })}
          </div>
        </div>
      </div>
    );
  }

  function SecTitle({ children, color }: { children: any; color?: string }) {
    return (
      <div style={{ marginBottom: 6 }}>
        <h2 style={{ fontFamily: TITLE, fontSize: 19, fontWeight: 800, color: color || TX }}>{children}</h2>
        <div style={{ width: 28, height: 3, borderRadius: 2, background: G, marginTop: 6 }} />
      </div>
    );
  }

  const iconBtn: CSSProperties = { width: 38, height: 38, borderRadius: 12, border: '1px solid ' + INPUTB, background: INPUTBG, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, color: TX };

  return (
    <div style={{ minHeight: '100vh', background: BG, color: TX, fontFamily: FONT, transition: 'background 0.3s, color 0.3s', paddingBottom: 110 }}>
      <style>{`
        @keyframes fadeUp{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:translateY(0)}}
        @keyframes barIn{from{opacity:0;transform:translateY(100%)}to{opacity:1;transform:translateY(0)}}
        @keyframes bump{0%{transform:scale(1)}40%{transform:scale(1.04)}100%{transform:scale(1)}}
        @keyframes shine{0%{transform:translateX(-120%) skewX(-20deg)}60%,100%{transform:translateX(320%) skewX(-20deg)}}
        .noscroll::-webkit-scrollbar{display:none}
        .lc2{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
        .lc1{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      `}</style>

      {isOffline && <div style={{ background: '#92400E', textAlign: 'center', padding: 8, fontSize: 13, fontWeight: 500, color: '#fff' }}>Mode hors-ligne</div>}

      {/* En-tête compact : logo + nom, et les réglages d'affichage */}
      <header style={{ maxWidth: 500, margin: '0 auto', padding: '16px 16px 12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {restaurant?.logo_url
            ? <img src={restaurant.logo_url} alt="" style={{ width: 46, height: 46, borderRadius: 14, objectFit: 'cover', flexShrink: 0, border: '1px solid ' + CARDB }} />
            : <div style={{ width: 46, height: 46, borderRadius: 14, background: G, color: GText, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: TITLE, fontWeight: 800, fontSize: 20, flexShrink: 0 }}>{(restaurant?.name || '?').trim().charAt(0).toUpperCase()}</div>}
          <div style={{ flex: 1, minWidth: 0 }}>
            <h1 className="lc1" style={{ fontFamily: TITLE, fontSize: 20, fontWeight: 800, lineHeight: 1.2 }}>{restaurant?.name}</h1>
            {restaurant?.description && <p className="lc1" style={{ color: TX2, fontSize: 13, marginTop: 2 }}>{restaurant.description}</p>}
          </div>
          <button aria-label={grid ? 'Afficher en liste' : 'Afficher en grille'} onClick={() => setGrid(!grid)} style={iconBtn}>
            {grid ? <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>
              : <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/></svg>}
          </button>
          <button aria-label={dark ? 'Mode clair' : 'Mode sombre'} onClick={() => setDark(!dark)} style={iconBtn}>{dark
            ? <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
            : <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>}</button>
        </div>

        <div style={{ marginTop: 14, background: INPUTBG, border: '1px solid ' + INPUTB, borderRadius: 14, display: 'flex', alignItems: 'center', paddingLeft: 12 }}>
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke={TX3} strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
          <input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher un plat..." style={{ flex: 1, minWidth: 0, background: 'transparent', border: 'none', outline: 'none', color: TX, fontSize: 16, padding: '11px 10px', fontFamily: FONT }} />
          {search && <button aria-label="Effacer" onClick={() => setSearch('')} style={{ background: 'transparent', border: 'none', color: TX3, padding: '0 14px', cursor: 'pointer', fontSize: 15 }}>✕</button>}
        </div>
      </header>

      {/* Onglets des catégories, collés en haut pendant le défilement */}
      {sections.length > 1 && (
        <div ref={barRef} style={{ position: 'sticky', top: 0, zIndex: 30, background: BG, borderBottom: '1px solid ' + CARDB, boxShadow: '0 6px 12px -10px rgba(0,0,0,0.25)', transition: 'background 0.3s' }}>
          <div ref={chipsRef} className="noscroll" style={{ maxWidth: 500, margin: '0 auto', display: 'flex', gap: 8, overflowX: 'auto', padding: '10px 16px', scrollbarWidth: 'none' as any }}>
            {sections.map(s => {
              const on = activeSec === s.id;
              const promo = s.id === 'sec-promos';
              return (
                <button key={s.id} data-sec={s.id} onClick={() => goTo(s.id)} style={{ padding: '8px 16px', borderRadius: 50, fontSize: 14, fontWeight: on ? 700 : 600, cursor: 'pointer', whiteSpace: 'nowrap', fontFamily: FONT, flexShrink: 0, transition: 'all 0.2s',
                  border: '1px solid ' + (on ? (promo ? RED : G) : CARDB),
                  background: on ? (promo ? RED : G) : CARD,
                  color: on ? (promo ? REDT : GText) : (promo ? RED : TX2) }}>{s.label}</button>
              );
            })}
          </div>
        </div>
      )}

      <main style={{ maxWidth: 500, margin: '0 auto', padding: '0 16px' }}>
        {/* Menu du jour : en premier */}
        {showSpecials && (
          <section id="sec-jour" style={{ paddingTop: 18 }}>
            <div style={{ background: dark ? '#121212' : 'linear-gradient(135deg, #FEF3C7, #FFFBEB)', border: '1px solid ' + (dark ? 'rgba(255,255,255,0.3)' : '#FCD34D'), borderRadius: 18, padding: 14 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
                <h2 style={{ fontFamily: TITLE, fontSize: 18, fontWeight: 800, color: AMB }}>⭐ Menu du jour</h2>
                <span style={{ fontSize: 12, color: AMB, fontWeight: 600, textTransform: 'capitalize' }}>{new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {dailySpecials.map((sp: any) => {
                  const d = { ...sp, _special: true, promo_price: null, promo_expires_at: null, image_url: sp.image_url || '' };
                  return (
                    <div key={sp.id} onClick={() => setSelectedDish(d)} style={{ background: dark ? '#000' : '#fff', borderRadius: 14, padding: 10, display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer' }}>
                      {sp.image_url ? <img src={sp.image_url} alt="" style={{ width: 60, height: 60, borderRadius: 12, objectFit: 'cover', flexShrink: 0 }} /> : null}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ fontWeight: 700, fontSize: 15 }}>{sp.name}</p>
                        {sp.description && <p className="lc2" style={{ fontSize: 12, color: TX2, marginTop: 2 }}>{sp.description}</p>}
                        <p style={{ fontWeight: 800, fontSize: 15, color: AMB, marginTop: 4 }}>{fmt(sp.price)} F</p>
                      </div>
                      {Qty({ k: keyOf(d) })}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* Promos du moment */}
        {showPromos && (
          <section id="sec-promos" style={{ paddingTop: 22 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28, borderRadius: 9, background: RED, color: REDT, fontSize: 15, fontWeight: 800 }}>%</span>
              <h2 style={{ fontFamily: TITLE, fontSize: 19, fontWeight: 800 }}>Promos du moment</h2>
            </div>
            <div className="noscroll" style={{ display: 'flex', gap: 12, overflowX: 'auto', margin: '0 -16px', padding: '0 16px 8px', scrollSnapType: 'x mandatory', scrollbarWidth: 'none' as any }}>
              {promoDishes.map((d: any) => {
                const left = promoLeft(d);
                return (
                  <div key={d.id} onClick={() => setSelectedDish(d)} style={{ flex: promoDishes.length === 1 ? '0 0 100%' : '0 0 74%', scrollSnapAlign: 'start', borderRadius: 18, overflow: 'hidden', cursor: 'pointer', background: CARD, border: '1.5px solid ' + RED }}>
                    <div style={{ position: 'relative', height: 140, background: IMGBG, overflow: 'hidden' }}>
                      {d.image_url ? <img src={d.image_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} /> : <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 40, background: dark ? '#1C1C1C' : '#FFF1F3' }}>🔥</div>}
                      <div style={{ position: 'absolute', top: 0, bottom: 0, width: '30%', background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.3), transparent)', animation: 'shine 3.2s ease-in-out infinite' }} />
                      <div style={{ position: 'absolute', top: 10, left: 10, background: RED, color: REDT, fontWeight: 900, fontSize: 20, padding: '5px 10px', borderRadius: 10, fontFamily: TITLE }}>-{pct(d)}%</div>
                      {left && <div style={{ position: 'absolute', bottom: 10, left: 10, background: 'rgba(0,0,0,0.7)', color: '#fff', fontSize: 11, fontWeight: 600, padding: '4px 10px', borderRadius: 20 }}>⏱ {left}</div>}
                    </div>
                    <div style={{ padding: '10px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                      <div style={{ minWidth: 0 }}>
                        <p className="lc1" style={{ fontWeight: 700, fontSize: 15 }}>{d.name}</p>
                        <div style={{ marginTop: 2 }}>{Price({ d: d, size: 17 })}</div>
                      </div>
                      {Qty({ k: keyOf(d) })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* La carte, catégorie par catégorie */}
        {shownCats.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '60px 0', color: TX3 }}><div style={{ fontSize: 32, marginBottom: 8 }}>🔍</div><p>Aucun plat trouvé</p></div>
        ) : shownCats.map(cat => {
          const list = grp[cat.id];
          const withImg = grid ? list.filter(d => d.image_url) : [];
          const rows = grid ? list.filter(d => !d.image_url) : list;
          return (
            <section key={cat.id} id={'sec-' + cat.id} style={{ paddingTop: 26 }}>
              {SecTitle({ children: cat.name })}
              {withImg.length > 0 && (
                <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', marginTop: 12, marginBottom: rows.length ? 4 : 0 }}>
                  {withImg.map(d => <Fragment key={d.id}>{Card({ d: d })}</Fragment>)}
                </div>
              )}
              {rows.map(d => <Fragment key={d.id}>{Row({ d: d })}</Fragment>)}
            </section>
          );
        })}
      </main>

      {/* Publicités : seulement pour l'offre gratuite */}
      {(!isPremium || restaurant?.show_ads) && ads.length > 0 && (
        <div style={{ width: '100%', maxWidth: 500, margin: '28px auto 0', padding: '0 16px', boxSizing: 'border-box' }}>
          <div style={{ display: 'flex', overflowX: 'auto', gap: 10, scrollbarWidth: 'none', scrollSnapType: 'x mandatory', paddingBottom: 4, width: '100%' }}>
          {ads.map(ad => {
            const imgs = adImages.filter(i => i.ad_id === ad.id);
            return (
              <div key={ad.id} style={{ background: CARD, border: '1px solid ' + CARDB, borderRadius: 14, overflow: 'hidden', flex: '0 0 100%', width: '100%', minWidth: 0, boxSizing: 'border-box', scrollSnapAlign: 'start' }}>
                {imgs.length > 0 && <AdMedia urls={imgs.map(i => i.image_url)} dark={dark} slideMs={ad.slide_seconds > 0 ? ad.slide_seconds * 1000 : AD_SLIDE_MS} />}
                <div style={{ padding: '12px 14px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                    <span style={{ fontSize: 9, padding: '1px 6px', borderRadius: 4, background: BTNBG, color: TX3 }}>Sponsorisé</span>
                  </div>
                  <p style={{ fontWeight: 600, fontSize: 14, marginBottom: 2, overflowWrap: 'anywhere' }}>{ad.title}</p>
                  {ad.description && <p style={{ fontSize: 12, color: TX2, lineHeight: 1.5, overflowWrap: 'anywhere' }}>{ad.description}</p>}
                  <p style={{ fontSize: 11, color: TX3, marginTop: 4 }}>{ad.advertiser_name}</p>
                </div>
              </div>
            );
          })}
          </div>
        </div>
      )}

      {(!isPremium || !restaurant?.hide_branding) && <div style={{ textAlign: 'center', padding: '28px 0 8px', fontSize: 11, color: TX3 }}>Menu créé avec <a href="/" style={{ color: TX2, fontWeight: 600, textDecoration: 'none' }}>Outam</a></div>}

      {/* Barre « Voir ma commande » */}
      {cCount > 0 && !showCart && !selectedDish && (
        <div style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 47, padding: '10px 16px calc(12px + env(safe-area-inset-bottom))', background: dark ? 'linear-gradient(transparent, rgba(10,10,10,0.9) 35%)' : 'linear-gradient(transparent, rgba(250,250,248,0.95) 35%)', animation: 'barIn 0.25s ease' }}>
          <button key={bump} onClick={() => setShowCart(true)} style={{ width: '100%', maxWidth: 468, margin: '0 auto', display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderRadius: 16, border: 'none', cursor: 'pointer', background: G, color: GText, fontFamily: FONT, boxShadow: '0 8px 24px rgba(0,0,0,0.22)', animation: 'bump 0.3s ease' }}>
            <span style={{ minWidth: 28, height: 28, padding: '0 8px', borderRadius: 14, background: GText, color: G, fontSize: 14, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{cCount}</span>
            <span style={{ flex: 1, textAlign: 'left', fontWeight: 700, fontSize: 15 }}>Voir ma commande</span>
            <span style={{ fontWeight: 800, fontSize: 15 }}>{fmt(cTotal)} F</span>
          </button>
        </div>
      )}

      {/* Détail d'un plat */}
      {selectedDish && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }} onClick={() => setSelectedDish(null)}>
          <div style={{ background: MODAL, borderRadius: '24px 24px 0 0', width: '100%', maxWidth: 500, maxHeight: '88vh', overflowY: 'auto', animation: 'fadeUp 0.3s ease', position: 'relative' }} onClick={(e: any) => e.stopPropagation()}>
            <button aria-label="Fermer" onClick={() => setSelectedDish(null)} style={{ position: 'absolute', top: 12, right: 12, zIndex: 2, width: 36, height: 36, borderRadius: '50%', background: selectedDish.image_url ? 'rgba(0,0,0,0.5)' : BTNBG, border: 'none', color: selectedDish.image_url ? '#fff' : TX2, cursor: 'pointer', fontSize: 16 }}>✕</button>
            {selectedDish.image_url && <img src={selectedDish.image_url} alt="" style={{ width: '100%', maxHeight: 300, objectFit: 'cover', display: 'block', background: IMGBG }} />}
            <div style={{ padding: '20px 20px calc(20px + env(safe-area-inset-bottom))' }}>
              <h2 style={{ fontFamily: TITLE, fontSize: 22, fontWeight: 800, marginBottom: 8, paddingRight: selectedDish.image_url ? 0 : 40 }}>{selectedDish.name}</h2>
              {isPro(selectedDish) ? (
                <div style={{ marginBottom: 14, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <span style={{ color: RED, fontWeight: 800, fontSize: 24 }}>{fmt(selectedDish.promo_price)} FCFA</span>
                  <span style={{ color: TX3, textDecoration: 'line-through', fontSize: 14 }}>{fmt(selectedDish.price)}</span>
                  {Badge({ d: selectedDish, big: true })}
                  {selectedDish.promo_expires_at && <p style={{ width: '100%', color: RED, fontSize: 12, fontWeight: 600 }}>⏱ {promoLeft(selectedDish)}</p>}
                </div>
              ) : (
                <p style={{ color: PRC, fontWeight: 800, fontSize: 24, marginBottom: 14 }}>{fmt(selectedDish.price)} FCFA</p>
              )}
              {selectedDish.description && <p style={{ color: TX2, fontSize: 15, lineHeight: 1.65, marginBottom: 20 }}>{selectedDish.description}</p>}
              <button onClick={() => { addC(keyOf(selectedDish)); setSelectedDish(null); }} style={{ width: '100%', padding: 15, borderRadius: 14, background: G, color: GText, fontWeight: 700, fontSize: 15, border: 'none', cursor: 'pointer', fontFamily: FONT }}>
                Ajouter à ma commande · {fmt(getP(selectedDish))} F
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Ma commande */}
      {showCart && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }} onClick={() => setShowCart(false)}>
          <div ref={cartRef} style={{ background: MODAL, borderRadius: '24px 24px 0 0', width: '100%', maxWidth: 500, maxHeight: '88vh', overflowY: 'auto', animation: 'fadeUp 0.3s ease' }} onClick={(e: any) => e.stopPropagation()}>
            <div style={{ padding: '20px 20px calc(20px + env(safe-area-inset-bottom))' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                <h2 style={{ fontFamily: TITLE, fontSize: 20, fontWeight: 800, flex: 1 }}>Ma commande</h2>
                {cItems.length > 0 && (
                  <button aria-label="Télécharger ma commande en image" title="Télécharger ma commande en image" onClick={downloadImage} disabled={downloading} style={{ width: 38, height: 38, borderRadius: '50%', background: G, border: 'none', color: GText, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: downloading ? 0.6 : 1 }}>
                    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>
                  </button>
                )}
                <button aria-label="Fermer" onClick={() => setShowCart(false)} style={{ width: 38, height: 38, borderRadius: '50%', background: BTNBG, border: 'none', color: TX2, cursor: 'pointer', fontSize: 16 }}>✕</button>
              </div>
              {cItems.length === 0 ? (
                <p style={{ textAlign: 'center', color: TX3, padding: '40px 0' }}>Votre commande est vide</p>
              ) : (<>
                <div style={{ display: 'flex', flexDirection: 'column', marginBottom: 8 }}>
                  {cItems.map((item: any) => (
                    <div key={item.key} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0', borderBottom: '1px solid ' + CARDB }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ fontWeight: 600, fontSize: 15 }}>{item.name}</p>
                        <p style={{ fontSize: 13, color: TX3, marginTop: 2 }}>{fmt(getP(item))} F × {item.qty} = <b style={{ color: TX }}>{fmt(item.sub)} F</b></p>
                      </div>
                      {Qty({ k: item.key, size: 34 })}
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 0', marginBottom: 12 }}>
                  <span style={{ fontWeight: 700, fontSize: 17 }}>Total</span>
                  <span style={{ fontWeight: 800, fontSize: 22 }}>{fmt(cTotal)} FCFA</span>
                </div>
                {restaurant?.show_table_number && (
                  <div style={{ marginBottom: 14, padding: 14, borderRadius: 14, background: dark ? 'rgba(255,255,255,0.04)' : '#F9FAFB', border: '1px solid ' + CARDB }}>
                    <p style={{ fontSize: 13, fontWeight: 600, color: TX2, marginBottom: 8 }}>Numéro de table (facultatif)</p>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {['1','2','3','4','5','6','7','8','9','10'].map(n => (
                        <button key={n} onClick={() => setTableNum(tableNum === n ? '' : n)} style={{ width: 40, height: 40, borderRadius: 10, border: tableNum === n ? '2px solid ' + G : '1px solid ' + CARDB, background: tableNum === n ? G : 'transparent', color: tableNum === n ? GText : TX, fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>{n}</button>
                      ))}
                      <input type="text" inputMode="numeric" value={!['1','2','3','4','5','6','7','8','9','10'].includes(tableNum) ? tableNum : ''} onChange={e => setTableNum(e.target.value)} placeholder="Autre" style={{ width: 70, height: 40, borderRadius: 10, border: '1px solid ' + CARDB, background: 'transparent', color: TX, fontSize: 16, textAlign: 'center', outline: 'none', fontFamily: FONT }} />
                    </div>
                  </div>
                )}
                <p style={{ fontSize: 13, color: TX2, textAlign: 'center', marginBottom: 12 }}>Montrez cet écran au serveur pour passer votre commande.</p>
                <button onClick={clrC} style={{ width: '100%', padding: 12, borderRadius: 14, background: 'transparent', color: TX3, fontWeight: 500, fontSize: 13, border: '1px solid ' + CARDB, cursor: 'pointer', fontFamily: FONT }}>Vider ma commande</button>
              </>)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Écran de chargement : silhouette de la page plutôt qu'un écran noir.
function MenuSkeleton() {
  const s = (w: number | string, h: number, r = 10, extra: CSSProperties = {}): CSSProperties => ({ width: w, height: h, borderRadius: r, background: 'linear-gradient(90deg,#EEEDEA 25%,#F6F5F2 50%,#EEEDEA 75%)', backgroundSize: '200% 100%', animation: 'sk 1.2s linear infinite', ...extra });
  return (
    <div style={{ minHeight: '100vh', background: '#FAFAF8' }}>
      <style>{`@keyframes sk{from{background-position:200% 0}to{background-position:-200% 0}}`}</style>
      <div style={{ maxWidth: 500, margin: '0 auto', padding: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={s(46, 46, 14)} />
          <div style={{ flex: 1 }}><div style={s('60%', 18, 6)} /><div style={s('40%', 12, 6, { marginTop: 8 })} /></div>
        </div>
        <div style={s('100%', 44, 14, { marginTop: 14 })} />
        <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>{[70, 90, 80, 70].map((w, i) => <div key={i} style={s(w, 34, 20)} />)}</div>
        <div style={s('100%', 120, 18, { marginTop: 18 })} />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 22 }}>{[0, 1, 2, 3].map(i => <div key={i} style={s('100%', 180, 16)} />)}</div>
      </div>
    </div>
  );
}

// Media d'une publicite : cadre pleine largeur au format 16:9, image entiere (sans coupe)
// sur un fond flou de la meme image. Plusieurs images => defilement automatique
// selon le delai regle par l'admin (colonne ads.slide_seconds), 2 s par defaut.
const AD_SLIDE_MS = 2000;

function isVideoUrl(url: string) {
  return /\.(mp4|webm)(\?.*)?$/i.test(url);
}

function AdMedia({ urls, dark, slideMs = AD_SLIDE_MS }: { urls: string[]; dark: boolean; slideMs?: number }) {
  const [idx, setIdx] = useState(0);
  const count = urls.length;

  useEffect(() => {
    if (count < 2) return;
    const timer = setInterval(() => setIdx(p => (p + 1) % count), slideMs);
    return () => clearInterval(timer);
  }, [count, idx, slideMs]);

  const frame: CSSProperties = { position: 'relative', width: '100%', aspectRatio: '16 / 9', overflow: 'hidden', background: dark ? '#111' : '#F3F4F6' };

  if (isVideoUrl(urls[0])) {
    return (
      <div style={frame}>
        <video autoPlay muted loop playsInline src={urls[0]} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} />
      </div>
    );
  }

  return (
    <div style={frame}>
      <div style={{ display: 'flex', width: '100%', height: '100%', transition: 'transform 0.5s ease', transform: 'translateX(-' + (idx * 100) + '%)' }}>
        {urls.map((url, i) => (
          <div key={i} style={{ position: 'relative', flex: '0 0 100%', width: '100%', height: '100%', overflow: 'hidden' }}>
            <img src={url} alt="" aria-hidden style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', filter: 'blur(16px)', transform: 'scale(1.15)', opacity: 0.6 }} />
            <img src={url} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} />
          </div>
        ))}
      </div>
      {count > 1 && (
        <div style={{ position: 'absolute', bottom: 8, left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: 4 }}>
          {urls.map((_, i) => (
            <div key={i} onClick={(e) => { e.stopPropagation(); setIdx(i); }} style={{ width: i === idx ? 16 : 6, height: 6, borderRadius: 3, background: i === idx ? '#fff' : 'rgba(255,255,255,0.5)', boxShadow: '0 0 2px rgba(0,0,0,0.4)', transition: 'all 0.3s', cursor: 'pointer' }} />
          ))}
        </div>
      )}
    </div>
  );
}
