import { useEffect, useState } from 'react';

import { router } from 'expo-router';

import { Appointment } from '~/models/appointment.model';
import { isOpenStatus } from '~/utils/agenda';

import { useBooking } from './useBooking';

/** Só abre o formulário com os dados de agora, e não os troca no meio da edição. */
export function useEditBookingViewModel(id: string) {
  const { appointment, status, load } = useBooking(id);
  const [editable, setEditable] = useState<Appointment | null>(null);

  useEffect(() => {
    if (status !== 'ready' || !appointment || !isOpenStatus(appointment.status)) return;
    setEditable((current) => current ?? appointment);
  }, [status, appointment]);

  return { editable, status, load, goBack: () => router.back() };
}
