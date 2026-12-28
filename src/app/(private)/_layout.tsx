import { Redirect, Stack } from 'expo-router';
import { useReminders } from '~/hooks/useReminders';
import { useAuthStore } from '~/store/useAuthStore';

/** Só existe com a conta aberta. */
function Reminders() {
  useReminders();
  return null;
}

export default function PrivateLayout() {
  const token = useAuthStore((state) => state.token);
  const isLogged = !!token;

  if (!isLogged) {
    return <Redirect href="/login" />;
  }

  return (
    <>
      <Stack screenOptions={{ headerShown: false }} />
      <Reminders />
    </>
  );
}