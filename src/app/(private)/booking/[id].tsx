import { useLocalSearchParams } from 'expo-router';

import { BookingScreen } from '~/screens/booking/booking.view';

export default function BookingRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <BookingScreen appointmentId={id} />;
}
