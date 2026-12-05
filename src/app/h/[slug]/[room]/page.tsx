import GuestApp from '@/components/hotel/GuestApp';

export default function HotelRoomGuestPage({ params }: { params: { slug: string; room: string } }) {
  return <GuestApp slug={params.slug} token={params.room} />;
}
