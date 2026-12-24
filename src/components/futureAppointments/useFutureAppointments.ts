import { useCallback, useEffect, useRef, useState } from 'react';

import dayjs from 'dayjs';

import { Appointment } from '~/models/appointment.model';
import { appointmentService } from '~/services/appointmentService';
import { getAccountVersion } from '~/store/accountVersion';
import { useAppointmentStore } from '~/store/useAppointmentStore';
import { isOverdue } from '~/utils/agenda';
import { todayIso } from '~/utils/localDate';

/** Agendamentos futuros em aberto que impedem desativar um profissional ou excluir um cliente. */
export function useFutureAppointments(filter: { employeeId?: string; clientId?: string }) {
  const { employeeId, clientId } = filter;
  const changes = useAppointmentStore((state) => state.changes);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [status, setStatus] = useState<'hidden' | 'loading' | 'ready' | 'error'>('hidden');
  const isShown = useRef(false);
  const lastLoad = useRef(0);

  const show = useCallback(async () => {
    const account = getAccountVersion();
    const current = ++lastLoad.current;
    const isCurrent = () => current === lastLoad.current && account === getAccountVersion();
    isShown.current = true;
    setStatus('loading');
    try {
      const open = await appointmentService.fetchAppointments({
        from: todayIso(), employeeId, clientId, onlyOpen: true,
      });
      if (!isCurrent()) return;
      const now = dayjs();
      setAppointments(open.filter((item) => !isOverdue(item, now)));
      setStatus('ready');
    } catch {
      if (isCurrent()) setStatus('error');
    }
  }, [employeeId, clientId]);

  // Depois de remarcar ou cancelar um deles, a lista diminui
  useEffect(() => {
    if (isShown.current) show();
    return () => {
      lastLoad.current += 1;
    };
  }, [changes, show]);

  return { appointments, status, show };
}
