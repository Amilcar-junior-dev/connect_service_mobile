import { useLocalSearchParams } from 'expo-router';

import { EditBookingScreen } from '~/screens/booking/editBooking.view';

export default function EditBookingRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EditBookingScreen appointmentId={id} />;
}
