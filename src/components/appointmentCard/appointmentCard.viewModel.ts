import { router } from 'expo-router';

import { Appointment, AppointmentStatus } from '~/models/appointment.model';
import { formatMoney, STATUS_LABELS } from '~/utils/agenda';
import { toBrDate } from '~/utils/localDate';

const STATUS_CLASSES: Record<AppointmentStatus, string> = {
  confirmed: 'bg-accent',
  completed: 'bg-success',
  pending: 'bg-warning',
  canceled: 'bg-danger',
  no_show: 'bg-muted',
};

export function useAppointmentCardViewModel(appointment: Appointment, onOpen?: () => void) {
  const { id, status, start_time, end_time, appointment_date, services, total_price, client_name, source } = appointment;
  const time = `${start_time} às ${end_time}`;
  const statusLabel = source === 'link' ? `${STATUS_LABELS[status]} · Pelo link` : STATUS_LABELS[status];
  return {
    statusClass: STATUS_CLASSES[status],
    statusLabel,
    isReleased: status === 'canceled' || status === 'no_show',
    time,
    dateLabel: toBrDate(appointment_date),
    price: formatMoney(total_price),
    serviceNames: services.map(({ name }) => name).join(', '),
    label: `Abrir agendamento de ${client_name}, ${toBrDate(appointment_date)}, ${time}, ${statusLabel}`,
    open: () => {
      onOpen?.();
      // navigate, e não push: dois toques rápidos não abrem duas telas
      router.navigate({ pathname: '/booking/[id]', params: { id } });
    },
  };
}
