import { Alert, AlertButton } from 'react-native';

import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { appointmentService } from '~/services/appointmentService';
import { scheduleBlockService } from '~/services/scheduleBlockService';
import { useCompanyStore } from '~/store/useCompanyStore';
import { useEmployeeStore } from '~/store/useEmployeeStore';
import { answerAlert, booking, bruno, company, lastAlert, TODAY } from '~/utils/testing/appointmentFixtures';
import { renderWithProviders } from '~/utils/testing/renderWithProviders';

import { ModalSelectDateTime } from './ModalSelectDateTime.view';

jest.mock('~/services/appointmentService', () => ({ appointmentService: { fetchAppointments: jest.fn() } }));
jest.mock('~/services/scheduleBlockService', () => ({ scheduleBlockService: { fetchBlocksBetween: jest.fn() } }));
jest.mock('~/utils/localDate', () => ({ ...jest.requireActual('~/utils/localDate'), todayIso: () => '2027-01-05' }));

const fetchDay = jest.mocked(appointmentService.fetchAppointments);
const onSelect = jest.fn();
const open = (extra = {}) =>
  renderWithProviders(
    <ModalSelectDateTime
      data={{ employeeId: 'e1', employeeName: 'Bruno', duration: 30, date: TODAY, time: null, onSelect, ...extra }}
    />
  );

beforeEach(() => {
  jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  useCompanyStore.setState({ company, isFresh: true });
  useEmployeeStore.setState({ employees: [bruno], isFresh: true });
  fetchDay.mockResolvedValue([booking]);
  jest.mocked(scheduleBlockService.fetchBlocksBetween).mockResolvedValue([]);
});

it('[TDD-10] horário livre é escolhido e confirmado', async () => {
  await open();
  await fireEvent.press(await screen.findByLabelText('10:30'));
  await fireEvent.press(screen.getByLabelText('Confirmar 10:30'));
  expect(onSelect).toHaveBeenCalledWith({ date: TODAY, time: '10:30', warnings: [] });
});

it('[TDD-10] horário ocupado explica o motivo e não pode ser escolhido', async () => {
  await open();
  await fireEvent.press(await screen.findByLabelText('10:15, indisponível'));
  expect(lastAlert()?.[1]).toMatch(/Ocupado com Ana, das 10:00 às 10:30\.\nPara usar este horário, remarque ou cancele/);
  expect((lastAlert()?.[2] as AlertButton[]).map(({ text }) => text)).toEqual(['Entendi']);
  await answerAlert('Entendi');
  expect(screen.getByLabelText('Escolha um horário').props.accessibilityState.disabled).toBe(true);
});

it('[TDD-10] hora que já veio escolhida e ficou ocupada não é confirmada', async () => {
  await open({ time: '09:45' });
  await screen.findByLabelText('10:30');
  await fireEvent.press(screen.getByLabelText('Confirmar 09:45'));
  expect(lastAlert()?.[1]).toMatch(/Ocupado com Ana/);
  expect(onSelect).not.toHaveBeenCalled();
  expect(screen.getByLabelText('Escolha um horário')).toBeTruthy();
});

it('[TDD-10] folga avisa e só entra depois de confirmar', async () => {
  jest.mocked(scheduleBlockService.fetchBlocksBetween).mockResolvedValue([
    { id: 'b1', employee_id: null, start_date: TODAY, end_date: TODAY, start_time: '14:00', end_time: '15:00', reason: null },
  ] as never);
  await open();
  const off = await screen.findByLabelText('14:00, indisponível');
  await fireEvent.press(off);
  await answerAlert('Cancelar');
  expect(screen.getByLabelText('Escolha um horário').props.accessibilityState.disabled).toBe(true);
  await fireEvent.press(off);
  await answerAlert('Marcar mesmo assim');
  await fireEvent.press(screen.getByLabelText('Confirmar 14:00'));
  expect(onSelect).toHaveBeenCalledWith({ date: TODAY, time: '14:00', warnings: ['Folga das 14:00 às 15:00.'] });
});

it('[TDD-05] o agendamento em edição não ocupa o próprio horário', async () => {
  await open({ ignoreId: 'a1' });
  expect(await screen.findByLabelText('10:15')).toBeTruthy();
});

it('[TDD-01] dia sem atendimento não lista horários', async () => {
  await open({ date: '2027-01-10' });
  expect(await screen.findByText('Não há atendimento neste dia.')).toBeTruthy();
  expect(screen.queryByLabelText('10:00')).toBeNull();
  expect(screen.getByText('Escolher outro horário')).toBeTruthy();
});

it('[TDD-19] sem carregar o dia, não deixa escolher', async () => {
  fetchDay.mockRejectedValueOnce(new Error('sem rede'));
  await open();
  expect(await screen.findByText('Não foi possível carregar os horários.')).toBeTruthy();
  expect(screen.queryByText('Escolher outro horário')).toBeNull();
  await act(async () => {
    fireEvent.press(screen.getByText('Tentar novamente'));
  });
  await waitFor(() => expect(screen.getByLabelText('10:30')).toBeTruthy());
});
