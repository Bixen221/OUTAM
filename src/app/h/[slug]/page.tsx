import GuestApp from '@/components/hotel/GuestApp';

export default function HotelGuestPage({ params }: { params: { slug: string } }) {
  return <GuestApp slug={params.slug} token={null} />;
}
