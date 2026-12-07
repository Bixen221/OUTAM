'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import Icon from '@/components/Icon';
import { supabase } from '@/lib/supabase';

/**
 * Lien vers l'autre espace OUTAM du même compte (restaurant ↔ hôtel).
 * Affiché seulement si le compte possède vraiment l'autre espace.
 */
export default function SpaceSwitch({ to, label }: { to: 'hotel' | 'restaurant'; label: string }) {
  const [has, setHas] = useState(false);
  useEffect(() => {
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return;
      const { data } = await supabase.from(to === 'hotel' ? 'hotels' : 'restaurants').select('id').eq('owner_id', user.id).limit(1);
      setHas(!!data?.length);
    });
  }, [to]);
  if (!has) return null;
  return (
    <Link href={to === 'hotel' ? '/hotel' : '/dashboard'} className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-white/70 hover:text-white hover:bg-white/5">
      <Icon name={to === 'hotel' ? 'bed' : 'utensils'} size={18} /> {label}
    </Link>
  );
}
