import { Alert, AlertButton } from 'react-native';

import { act } from '@testing-library/react-native';

import { Appointment } from '~/models/appointment.model';
import { Company } from '~/models/company.model';
import { Employee } from '~/models/employee.model';

/** Só para testes. */
export const TODAY = '2027-01-05';

const everyDay = { active: true, startHours: 9, startMinutes: 0, endHours: 18, endMinutes: 0, break: null };
export const company = {
  id: 'c1',
  operating_hours: Object.fromEntries(
    ['segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'].map((day) => [day, everyDay])
  ),
} as unknown as Company;

export const bruno: Employee = {
  id: 'e1', name: 'Bruno', phone: null, avatar_url: null, active: true,
  is_owner: true, all_services: true, service_ids: [], working_hours: null,
};
export const caio: Employee = { ...bruno, id: 'e2', name: 'Caio', is_owner: false, all_services: false, service_ids: ['s1'] };

export const booking: Appointment = {
  id: 'a1', client_id: 'k1', client_name: 'Ana', employee_id: 'e1', employee_name: 'Bruno',
  appointment_date: TODAY, start_time: '10:00', end_time: '10:30', status: 'confirmed',
  total_price: 50, original_price: 50, payment_method: null, notes: null, series_id: null, updated_at: '2027-01-01T10:00:00+00:00',
  services: [{ service_id: 's1', name: 'Corte', price: 50, duration_minutes: 30 }],
};

export const lastAlert = () => jest.mocked(Alert.alert).mock.calls.at(-1);
export const answerAlert = async (text: string) => {
  const button = (lastAlert()?.[2] as AlertButton[]).find((option) => option.text === text);
  await act(async () => {
    button?.onPress?.();
  });
};
