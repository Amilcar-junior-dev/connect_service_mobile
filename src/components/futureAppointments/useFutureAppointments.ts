import { useCallback, useEffect, useRef, useState } from 'react';

import dayjs from 'dayjs';

import { Appointment } from '~/models/appointment.model';
import { appointmentService } from '~/services/appointmentService';
import { getAccountVersion } from '~/store/accountVersion';
import { useAppointmentStore } from '~/store/useAppointmentStore';
import { isOverdue } from '~/utils/agenda';
import { todayIso } from '~/utils/localDate';

type Select = (appointments: Appointment[]) => Appointment[] | Promise<Appointment[]>;

/** Agendamentos futuros em aberto: todos ou só os que `show` escolher. */
export function useFutureAppointments(filter: { employeeId?: string; clientId?: string }) {
  const { employeeId, clientId } = filter;
  const changes = useAppointmentStore((state) => state.changes);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [status, setStatus] = useState<'hidden' | 'loading' | 'ready' | 'error'>('hidden');
  const isShown = useRef(false);
  const select = useRef<Select | undefined>(undefined);
  const lastLoad = useRef(0);

  const show = useCallback(async (choose?: Select) => {
    // Sem uma escolha nova, vale a anterior: é assim ao tentar de novo ou depois de uma mudança
    if (choose) select.current = choose;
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
      const future = open.filter((item) => !isOverdue(item, now));
      const chosen = select.current ? await select.current(future) : future;
      if (!isCurrent()) return;
      setAppointments(chosen);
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

  const hide = useCallback(() => {
    lastLoad.current += 1;
    isShown.current = false;
    setAppointments([]);
    setStatus('hidden');
  }, []);

  // Nada pendente na tela: uma mudança nova pode ser comparada do zero
  const isClear = status === 'hidden' || (status === 'ready' && appointments.length === 0);

  return { appointments, status, isClear, show, hide };
}
