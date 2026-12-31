import { useLocalSearchParams } from 'expo-router';

import ApointmentScreen from '~/screens/appointments/appointments.view';

export default function AppointmentRoute() {
  const { date, request } = useLocalSearchParams<{ date?: string; request?: string }>();
  return <ApointmentScreen initialDate={date} requestId={request} />;
}
