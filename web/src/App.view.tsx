import { useAppViewModel } from './app.viewModel';
import { NotFound } from './components/Message';
import { BookingScreen } from './screens/booking/Booking.view';
import { ManageScreen } from './screens/manage/Manage.view';

export function App() {
  const { route, refresh } = useAppViewModel();
  if (route.screen === 'booking') {
    return (
      <BookingScreen
        key={`${route.slug}|${route.serviceId ?? ''}`}
        slug={route.slug}
        serviceId={route.serviceId}
        onOpenManage={refresh}
      />
    );
  }
  if (route.screen === 'manage') return <ManageScreen key={route.code} code={route.code} />;
  return <NotFound />;
}
