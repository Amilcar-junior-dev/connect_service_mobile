import { appointmentService } from '~/services/appointmentService';
import { scheduleBlockService } from '~/services/scheduleBlockService';
import { DaySchedule, getHoursOfDate } from '~/utils/availability';

import { useCompanyStore } from './useCompanyStore';
import { useEmployeeStore } from './useEmployeeStore';

interface DayScheduleOptions {
  date: string;
  employeeId: string;
  ignoreId?: string;
}

/** Busca no banco tudo o que define os horários do profissional no dia. Lança erro se algo faltar. */
export async function loadDaySchedule({ date, employeeId, ignoreId }: DayScheduleOptions): Promise<DaySchedule> {
  const [appointments, blocks] = await Promise.all([
    appointmentService.fetchAppointments({ from: date, to: date }),
    scheduleBlockService.fetchBlocksOfDay(date, employeeId),
    // Sem os horários atuais, buscar antes de calcular
    useCompanyStore.getState().isFresh ? undefined : useCompanyStore.getState().fetchCompany(),
    useEmployeeStore.getState().isFresh ? undefined : useEmployeeStore.getState().fetchEmployees(),
  ]);
  const { company, isFresh: isCompanyFresh } = useCompanyStore.getState();
  const { employees, isFresh: isTeamFresh } = useEmployeeStore.getState();
  const employee = employees.find(({ id }) => id === employeeId);
  if (!company || !employee || !isCompanyFresh || !isTeamFresh) throw new Error('Horários indisponíveis');
  return {
    hours: getHoursOfDate(date, company.operating_hours, employee.working_hours),
    blocks,
    appointments,
    employeeId,
    ignoreId,
  };
}
