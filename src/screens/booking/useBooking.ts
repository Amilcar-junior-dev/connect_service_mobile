import { useCallback, useEffect, useRef, useState } from 'react';

import { Appointment } from '~/models/appointment.model';
import { appointmentService } from '~/services/appointmentService';
import { getAccountVersion } from '~/store/accountVersion';
import { useAppointmentStore } from '~/store/useAppointmentStore';

const findCached = (id: string): Appointment | null => {
  const { months, openUntilToday } = useAppointmentStore.getState();
  return [...openUntilToday, ...Object.values(months).flat()].find((item) => item.id === id) ?? null;
};

/** Um agendamento, com os dados de agora. Enquanto carrega ou sem internet, mostra o último salvo no aparelho. */
export function useBooking(id: string) {
  const changes = useAppointmentStore((state) => state.changes);
  const [appointment, setAppointment] = useState<Appointment | null>(() => findCached(id));
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const lastLoad = useRef(0);

  const load = useCallback(async () => {
    const account = getAccountVersion();
    const current = ++lastLoad.current;
    const isCurrent = () => current === lastLoad.current && account === getAccountVersion();
    // Durante a releitura, os dados da tela podem ser antigos: nada pode ser gravado
    setStatus('loading');
    try {
      const found = await appointmentService.fetchAppointment(id);
      if (!isCurrent()) return;
      setAppointment(found);
      setStatus('ready');
    } catch {
      if (isCurrent()) setStatus('error');
    }
  }, [id]);

  useEffect(() => {
    load();
    return () => {
      lastLoad.current += 1;
    };
  }, [load, changes]);

  return { appointment, status, load };
}
