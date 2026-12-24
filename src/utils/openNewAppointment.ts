import { router } from 'expo-router';

import { todayIso } from './localDate';

/** Abre "Novo Agendamento" com o dia preenchido. Dia que já passou não é sugerido. */
export function openNewAppointment(date: string): void {
  router.navigate({
    pathname: '/(private)/(tabs)/appointment',
    params: { ...(date >= todayIso() && { date }), request: String(Date.now()) },
  });
}
