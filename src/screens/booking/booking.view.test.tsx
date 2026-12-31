import { Alert } from 'react-native';

import { router } from 'expo-router';

import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { Appointment } from '~/models/appointment.model';
import { appointmentService } from '~/services/appointmentService';
import { useAppointmentStore } from '~/store/useAppointmentStore';
import { useToastStore } from '~/store/useToastStore';
import { answerAlert, booking, lastAlert } from '~/utils/testing/appointmentFixtures';
import { renderWithProviders } from '~/utils/testing/renderWithProviders';

import { BookingScreen } from './booking.view';
import { EditBookingScreen } from './editBooking.view';

jest.mock('~/services/appointmentService', () => ({
  ...jest.requireActual('~/services/appointmentService'),
  appointmentService: {
    fetchAppointment: jest.fn(), fetchAppointments: jest.fn(), changeStatus: jest.fn(),
    fetchFollowing: jest.fn(), cancelMany: jest.fn(),
  },
}));

const service = jest.mocked(appointmentService);
const toastText = () => useToastStore.getState().description;
const press = async (label: string) => {
  await fireEvent.press(screen.getByLabelText(label));
};
const isDisabled = (label: string) => screen.getByLabelText(label).props.accessibilityState?.disabled === true;

const open = async (extra: Partial<Appointment> = {}) => {
  service.fetchAppointment.mockResolvedValue({ ...booking, ...extra });
  await renderWithProviders(<BookingScreen appointmentId="a1" />);
  await screen.findByText('Ana');
};

beforeEach(() => {
  jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  useAppointmentStore.getState().clearAppointments();
  useToastStore.setState({ visible: false, description: '' });
  service.fetchAppointments.mockResolvedValue([]);
  service.changeStatus.mockResolvedValue(undefined);
});

it('[TDD-13] conclui sem informar o pagamento', async () => {
  await open();
  await press('Concluir');
  expect(service.changeStatus).toHaveBeenCalledWith(
    expect.objectContaining({ id: 'a1', updatedAt: booking.updated_at, from: 'confirmed', to: 'completed', paymentMethod: null })
  );
  // Sem ajuste, não regrava o valor: outro aparelho pode ter mudado
  expect(service.changeStatus.mock.calls[0][0].total).toBeUndefined();
  expect(toastText()).toBe('Atendimento concluído!');
  // Relê o agendamento depois de gravar
  await waitFor(() => expect(service.fetchAppointment).toHaveBeenCalledTimes(2));
});

it('[TDD-13] conclui com pagamento e outro valor; tocar de novo desmarca', async () => {
  await open();
  await press('Dinheiro');
  await press('Dinheiro');
  await press('Pix');
  await fireEvent.changeText(screen.getByLabelText('Valor cobrado'), '4500');
  await press('Concluir');
  expect(service.changeStatus).toHaveBeenCalledWith(expect.objectContaining({ paymentMethod: 'pix', total: 45 }));
});

it('[TDD-13] apagar o valor não conclui por R$ 0,00', async () => {
  await open();
  await fireEvent.changeText(screen.getByLabelText('Valor cobrado'), '');
  await press('Concluir');
  expect(service.changeStatus.mock.calls[0][0].total).toBeUndefined();
});

it('[TDD-13] enquanto relê o agendamento, nada pode ser gravado', async () => {
  await open();
  service.fetchAppointment.mockReturnValue(new Promise(() => undefined));
  await act(async () => useAppointmentStore.getState().refresh());
  await press('Concluir');
  expect(isDisabled('Concluir')).toBe(true);
  expect(service.changeStatus).not.toHaveBeenCalled();
});

it.each([
  ['Cancelar agendamento', 'canceled'],
  ['Não compareceu', 'no_show'],
])('[TDD-13] %s só depois de confirmar', async (label, to) => {
  await open();
  await press(label);
  await answerAlert('Voltar');
  expect(service.changeStatus).not.toHaveBeenCalled();
  await press(label);
  await answerAlert('Confirmar');
  expect(service.changeStatus).toHaveBeenCalledWith(expect.objectContaining({ from: 'confirmed', to }));
});

it.each(['completed', 'canceled', 'no_show'] as const)('[TDD-13] %s só pode ser desfeito', async (status) => {
  await open({ status });
  expect(screen.queryByLabelText('Editar ou remarcar')).toBeNull();
  expect(screen.queryByLabelText('Concluir')).toBeNull();
  await press('Desfazer e voltar para confirmado');
  expect(service.changeStatus).toHaveBeenCalledWith(expect.objectContaining({ from: status, to: 'confirmed' }));
});

it('[TDD-13] desfazer com o horário já ocupado explica e não volta', async () => {
  await open({ status: 'canceled' });
  service.changeStatus.mockRejectedValueOnce({ code: 'AG001' });
  await press('Desfazer e voltar para confirmado');
  expect(lastAlert()?.[0]).toBe('Horário ocupado');
  await answerAlert('Entendi');
  expect(service.changeStatus).toHaveBeenCalledTimes(1);
  expect(screen.getByText('Cancelado')).toBeTruthy();
});

it('[TDD-13] mudança em outro aparelho avisa e mostra a situação atual', async () => {
  await open();
  service.changeStatus.mockRejectedValue({ code: 'AG004' });
  service.fetchAppointment.mockResolvedValue({ ...booking, status: 'canceled' });
  await press('Concluir');
  expect(toastText()).toMatch(/mudou em outro aparelho/);
  expect(await screen.findByText('Cancelado')).toBeTruthy();
});

it('[TDD-20] dois toques em concluir gravam uma vez', async () => {
  await open();
  const button = screen.getByLabelText('Concluir');
  await act(async () => {
    fireEvent.press(button);
    fireEvent.press(button);
  });
  expect(service.changeStatus).toHaveBeenCalledTimes(1);
});

it('[TDD-19] sem internet mostra o último salvo, sem deixar alterar', async () => {
  useAppointmentStore.setState({ months: { '2027-01': [booking] } });
  service.fetchAppointment.mockRejectedValue(new Error('sem rede'));
  await renderWithProviders(<BookingScreen appointmentId="a1" />);
  expect(await screen.findByText(/últimos dados salvos/)).toBeTruthy();
  expect(screen.getByText('Ana')).toBeTruthy();
  for (const label of ['Concluir', 'Editar ou remarcar', 'Não compareceu', 'Cancelar agendamento']) {
    expect([label, isDisabled(label)]).toEqual([label, true]);
  }
});

it('[TDD-19] sem internet e sem nada salvo oferece tentar de novo', async () => {
  service.fetchAppointment.mockRejectedValueOnce(new Error('sem rede'));
  await renderWithProviders(<BookingScreen appointmentId="a1" />);
  expect(await screen.findByText('Não foi possível carregar o agendamento.')).toBeTruthy();
  service.fetchAppointment.mockResolvedValue(booking);
  await fireEvent.press(screen.getByText('Tentar novamente'));
  expect(await screen.findByText('Ana')).toBeTruthy();
});

it('[TDD-13] abre a edição, que recusa quem já foi concluído', async () => {
  await open();
  await press('Editar ou remarcar');
  expect(router.navigate).toHaveBeenCalledWith({ pathname: '/booking/edit/[id]', params: { id: 'a1' } });
  await screen.unmount();
  service.fetchAppointment.mockResolvedValue({ ...booking, status: 'completed' });
  await renderWithProviders(<EditBookingScreen appointmentId="a1" />);
  expect(await screen.findByText('Este agendamento não pode mais ser editado.')).toBeTruthy();
});

describe('repetição', () => {
  const next = { ...booking, id: 'a2', series_id: 'r1', appointment_date: '2027-01-12', updated_at: 'v2' };

  it('[TDD-24] cancelar este e os próximos', async () => {
    service.fetchFollowing.mockResolvedValue([next]);
    service.cancelMany.mockResolvedValue(undefined);
    await open({ series_id: 'r1' });
    expect(screen.getByText('Faz parte de uma repetição')).toBeTruthy();
    await press('Cancelar agendamento');
    await answerAlert('Voltar');
    expect(service.cancelMany).not.toHaveBeenCalled();
    await press('Cancelar agendamento');
    await answerAlert('Este e os próximos');
    expect(service.cancelMany.mock.calls[0][0].map(({ id }) => id)).toEqual(['a1', 'a2']);
    expect(toastText()).toBe('2 agendamentos cancelados!');
  });

  it('[TDD-24] cancelar só este', async () => {
    service.fetchFollowing.mockResolvedValue([next]);
    await open({ series_id: 'r1' });
    await press('Cancelar agendamento');
    await answerAlert('Só este');
    expect(service.cancelMany.mock.calls[0][0].map(({ id }) => id)).toEqual(['a1']);
  });

  it('[TDD-24] sem conseguir ver os próximos, não cancela', async () => {
    service.fetchFollowing.mockRejectedValue(new Error('sem rede'));
    await open({ series_id: 'r1' });
    await press('Cancelar agendamento');
    expect(service.cancelMany).not.toHaveBeenCalled();
    expect(toastText()).toMatch(/Não foi possível/);
  });
});
