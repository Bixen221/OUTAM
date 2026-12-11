'use client';
import { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import SpaceLogin from '@/components/SpaceLogin';

/** Connexion restaurant. Les anciens liens « ?espace=hotel » mènent à la connexion hôtel. */
export default function LoginPage() {
  return <Suspense fallback={null}><Login /></Suspense>;
}

function Login() {
  const params = useSearchParams();
  const router = useRouter();
  const toHotel = params.get('espace') === 'hotel';
  useEffect(() => { if (toHotel) router.replace('/hotel/connexion'); }, [toHotel, router]);
  if (toHotel) return null;
  return <SpaceLogin space="restaurant" />;
}
