'use client';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useDashboard } from '@/lib/dashboard-context';
import { showToast } from '@/lib/toast';
import Icon from '@/components/Icon';
import { PageHeader } from '@/components/ui';

const PALETTE = ['#DC2626', '#E11D48', '#EA580C', '#D97706', '#CA8A04', '#E0CD57', '#65A30D', '#16A34A', '#15803D', '#0F766E', '#0D9488', '#0891B2', '#0284C7', '#1D4ED8', '#1E40AF', '#3300FF', '#4F46E5', '#6D28D9', '#7C3AED', '#C026D3', '#BE185D', '#B45309', '#78716C', '#1A1917'];

export default function Settings() {
  const { restaurant, setRestaurant, logout } = useDashboard();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: restaurant?.name || '', address: restaurant?.address || '', phone: restaurant?.phone || '',
    description: restaurant?.description || '', theme_color: restaurant?.theme_color || '#3300FF', email: restaurant?.email || '',
  });
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState(restaurant?.logo_url || '');

  function handleLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { showToast('Image trop lourde (2 Mo max)', 'error'); return; }
    setLogoFile(file);
    const reader = new FileReader();
    reader.onload = (ev) => setLogoPreview(ev.target?.result as string);
    reader.readAsDataURL(file);
  }

  async function save(e?: React.FormEvent) {
    e?.preventDefault();
    if (!form.name.trim()) { showToast('Le nom du restaurant est obligatoire', 'error'); return; }
    setSaving(true);
    let logoUrl = restaurant.logo_url || '';
    if (logoFile) {
      const ext = logoFile.name.split('.').pop();
      const name = 'logo_' + restaurant.id + '_' + Date.now() + '.' + ext;
      const { error: upErr } = await supabase.storage.from('restaurant-logos').upload(name, logoFile, { contentType: logoFile.type, upsert: true });
      if (!upErr) { const { data } = supabase.storage.from('restaurant-logos').getPublicUrl(name); logoUrl = data.publicUrl; }
    }
    const update = {
      name: form.name.trim(), address: form.address.trim(), phone: form.phone.trim(),
      description: form.description.trim(), theme_color: form.theme_color, logo_url: logoUrl,
    };
    const { error } = await supabase.from('restaurants').update(update).eq('id', restaurant.id);
    setSaving(false); setLogoFile(null);
    if (error) { showToast('Erreur lors de la sauvegarde', 'error'); return; }
    setRestaurant((prev: any) => ({ ...prev, ...update }));
    showToast('Profil mis à jour');
  }

  return (
    <form onSubmit={save} className="max-w-3xl">
      <PageHeader title="Profil du restaurant" subtitle="Ces informations sont visibles sur votre menu public." />

      <div className="space-y-4">
        <div className="panel p-5">
          <p className="field-label">Logo</p>
          <div className="flex items-center gap-4">
            {logoPreview
              ? <img src={logoPreview} alt="" className="w-20 h-20 rounded-2xl object-cover border border-ink-100" />
              : <div className="w-20 h-20 rounded-2xl flex items-center justify-center text-2xl font-bold" style={{ background: form.theme_color + '18', color: form.theme_color }}>{form.name?.[0]?.toUpperCase() || '?'}</div>}
            <div>
              <label className="btn-ghost cursor-pointer"><Icon name="upload" size={16} /> Changer le logo<input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleLogo} /></label>
              <p className="text-xs text-ink-400 mt-1.5">JPG, PNG ou WebP · 2 Mo max</p>
            </div>
          </div>
        </div>

        <div className="panel p-5 space-y-4">
          <div><label className="field-label">Nom du restaurant *</label><input type="text" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="input-field" /></div>
          <div>
            <label className="field-label">Adresse</label>
            <div className="relative"><Icon name="mapPin" size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-300" /><input type="text" value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} className="input-field !pl-10" placeholder="ex : Rue 10, Médina, Dakar" /></div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="field-label">Téléphone</label>
              <div className="relative"><Icon name="phone" size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-300" /><input type="tel" inputMode="tel" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} className="input-field !pl-10" placeholder="+221 77 000 00 00" /></div>
            </div>
            <div>
              <label className="field-label">Email</label>
              <div className="relative"><Icon name="mail" size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-300" /><input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} className="input-field !pl-10" placeholder="contact@monresto.sn" /></div>
            </div>
          </div>
          <div><label className="field-label">Description</label><textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} className="input-field" rows={3} placeholder="Décrivez votre restaurant…" /></div>
        </div>

        <div className="panel p-5">
          <p className="field-label">Couleur du menu</p>
          <div className="flex flex-wrap gap-2.5 items-center">
            {PALETTE.map(c => (
              <button type="button" key={c} onClick={() => setForm({ ...form, theme_color: c })} aria-label={'Couleur ' + c}
                className={'w-9 h-9 rounded-full transition-all flex items-center justify-center ' + (form.theme_color === c ? 'ring-2 ring-offset-2 ring-ink-900 scale-105' : 'hover:scale-105')} style={{ background: c }}>
                {form.theme_color === c && <Icon name="check" size={16} strokeWidth={3} className="text-white" />}
              </button>
            ))}
            <label className="w-9 h-9 rounded-full border-2 border-dashed border-ink-300 flex items-center justify-center cursor-pointer relative overflow-hidden" title="Couleur personnalisée">
              <Icon name="palette" size={16} className="text-ink-500" />
              <input type="color" value={form.theme_color} onChange={e => setForm({ ...form, theme_color: e.target.value })} className="absolute inset-0 opacity-0 cursor-pointer" />
            </label>
          </div>
        </div>

        <div className="sticky bottom-[calc(76px+env(safe-area-inset-bottom))] lg:bottom-4 z-20 flex gap-2 pt-1">
          <button type="submit" disabled={saving} className="btn-primary flex-1 sm:flex-none shadow-lg shadow-ink-900/10">{saving ? 'Enregistrement…' : 'Enregistrer les modifications'}</button>
        </div>

        <div className="panel p-5 lg:hidden">
          <p className="font-semibold text-ink-900 mb-1">Besoin d&apos;aide ?</p>
          <p className="text-sm text-ink-400 mb-3">senecop95@gmail.com · WhatsApp +221 76 619 60 90</p>
          <div className="flex gap-2">
            <a href="mailto:senecop95@gmail.com" className="btn-ghost flex-1"><Icon name="mail" size={16} /> Email</a>
            <a href="https://wa.me/221766196090" target="_blank" rel="noreferrer" className="btn-ghost flex-1 !text-emerald-700"><Icon name="message" size={16} /> WhatsApp</a>
          </div>
        </div>
        <button type="button" onClick={logout} className="btn-ghost w-full lg:hidden !text-red-600 !border-red-200"><Icon name="logout" size={16} /> Se déconnecter</button>
      </div>
    </form>
  );
}
