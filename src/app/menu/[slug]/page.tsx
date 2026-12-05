'use client';
import { useEffect, useState, useRef, type CSSProperties } from 'react';
import { supabase } from '@/lib/supabase';
import { useParams } from 'next/navigation';
import { renderListImage, downloadCanvas, openWhatsApp } from '@/lib/share-image';

export default function MenuPage() {
  const params = useParams();
  const slug = params.slug as string;
  const [restaurant, setRestaurant] = useState<any>(null);
  const [categories, setCategories] = useState<any[]>([]);
  const [dishes, setDishes] = useState<any[]>([]);
  const [activeCategory, setActiveCategory] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [selectedDish, setSelectedDish] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [cart, setCart] = useState<Record<number, number>>({});
  const [showCart, setShowCart] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [dark, setDark] = useState(false);
  const [dailySpecials, setDailySpecials] = useState<any[]>([]);
  const [ads, setAds] = useState<any[]>([]);
  const [adImages, setAdImages] = useState<any[]>([]);
  const [grid, setGrid] = useState(true);
  const [tableNum, setTableNum] = useState('');
  const [promoOnly, setPromoOnly] = useState(false);
  const [fabOpen, setFabOpen] = useState(false);
  const cartRef = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    const obs = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('vis'); });
    }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });
    document.querySelectorAll('.fi').forEach(el => obs.observe(el));
    return () => obs.disconnect();
  });

  async function loadMenu() {
    const { data: r } = await supabase.from('restaurants').select('*').eq('slug', slug).single();
    if (!r) { setNotFound(true); setLoading(false); return; }
    setRestaurant(r);
    await supabase.from('menu_scans').insert({ restaurant_id: r.id, user_agent: navigator.userAgent || '' });
    const { data: cats } = await supabase.from('categories').select('*').eq('restaurant_id', r.id).eq('is_active', true).is('deleted_at', null).order('sort_order');
    setCategories(cats || []);
    const { data: d } = await supabase.from('dishes').select('*').eq('restaurant_id', r.id).eq('is_available', true).is('deleted_at', null).order('sort_order');
    setDishes(d || []);
    const today = new Date().toISOString().split('T')[0];
    const { data: specials } = await supabase.from('daily_specials').select('*').eq('restaurant_id', r.id).eq('valid_date', today).eq('is_active', true);
    setDailySpecials(specials || []);
    const { data: activeAds } = await supabase.from('ads').select('*').eq('is_active', true).order('priority', { ascending: false });
    const validAds = (activeAds || []).filter(a => !a.expires_at || new Date(a.expires_at) >= new Date());
    setAds(validAds);
    if (validAds.length > 0) {
      const { data: imgs } = await supabase.from('ad_images').select('*').order('sort_order');
      setAdImages(imgs || []);
      for (const ad of validAds) { supabase.from('ad_impressions').insert({ ad_id: ad.id, restaurant_id: r.id }); }
    }
    setLoading(false);
  }

  function isPro(d: any) { return d.promo_price && (!d.promo_expires_at || new Date(d.promo_expires_at) > new Date()); }
  function getP(d: any) { return isPro(d) ? d.promo_price : d.price; }
  function addC(id: number) { setCart(p => ({ ...p, [id]: (p[id] || 0) + 1 })); }
  function remC(id: number) { setCart(p => { const n = { ...p }; if (n[id] > 1) n[id]--; else delete n[id]; return n; }); }
  function clrC() { setCart({}); setShowCart(false); }

  const cItems = Object.entries(cart).map(([id, q]) => { const d = dishes.find(x => x.id === parseInt(id)); return d ? { ...d, qty: q, sub: getP(d) * q } : null; }).filter(Boolean) as any[];
  const cTotal = cItems.reduce((s: number, i: any) => s + i.sub, 0);
  const cCount = Object.values(cart).reduce((s, q) => s + q, 0);

  const fmt = (n: number) => Number(n || 0).toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ');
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
  function fileName(kind: string) { return kind + '-' + (restaurant?.name || 'resto').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase() + '.png'; }
  function nowLabel() { const n = new Date(); return n.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) + ' · ' + n.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); }

  // Partage WhatsApp : la commande si le panier est rempli, sinon le lien du menu.
  function shareWhatsApp() {
    let t: string;
    if (cCount > 0) {
      t = '*Ma commande – ' + (restaurant?.name || '') + '*' + (tableNum ? '\nTable ' + tableNum : '') + '\n\n'
        + cItems.map((i: any) => i.qty + 'x ' + i.name + ' — ' + fmt(i.sub) + ' F').join('\n')
        + '\n\n*Total : ' + fmt(cTotal) + ' FCFA*\n\nMenu : ' + menuUrl();
    } else {
      const promos = dishes.filter(isPro).slice(0, 3);
      t = 'Découvre le menu de *' + (restaurant?.name || '') + '* 🍽️\n' + menuUrl()
        + (promos.length ? '\n\n🔥 En promo :\n' + promos.map((d: any) => '• ' + d.name + ' : ' + fmt(d.promo_price) + ' F au lieu de ' + fmt(d.price) + ' F').join('\n') : '');
    }
    openWhatsApp(t);
    setFabOpen(false);
  }

  // Image : ticket de la commande si le panier est rempli, sinon la carte complète.
  async function downloadImage() {
    setDownloading(true);
    try {
      const color = restaurant?.theme_color || '#E0CD57';
      const footer = 'Menu créé avec Outam · ' + menuUrl().replace(/^https?:\/\//, '');
      let c: HTMLCanvasElement;
      if (cCount > 0) {
        c = renderListImage({
          title: restaurant?.name || '', subtitle: nowLabel(), badge: tableNum ? 'Table ' + tableNum : 'Ma commande', color, footer,
          sections: [{ rows: cItems.map((i: any) => ({ left: i.qty + 'x  ' + i.name, right: fmt(i.sub) + ' F' })) }],
          totalLabel: 'Total', totalValue: fmt(cTotal) + ' FCFA',
        });
      } else {
        const row = (d: any) => isPro(d) ? { left: d.name, right: fmt(d.promo_price) + ' F', old: fmt(d.price), tag: '-' + pct(d) + '%' } : { left: d.name, right: fmt(d.price) + ' F' };
        const sections = [] as any[];
        const promos = dishes.filter(isPro);
        if (promos.length) sections.push({ title: '🔥 Promos', rows: promos.map(row) });
        if (dailySpecials.length) sections.push({ title: 'Menu du jour', rows: dailySpecials.map((d: any) => ({ left: d.name, right: fmt(d.price) + ' F' })) });
        categories.forEach(cat => { const ds = dishes.filter(d => d.category_id === cat.id); if (ds.length) sections.push({ title: cat.name, rows: ds.map(row) }); });
        c = renderListImage({ title: restaurant?.name || '', subtitle: restaurant?.address || 'Notre carte', badge: 'Menu', color, footer, sections });
      }
      await downloadCanvas(c, fileName(cCount > 0 ? 'commande' : 'menu'));
    } finally {
      setDownloading(false);
      setFabOpen(false);
    }
  }

  // Theme colors
  const G = restaurant?.theme_color || '#E0CD57';
  // Auto contrast: white text on dark colors, black text on light colors
  function contrastText(hex) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.5 ? '#0A0A0A' : '#FFFFFF';
  }
  const GText = contrastText(G);
  const isPremium = restaurant?.plan === 'premium' && restaurant?.premium_expires_at && new Date(restaurant.premium_expires_at) > new Date();
  const BG = dark ? '#0A0A0A' : '#FAFAF8';
  const TX = dark ? '#ffffff' : '#1A1917';
  const TX2 = dark ? 'rgba(255,255,255,0.45)' : '#6B7280';
  const TX3 = dark ? 'rgba(255,255,255,0.3)' : '#9CA3AF';
  const CARD = dark ? 'rgba(255,255,255,0.04)' : '#ffffff';
  const CARDB = dark ? 'rgba(255,255,255,0.06)' : '#E5E7EB';
  const IMGBG = dark ? '#111111' : '#F3F4F6';
  const MODAL = dark ? '#141414' : '#ffffff';
  const INPUTBG = dark ? 'rgba(255,255,255,0.06)' : '#ffffff';
  const INPUTB = dark ? 'rgba(255,255,255,0.08)' : '#E5E7EB';
  const BTNBG = dark ? 'rgba(255,255,255,0.08)' : '#F3F4F6';
  const BTNC = dark ? '#ffffff' : '#374151';
  const PRC = dark ? G : '#1A1917';

  if (loading) return (
    <div style={{ minHeight: '100vh', background: '#0A0A0A', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ width: 48, height: 48, border: '3px solid rgba(224,205,87,0.2)', borderTopColor: G, borderRadius: '50%', animation: 'spin 0.8s linear infinite', margin: '0 auto 16px' }} />
        <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: 14 }}>Chargement du menu...</p>
      </div>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );

  if (notFound) return (
    <div style={{ minHeight: '100vh', background: '#0A0A0A', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', textAlign: 'center', padding: 32 }}>
      <div><div style={{ fontSize: 48, marginBottom: 16 }}>😕</div><p style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>Restaurant introuvable</p><p style={{ color: 'rgba(255,255,255,0.4)', fontSize: 14 }}>Verifiez le lien ou le QR code</p></div>
    </div>
  );

  const filt = dishes.filter(d => {
    if (promoOnly && !isPro(d)) return false;
    if (activeCategory && d.category_id !== activeCategory) return false;
    if (search && !d.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });
  const promoDishes = dishes.filter(isPro).sort((a, b) => pct(b) - pct(a));
  const RED = '#E11D48';
  const grp: Record<number, any[]> = {};
  filt.forEach(d => { if (!grp[d.category_id]) grp[d.category_id] = []; grp[d.category_id].push(d); });

  return (
    <div style={{ minHeight: '100vh', background: BG, color: TX, fontFamily: "'Inter',sans-serif", transition: 'background 0.4s, color 0.4s', paddingBottom: 96 }}>
      <style>{`
        @keyframes fadeUp{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:translateY(0)}}
        @keyframes spin{to{transform:rotate(360deg)}}
        .fi{opacity:0;transform:translateY(24px);transition:opacity 0.5s ease,transform 0.5s ease}
        .fi.vis{opacity:1;transform:translateY(0)}
        @keyframes pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.08)}}
        @keyframes shine{0%{transform:translateX(-120%) skewX(-20deg)}60%,100%{transform:translateX(320%) skewX(-20deg)}}
        @keyframes fabIn{from{opacity:0;transform:translateY(12px) scale(0.9)}to{opacity:1;transform:translateY(0) scale(1)}}
        .noscroll::-webkit-scrollbar{display:none}
        .lc2{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
      `}</style>

      {/* Grid toggle */}
      <button onClick={() => setGrid(!grid)} style={{ position: 'fixed', top: 16, right: 68, zIndex: 45, width: 44, height: 44, borderRadius: '50%', border: '1px solid ' + INPUTB, background: INPUTBG, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 12px rgba(0,0,0,0.15)', transition: 'all 0.3s' }}>
        {grid ? <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={TX} strokeWidth="2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg> : <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={TX} strokeWidth="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>}
      </button>

      {/* Theme toggle */}
      <button onClick={() => setDark(!dark)} style={{ position: 'fixed', top: 16, right: 16, zIndex: 45, width: 44, height: 44, borderRadius: '50%', border: `1px solid ${INPUTB}`, background: INPUTBG, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, boxShadow: '0 2px 12px rgba(0,0,0,0.15)', transition: 'all 0.3s' }}>
        {dark ? '\u2600\uFE0F' : '\uD83C\uDF19'}
      </button>

      {/* Offline */}
      {isOffline && <div style={{ background: '#92400E', textAlign: 'center', padding: 8, fontSize: 13, fontWeight: 500, color: '#fff' }}>Mode hors-ligne</div>}

      {/* Header */}
      <div style={{ position: 'relative', overflow: 'hidden' }}>
        <div style={{ background: dark ? 'linear-gradient(180deg, rgba(224,205,87,0.12) 0%, #0A0A0A 100%)' : 'linear-gradient(180deg, rgba(224,205,87,0.1) 0%, #FAFAF8 100%)', padding: '48px 20px 60px', textAlign: 'center', transition: 'background 0.4s' }}>
          <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)', width: 400, height: 400, borderRadius: '50%', background: 'radial-gradient(circle, rgba(224,205,87,0.06) 0%, transparent 70%)' }} />
          <div style={{ position: 'relative', zIndex: 1 }}>
            {restaurant?.logo_url && <img src={restaurant.logo_url} alt="" style={{ width: 72, height: 72, borderRadius: 20, objectFit: 'cover', margin: '0 auto 12px', display: 'block', border: '2px solid rgba(224,205,87,0.3)' }} />}
            <h1 style={{ fontFamily: "'Montserrat',sans-serif", fontSize: 28, fontWeight: 800, marginBottom: 6 }}>{restaurant?.name}</h1>
            {restaurant?.description && <p style={{ color: TX2, fontSize: 14, maxWidth: 400, margin: '0 auto', lineHeight: 1.6 }}>{restaurant.description}</p>}
            <div style={{ display: 'flex', justifyContent: 'center', gap: 16, marginTop: 12, fontSize: 12, color: TX3 }}>
              {restaurant?.address && <span>📍 {restaurant.address}</span>}
              {restaurant?.phone && <span>📞 {restaurant.phone}</span>}
            </div>
          </div>
        </div>

        {/* Search */}
        <div style={{ maxWidth: 500, margin: '-24px auto 0', padding: '0 16px', position: 'relative', zIndex: 10 }}>
          <div style={{ background: INPUTBG, border: `1px solid ${INPUTB}`, borderRadius: 14, padding: 4, display: 'flex', transition: 'all 0.3s', boxShadow: '0 4px 20px rgba(0,0,0,0.08)' }}>
            <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher un plat..." style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', color: TX, fontSize: 14, padding: '10px 14px', fontFamily: "'Inter',sans-serif" }} />
            {search && <button onClick={() => setSearch('')} style={{ background: 'transparent', border: 'none', color: TX3, padding: '0 12px', cursor: 'pointer', fontSize: 14 }}>✕</button>}
          </div>
        </div>
      </div>

      {/* Promos : bandeau en tête de page */}
      {promoDishes.length > 0 && !search && (
        <div style={{ maxWidth: 500, margin: '20px auto 0', padding: '0 0 4px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 16px', marginBottom: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 30, height: 30, borderRadius: 10, background: RED, color: '#fff', fontSize: 16, animation: 'pulse 1.6s ease-in-out infinite' }}>%</span>
              <h2 style={{ fontFamily: "'Montserrat',sans-serif", fontSize: 18, fontWeight: 800 }}>Promos du moment</h2>
            </div>
            <button onClick={() => { setPromoOnly(true); setActiveCategory(null); }} style={{ background: 'transparent', border: 'none', color: RED, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: "'Inter',sans-serif" }}>Tout voir ({promoDishes.length})</button>
          </div>
          <div className="noscroll" style={{ display: 'flex', gap: 12, overflowX: 'auto', padding: '0 16px 8px', scrollSnapType: 'x mandatory', scrollbarWidth: 'none' as any }}>
            {promoDishes.map((d: any) => {
              const left = promoLeft(d);
              return (
                <div key={d.id} onClick={() => setSelectedDish(d)} style={{ flex: promoDishes.length === 1 ? '0 0 100%' : '0 0 78%', scrollSnapAlign: 'start', borderRadius: 18, overflow: 'hidden', position: 'relative', cursor: 'pointer', background: dark ? '#1a0b10' : '#fff', border: '2px solid ' + RED, boxShadow: '0 8px 24px rgba(225,29,72,0.18)' }}>
                  <div style={{ position: 'relative', height: 150, background: IMGBG, overflow: 'hidden' }}>
                    {d.image_url ? <img src={d.image_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} /> : <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 44 }}>🍽️</div>}
                    <div style={{ position: 'absolute', top: 0, bottom: 0, width: '30%', background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.35), transparent)', animation: 'shine 3.2s ease-in-out infinite' }} />
                    <div style={{ position: 'absolute', top: 10, left: 10, background: RED, color: '#fff', fontWeight: 900, fontSize: 22, padding: '6px 12px', borderRadius: 12, fontFamily: "'Montserrat',sans-serif", boxShadow: '0 4px 12px rgba(0,0,0,0.25)' }}>-{pct(d)}%</div>
                    {left && <div style={{ position: 'absolute', bottom: 10, left: 10, background: 'rgba(0,0,0,0.7)', color: '#fff', fontSize: 11, fontWeight: 600, padding: '4px 10px', borderRadius: 20 }}>⏱ {left}</div>}
                  </div>
                  <div style={{ padding: '12px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                    <div style={{ minWidth: 0 }}>
                      <p style={{ fontWeight: 700, fontSize: 15, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{d.name}</p>
                      <p style={{ marginTop: 2 }}><span style={{ color: RED, fontWeight: 800, fontSize: 18 }}>{fmt(d.promo_price)} F</span> <span style={{ color: TX3, fontSize: 12, textDecoration: 'line-through' }}>{fmt(d.price)} F</span></p>
                    </div>
                    <button onClick={(e) => { e.stopPropagation(); addC(d.id); }} style={{ flexShrink: 0, width: 38, height: 38, borderRadius: '50%', border: 'none', cursor: 'pointer', background: RED, color: '#fff', fontSize: 20, fontWeight: 700 }}>+</button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Categories */}
      {(categories.length > 1 || promoDishes.length > 0) && (
        <div style={{ maxWidth: 500, margin: '16px auto 0', padding: '8px 16px', position: 'sticky', top: 0, zIndex: 30, background: BG, transition: 'background 0.4s' }}>
          <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 8, scrollbarWidth: 'none' as any }}>
            <button onClick={() => { setActiveCategory(null); setPromoOnly(false); }} style={{ padding: '8px 18px', borderRadius: 50, fontSize: 13, fontWeight: 500, border: 'none', cursor: 'pointer', whiteSpace: 'nowrap' as any, fontFamily: "'Inter',sans-serif", background: !activeCategory && !promoOnly ? G : INPUTBG, color: !activeCategory && !promoOnly ? GText : TX3, transition: 'all 0.2s' }}>Tout</button>
            {promoDishes.length > 0 && <button onClick={() => { setPromoOnly(!promoOnly); setActiveCategory(null); }} style={{ padding: '8px 16px', borderRadius: 50, fontSize: 13, fontWeight: 700, border: '1.5px solid ' + RED, cursor: 'pointer', whiteSpace: 'nowrap' as any, fontFamily: "'Inter',sans-serif", background: promoOnly ? RED : 'transparent', color: promoOnly ? '#fff' : RED, transition: 'all 0.2s' }}>🔥 Promos</button>}
            {categories.map(cat => (
              <button key={cat.id} onClick={() => { setActiveCategory(cat.id); setPromoOnly(false); }} style={{ padding: '8px 18px', borderRadius: 50, fontSize: 13, fontWeight: 500, border: 'none', cursor: 'pointer', whiteSpace: 'nowrap' as any, fontFamily: "'Inter',sans-serif", background: activeCategory === cat.id ? G : INPUTBG, color: activeCategory === cat.id ? GText : TX3, transition: 'all 0.2s' }}>{cat.name}</button>
            ))}
          </div>
        </div>
      )}

      {/* Daily Specials */}
      {dailySpecials.length > 0 && (
        <div style={{ maxWidth: 500, margin: '0 auto', padding: '16px 16px 0' }}>
          <div className="fi" style={{ background: dark ? 'linear-gradient(135deg, #92400E15, #B4530915)' : 'linear-gradient(135deg, #FEF3C7, #FDE68A40)', border: '1px solid ' + (dark ? 'rgba(217,119,6,0.2)' : '#FCD34D'), borderRadius: 16, padding: 16, position: 'relative', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', top: -20, right: -20, fontSize: 60, opacity: 0.08 }}>🔥</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <span style={{ fontSize: 18 }}>🔥</span>
              <h2 style={{ fontFamily: "'Montserrat',sans-serif", fontSize: 16, fontWeight: 700, color: dark ? '#FBBF24' : '#92400E' }}>Menu du jour</h2>
              <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 20, background: dark ? 'rgba(251,191,36,0.15)' : '#FEF3C7', color: dark ? '#FBBF24' : '#92400E', fontWeight: 600 }}>{new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {dailySpecials.map((sp: any) => (
                <div key={sp.id} onClick={() => setSelectedDish({...sp, price: sp.price, promo_price: null, promo_expires_at: null, image_url: sp.image_url || ''})} style={{ background: dark ? 'rgba(0,0,0,0.3)' : 'rgba(255,255,255,0.8)', borderRadius: 12, padding: 12, display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer', transition: 'all 0.2s', border: '1px solid ' + (dark ? 'rgba(251,191,36,0.1)' : 'rgba(217,119,6,0.1)') }}>
                  {sp.image_url ? <img src={sp.image_url} alt="" style={{ width: 56, height: 56, borderRadius: 10, objectFit: 'cover', flexShrink: 0 }} /> : <div style={{ width: 56, height: 56, borderRadius: 10, background: dark ? 'rgba(251,191,36,0.1)' : '#FEF3C7', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, flexShrink: 0 }}>🔥</div>}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontWeight: 600, fontSize: 14 }}>{sp.name}</p>
                    {sp.description && <p style={{ fontSize: 11, color: TX2, marginTop: 2 }}>{sp.description}</p>}
                  </div>
                  <div style={{ flexShrink: 0, textAlign: 'right' }}>
                    <p style={{ fontWeight: 700, fontSize: 16, color: dark ? '#FBBF24' : '#92400E' }}>{fmt(sp.price)} F</p>
                    <button onClick={(e) => { e.stopPropagation(); const existingDish = dishes.find(d => d.name === sp.name); if (existingDish) { addC(existingDish.id); } else { addC(sp.id); } }} style={{ marginTop: 4, width: 28, height: 28, borderRadius: '50%', border: 'none', cursor: 'pointer', background: dark ? '#FBBF24' : '#D97706', color: dark ? '#0A0A0A' : '#fff', fontSize: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>+</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Dishes */}
      <div style={{ maxWidth: 500, margin: '0 auto', padding: '24px 16px' }}>
        {Object.keys(grp).length === 0 ? (
          <div style={{ textAlign: 'center', padding: '60px 0', color: TX3 }}><div style={{ fontSize: 32, marginBottom: 8 }}>🔍</div><p>Aucun plat trouve</p></div>
        ) : categories.filter(c => grp[c.id]?.length).map(cat => (
          <div key={cat.id} style={{ marginBottom: 32 }}>
            <h2 className="fi" style={{ fontFamily: "'Montserrat',sans-serif", fontSize: 18, fontWeight: 700, marginBottom: 14, paddingLeft: 4, color: G }}>{cat.name}</h2>
            <div style={{ display: 'grid', gap: 12, gridTemplateColumns: grid ? 'repeat(2, 1fr)' : '1fr' }}>
              {grp[cat.id].map((dish: any, i: number) => {
                const pro = isPro(dish);
                const ic = cart[dish.id] || 0;

                if (grid) {
                  // GRID VIEW - compact visual cards
                  return (
                    <div key={dish.id} className="fi" onClick={() => setSelectedDish(dish)} style={{ background: CARD, border: (pro ? '2px solid ' + RED : '1px solid ' + (ic > 0 ? 'rgba(224,205,87,0.4)' : CARDB)), borderRadius: 14, overflow: 'hidden', cursor: 'pointer', transition: 'all 0.3s', transitionDelay: i * 0.04 + 's', position: 'relative' }}>
                      {dish.image_url ? (
                        <img src={dish.image_url} alt="" style={{ width: '100%', height: 130, objectFit: 'cover', display: 'block' }} />
                      ) : (
                        <div style={{ width: '100%', height: 100, background: dark ? 'linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)' : 'linear-gradient(135deg, #f0f0f0 0%, #e8e8e8 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 32 }}>🍽️</div>
                      )}
                      {pro && <div style={{ position: 'absolute', top: 8, right: 8, padding: '4px 8px', borderRadius: 8, fontSize: 13, fontWeight: 900, background: RED, color: '#fff', boxShadow: '0 2px 8px rgba(0,0,0,0.25)' }}>-{pct(dish)}%</div>}
                      {ic > 0 && <div style={{ position: 'absolute', top: 8, left: 8, width: 22, height: 22, borderRadius: '50%', background: G, color: GText, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700 }}>{ic}</div>}
                      <div style={{ padding: '10px 12px' }}>
                        <h3 style={{ fontWeight: 600, fontSize: 13, marginBottom: 4, lineHeight: 1.3 }}>{dish.name}</h3>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          {pro ? (
                            <div><span style={{ color: TX3, fontSize: 11, textDecoration: 'line-through', marginRight: 4 }}>{fmt(dish.price)}</span><span style={{ color: RED, fontWeight: 800, fontSize: 14 }}>{fmt(dish.promo_price)} F</span></div>
                          ) : (
                            <span style={{ color: dark ? '#FBBF24' : PRC, fontWeight: 700, fontSize: 14 }}>{fmt(dish.price)} F</span>
                          )}
                          <button onClick={(e) => { e.stopPropagation(); addC(dish.id); }} style={{ width: 28, height: 28, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, border: 'none', cursor: 'pointer', background: G, color: GText, fontWeight: 700 }}>+</button>
                        </div>
                      </div>
                    </div>
                  );
                }

                // LIST VIEW - full detail cards
                return (
                  <div key={dish.id} className="fi" style={{ background: CARD, border: (pro ? '2px solid ' + RED : '1px solid ' + (ic > 0 ? 'rgba(224,205,87,0.4)' : CARDB)), borderRadius: 16, overflow: 'hidden', transition: 'all 0.3s', transitionDelay: i * 0.05 + 's' }}>
                    {dish.image_url ? (
                      <div onClick={() => setSelectedDish(dish)} style={{ cursor: 'pointer', position: 'relative' }}>
                        <img src={dish.image_url} alt="" style={{ width: '100%', height: 180, objectFit: 'contain', display: 'block', background: IMGBG }} />
                        <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 60, background: dark ? 'linear-gradient(transparent, rgba(0,0,0,0.6))' : 'linear-gradient(transparent, rgba(0,0,0,0.05))' }} />
                        {pro && <div style={{ position: 'absolute', top: 10, right: 10, padding: '5px 10px', borderRadius: 10, fontSize: 15, fontWeight: 900, background: RED, color: '#fff', boxShadow: '0 2px 8px rgba(0,0,0,0.25)' }}>-{pct(dish)}%</div>}
                        {ic > 0 && <div style={{ position: 'absolute', top: 10, left: 10, width: 24, height: 24, borderRadius: '50%', background: G, color: GText, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700 }}>{ic}</div>}
                      </div>
                    ) : (
                      <div onClick={() => setSelectedDish(dish)} style={{ cursor: 'pointer', height: 100, background: IMGBG, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 36, position: 'relative' }}>🍽️{pro && <div style={{ position: 'absolute', top: 10, right: 10, padding: '5px 10px', borderRadius: 10, fontSize: 15, fontWeight: 900, background: RED, color: '#fff' }}>-{pct(dish)}%</div>}</div>
                    )}
                    <div style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div onClick={() => setSelectedDish(dish)} style={{ flex: 1, minWidth: 0, cursor: 'pointer' }}>
                        <h3 style={{ fontWeight: 600, fontSize: 15, marginBottom: 2 }}>{dish.name}</h3>
                        {dish.description && <p className="lc2" style={{ color: TX2, fontSize: 12, lineHeight: 1.5 }}>{dish.description}</p>}
                        <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 8 }}>
                          {pro ? (<><span style={{ color: TX3, fontSize: 13, textDecoration: 'line-through' }}>{fmt(dish.price)} F</span><span style={{ color: RED, fontWeight: 800, fontSize: 16 }}>{fmt(dish.promo_price)} F</span></>) : (<span style={{ color: dark ? '#FBBF24' : PRC, fontWeight: 700, fontSize: 16 }}>{fmt(dish.price)} F</span>)}
                        </div>
                      </div>
                      <div style={{ flexShrink: 0 }}>
                        {ic > 0 ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <button onClick={() => remC(dish.id)} style={{ width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, border: 'none', cursor: 'pointer', background: BTNBG, color: BTNC, fontFamily: "'Inter',sans-serif" }}>-</button>
                            <span style={{ width: 22, textAlign: 'center' as any, fontWeight: 700, fontSize: 14, color: G }}>{ic}</span>
                            <button onClick={() => addC(dish.id)} style={{ width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, border: 'none', cursor: 'pointer', background: G, color: GText, fontFamily: "'Inter',sans-serif" }}>+</button>
                          </div>
                        ) : (
                          <button onClick={() => addC(dish.id)} style={{ width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, border: 'none', cursor: 'pointer', background: G, color: GText, fontWeight: 700, fontFamily: "'Inter',sans-serif" }}>+</button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Dish detail */}
      {selectedDish && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(12px)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }} onClick={() => setSelectedDish(null)}>
          <div style={{ background: MODAL, borderRadius: '24px 24px 0 0', width: '100%', maxWidth: 500, maxHeight: '85vh', overflowY: 'auto' as any, animation: 'fadeUp 0.3s ease' }} onClick={(e: any) => e.stopPropagation()}>
            {selectedDish.image_url && <img src={selectedDish.image_url} alt="" style={{ width: '100%', height: 240, objectFit: 'contain', background: IMGBG }} />}
            <div style={{ padding: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                <h2 style={{ fontFamily: "'Montserrat',sans-serif", fontSize: 22, fontWeight: 700, flex: 1 }}>{selectedDish.name}</h2>
                <button onClick={() => setSelectedDish(null)} style={{ width: 32, height: 32, borderRadius: '50%', background: BTNBG, border: 'none', color: TX3, cursor: 'pointer', fontSize: 16, flexShrink: 0, marginLeft: 12 }}>✕</button>
              </div>
              {isPro(selectedDish) ? (
                <div style={{ marginBottom: 16 }}>
                  <span style={{ color: TX3, textDecoration: 'line-through', marginRight: 10, fontSize: 14 }}>{fmt(selectedDish.price)} FCFA</span>
                  <span style={{ color: RED, fontWeight: 800, fontSize: 26 }}>{fmt(selectedDish.promo_price)} FCFA</span>
                  <span style={{ marginLeft: 10, background: RED, color: '#fff', fontWeight: 900, fontSize: 14, padding: '3px 8px', borderRadius: 8, verticalAlign: 'middle' }}>-{pct(selectedDish)}%</span>
                  {selectedDish.promo_expires_at && <p style={{ color: RED, fontSize: 12, fontWeight: 600, marginTop: 6 }}>⏱ {promoLeft(selectedDish)}</p>}
                </div>
              ) : (
                <p style={{ color: PRC, fontWeight: 800, fontSize: 26, marginBottom: 16 }}>{fmt(selectedDish.price)} FCFA</p>
              )}
              {selectedDish.description && <p style={{ color: TX2, fontSize: 14, lineHeight: 1.7, marginBottom: 20 }}>{selectedDish.description}</p>}
              <button onClick={() => { addC(selectedDish.id); setSelectedDish(null); }} style={{ width: '100%', padding: 14, borderRadius: 14, background: G, color: GText, fontWeight: 700, fontSize: 14, border: 'none', cursor: 'pointer', fontFamily: "'Inter',sans-serif" }}>Ajouter a ma commande</button>
            </div>
          </div>
        </div>
      )}

      {/* Bouton flottant : partage WhatsApp + image (+ accès à la commande) */}
      {fabOpen && <div onClick={() => setFabOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 46, background: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(2px)' }} />}
      {!showCart && !selectedDish && (
        <div style={{ position: 'fixed', right: 16, bottom: 'calc(16px + env(safe-area-inset-bottom))', zIndex: 47, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 12 }}>
          {fabOpen && (<>
            {cCount > 0 && (
              <FabItem delay={0.1} label={'Voir ma commande · ' + fmt(cTotal) + ' F'} onClick={() => { setFabOpen(false); setShowCart(true); }} bg={G} fg={GText}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6h15l-1.5 9h-12z"/><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M6 6 5 3H2"/></svg>
              </FabItem>
            )}
            <FabItem delay={0.05} label={downloading ? 'Création de l\'image…' : (cCount > 0 ? 'Télécharger ma commande en image' : 'Télécharger le menu en image')} onClick={downloadImage} bg="#ffffff" fg="#1A1917">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-4.5-4.5L5 21"/></svg>
            </FabItem>
            <FabItem delay={0} label={cCount > 0 ? 'Partager ma commande sur WhatsApp' : 'Partager le menu sur WhatsApp'} onClick={shareWhatsApp} bg="#25D366" fg="#ffffff">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.6.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.3c0-.1-.2-.2-.5-.3z"/></svg>
            </FabItem>
          </>)}
          <button aria-label="Partager" onClick={() => setFabOpen(!fabOpen)} style={{ position: 'relative', width: 62, height: 62, borderRadius: '50%', border: 'none', cursor: 'pointer', background: fabOpen ? '#1A1917' : G, color: fabOpen ? '#fff' : GText, boxShadow: '0 10px 30px rgba(0,0,0,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.25s' }}>
            {fabOpen ? (
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>
            ) : (
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>
            )}
            {cCount > 0 && !fabOpen && <span style={{ position: 'absolute', top: -4, right: -4, minWidth: 24, height: 24, padding: '0 6px', borderRadius: 12, background: '#E11D48', color: '#fff', fontSize: 12, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid ' + BG }}>{cCount}</span>}
          </button>
        </div>
      )}

      {/* Cart modal */}
      {showCart && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(12px)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }} onClick={() => setShowCart(false)}>
          <div ref={cartRef} style={{ background: MODAL, borderRadius: '24px 24px 0 0', width: '100%', maxWidth: 500, maxHeight: '85vh', overflowY: 'auto' as any, animation: 'fadeUp 0.3s ease' }} onClick={(e: any) => e.stopPropagation()}>
            <div style={{ padding: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                <h2 style={{ fontFamily: "'Montserrat',sans-serif", fontSize: 20, fontWeight: 700 }}>Ma commande</h2>
                <button onClick={() => setShowCart(false)} style={{ width: 32, height: 32, borderRadius: '50%', background: BTNBG, border: 'none', color: TX3, cursor: 'pointer', fontSize: 16 }}>✕</button>
              </div>
              {cItems.length === 0 ? (
                <p style={{ textAlign: 'center', color: TX3, padding: '40px 0' }}>Votre commande est vide</p>
              ) : (<>
                <div style={{ display: 'flex', flexDirection: 'column' as any, gap: 12, marginBottom: 20 }}>
                  {cItems.map((item: any) => (
                    <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: 12, paddingBottom: 12, borderBottom: `1px solid ${CARDB}` }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                        <button onClick={() => remC(item.id)} style={{ width: 28, height: 28, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, border: 'none', cursor: 'pointer', background: BTNBG, color: BTNC }}>-</button>
                        <span style={{ width: 20, textAlign: 'center' as any, fontWeight: 700, fontSize: 13, color: G }}>{item.qty}</span>
                        <button onClick={() => addC(item.id)} style={{ width: 28, height: 28, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, border: 'none', cursor: 'pointer', background: G, color: GText }}>+</button>
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ fontWeight: 500, fontSize: 14 }}>{item.name}</p>
                        <p style={{ fontSize: 12, color: TX3 }}>{fmt(getP(item))} F x {item.qty}</p>
                      </div>
                      <span style={{ fontWeight: 700, fontSize: 14, color: G, flexShrink: 0 }}>{fmt(item.sub)} F</span>
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 0', borderTop: `2px solid ${dark ? 'rgba(224,205,87,0.2)' : '#E5E7EB'}`, marginBottom: 20 }}>
                  <span style={{ fontWeight: 700, fontSize: 18 }}>Total</span>
                  <span style={{ fontWeight: 800, fontSize: 22, color: G }}>{fmt(cTotal)} FCFA</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column' as any, gap: 10 }}>
                  {/* Table number - PREMIUM FEATURE */}
                  {restaurant?.show_table_number && (
                  <div style={{ marginBottom: 16, padding: 14, borderRadius: 12, background: dark ? 'rgba(255,255,255,0.04)' : '#F9FAFB', border: '1px solid ' + (dark ? 'rgba(255,255,255,0.08)' : '#E5E7EB') }}>
                    <p style={{ fontSize: 12, fontWeight: 600, color: TX2, marginBottom: 8 }}>Numero de table (facultatif)</p>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {['1','2','3','4','5','6','7','8','9','10'].map(n => (
                        <button key={n} onClick={() => setTableNum(tableNum === n ? '' : n)} style={{ width: 38, height: 38, borderRadius: 10, border: tableNum === n ? '2px solid ' + G : '1px solid ' + (dark ? 'rgba(255,255,255,0.1)' : '#E5E7EB'), background: tableNum === n ? G + '20' : 'transparent', color: tableNum === n ? G : TX2, fontWeight: 600, fontSize: 14, cursor: 'pointer', transition: 'all 0.15s' }}>{n}</button>
                      ))}
                      <input type="text" value={!['1','2','3','4','5','6','7','8','9','10'].includes(tableNum) ? tableNum : ''} onChange={e => setTableNum(e.target.value)} placeholder="Autre" style={{ width: 60, height: 38, borderRadius: 10, border: '1px solid ' + (dark ? 'rgba(255,255,255,0.1)' : '#E5E7EB'), background: 'transparent', color: TX, textAlign: 'center', fontSize: 13, outline: 'none', padding: '0 4px' }} />
                    </div>
                  </div>
                  )}

                  <button onClick={shareWhatsApp} style={{ width: '100%', padding: 14, borderRadius: 14, background: '#25D366', color: '#fff', fontWeight: 700, fontSize: 14, border: 'none', cursor: 'pointer', fontFamily: "'Inter',sans-serif" }}>Partager sur WhatsApp</button>
                  <button onClick={downloadImage} disabled={downloading} style={{ width: '100%', padding: 14, borderRadius: 14, background: G, color: GText, fontWeight: 700, fontSize: 14, border: 'none', cursor: 'pointer', opacity: downloading ? 0.5 : 1, fontFamily: "'Inter',sans-serif" }}>{downloading ? 'Création de l\'image…' : 'Télécharger en image'}</button>
                  <button onClick={clrC} style={{ width: '100%', padding: 12, borderRadius: 14, background: 'transparent', color: TX3, fontWeight: 500, fontSize: 13, border: `1px solid ${CARDB}`, cursor: 'pointer', fontFamily: "'Inter',sans-serif" }}>Vider ma commande</button>
                </div>
              </>)}
            </div>
          </div>
        </div>
      )}

      {/* Ads - only for free plan */}
      {(!isPremium || restaurant?.show_ads) && ads.length > 0 && (
        <div style={{ width: '100%', maxWidth: 500, margin: '0 auto', padding: '0 16px 16px', boxSizing: 'border-box' }}>
          <div style={{ display: 'flex', overflowX: 'auto', gap: 10, scrollbarWidth: 'none', scrollSnapType: 'x mandatory', paddingBottom: 4, width: '100%' }}>
          {ads.map(ad => {
            const imgs = adImages.filter(i => i.ad_id === ad.id);
            return (
              <div key={ad.id} style={{ background: dark ? 'rgba(255,255,255,0.03)' : '#fff', border: '1px solid ' + (dark ? 'rgba(255,255,255,0.06)' : '#E5E7EB'), borderRadius: 14, overflow: 'hidden', flex: '0 0 100%', width: '100%', minWidth: 0, boxSizing: 'border-box', scrollSnapAlign: 'start' }}>
                {imgs.length > 0 && <AdMedia urls={imgs.map(i => i.image_url)} dark={dark} slideMs={ad.slide_seconds > 0 ? ad.slide_seconds * 1000 : AD_SLIDE_MS} />}
                <div style={{ padding: '12px 14px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                    <span style={{ fontSize: 9, padding: '1px 6px', borderRadius: 4, background: dark ? 'rgba(255,255,255,0.06)' : '#F3F4F6', color: TX3 }}>Sponsorise</span>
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

      {/* Footer */}
      {(!isPremium || !restaurant?.hide_branding) && <div style={{ textAlign: 'center', padding: '24px 0', fontSize: 11, color: TX3 }}>Menu cree avec <a href="/" style={{ color: G, textDecoration: 'none' }}>Outam</a></div>}
    </div>
  );
}

// Option du bouton flottant : libellé + pastille ronde.
function FabItem({ label, onClick, bg, fg, delay, children }: { label: string; onClick: () => void; bg: string; fg: string; delay: number; children: any }) {
  return (
    <button onClick={onClick} style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'transparent', border: 'none', cursor: 'pointer', padding: 0, animation: 'fabIn 0.22s ease both', animationDelay: delay + 's', fontFamily: "'Inter',sans-serif" }}>
      <span style={{ background: '#ffffff', color: '#1A1917', fontSize: 13, fontWeight: 600, padding: '8px 12px', borderRadius: 10, boxShadow: '0 4px 14px rgba(0,0,0,0.2)', whiteSpace: 'nowrap' }}>{label}</span>
      <span style={{ width: 48, height: 48, borderRadius: '50%', background: bg, color: fg, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 14px rgba(0,0,0,0.25)', marginRight: 7 }}>{children}</span>
    </button>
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
