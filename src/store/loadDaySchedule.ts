import { appointmentService } from '~/services/appointmentService';
import { scheduleBlockService } from '~/services/scheduleBlockService';
import { DaySchedule, getHoursOfDate } from '~/utils/availability';

import { useCompanyStore } from './useCompanyStore';
import { useEmployeeStore } from './useEmployeeStore';

/**
 * Busca no banco tudo o que define os horários do profissional em cada data.
 * Lança erro se algo faltar.
 */
export async function loadSchedules(dates: string[], employeeId: string): Promise<(date: string) => DaySchedule> {
  const sorted = [...dates].sort();
  const range = { from: sorted[0], to: sorted[sorted.length - 1] };
  const [appointments, blocks] = await Promise.all([
    appointmentService.fetchAppointments(range),
    scheduleBlockService.fetchBlocksBetween({ ...range, employeeId }),
    // Sem os horários atuais, buscar antes de calcular
    useCompanyStore.getState().isFresh ? undefined : useCompanyStore.getState().fetchCompany(),
    useEmployeeStore.getState().isFresh ? undefined : useEmployeeStore.getState().fetchEmployees(),
  ]);
  const { company, isFresh: isCompanyFresh } = useCompanyStore.getState();
  const { employees, isFresh: isTeamFresh } = useEmployeeStore.getState();
  const employee = employees.find(({ id }) => id === employeeId);
  if (!company || !employee || !isCompanyFresh || !isTeamFresh) throw new Error('Horários indisponíveis');
  return (date) => ({
    hours: getHoursOfDate(date, company.operating_hours, employee.working_hours),
    blocks: blocks.filter(({ start_date, end_date }) => start_date <= date && end_date >= date),
    appointments: appointments.filter(({ appointment_date }) => appointment_date === date),
    employeeId,
  });
}

interface DayScheduleOptions {
  date: string;
  employeeId: string;
  ignoreId?: string;
}

export async function loadDaySchedule({ date, employeeId, ignoreId }: DayScheduleOptions): Promise<DaySchedule> {
  const scheduleOf = await loadSchedules([date], employeeId);
  return { ...scheduleOf(date), ignoreId };
}
