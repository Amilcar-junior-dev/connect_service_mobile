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

describe('pelo link', () => {
  const fromLink: Partial<Appointment> = {
    source: 'link', client_name_given: 'Aninha', client_notes: 'Franja mais comprida', notes: 'Trazer a cera',
    client_question: 'Máquina ou tesoura?', client_answer: 'Tesoura', expected_payment_method: 'pix',
  };
  const canceledByClient: Partial<Appointment> = { ...fromLink, status: 'canceled', link_canceled_at: '2027-01-04T15:10:00' };

  it('[TDD-11] a etiqueta só aparece no que veio do link', async () => {
    await open(fromLink);
    expect(screen.getByText('Pelo link')).toBeTruthy();
  });

  it('[TDD-11] agendamento feito no app não mostra nada do link', async () => {
    await open({ source: 'app' });
    for (const text of ['Pelo link', 'Nome informado', 'Observação do cliente', 'Pagamento previsto', 'Cancelado pelo cliente em']) {
      expect(screen.queryByText(text)).toBeNull();
    }
  });

  it('[TDD-14] mostra nome informado, observação e resposta, separados da nota do dono', async () => {
    await open(fromLink);
    for (const text of ['Nome informado', 'Aninha', 'Observação do cliente', 'Franja mais comprida', 'Máquina ou tesoura?', 'Tesoura', 'Nota', 'Trazer a cera']) {
      expect(screen.getByText(text)).toBeTruthy();
    }
  });

  it('[TDD-14] pergunta sem resposta não aparece', async () => {
    await open({ ...fromLink, client_answer: null });
    expect(screen.queryByText('Máquina ou tesoura?')).toBeNull();
  });

  it('[TDD-19] a forma prevista já vem marcada e é gravada ao concluir', async () => {
    await open(fromLink);
    expect(screen.getByText('Pagamento previsto')).toBeTruthy();
    expect(screen.getByLabelText('Pix').props.accessibilityState.selected).toBe(true);
    await press('Concluir');
    expect(service.changeStatus).toHaveBeenCalledWith(expect.objectContaining({ to: 'completed', paymentMethod: 'pix' }));
  });

  it('[TDD-19] desmarcar vale mesmo se a tela recarregar', async () => {
    await open(fromLink);
    await press('Pix');
    await act(async () => useAppointmentStore.getState().refresh());
    await waitFor(() => expect(isDisabled('Concluir')).toBe(false));
    expect(screen.getByLabelText('Pix').props.accessibilityState.selected).toBe(false);
    await press('Concluir');
    expect(service.changeStatus).toHaveBeenCalledWith(expect.objectContaining({ paymentMethod: null }));
  });

  it('[TDD-19] trocar a forma vale', async () => {
    await open(fromLink);
    await press('Dinheiro');
    await press('Concluir');
    expect(service.changeStatus).toHaveBeenCalledWith(expect.objectContaining({ paymentMethod: 'cash' }));
  });

  it('[TDD-19] fora do atendimento em aberto, a forma prevista não aparece', async () => {
    await open({ ...fromLink, status: 'completed', payment_method: 'cash' });
    expect(screen.queryByText('Pagamento previsto')).toBeNull();
    expect(screen.getByText('Dinheiro')).toBeTruthy();
  });

  it('[TDD-35] desfazer o cancelamento do cliente pede confirmação', async () => {
    await open(canceledByClient);
    expect(screen.getByText('Cancelado pelo cliente em')).toBeTruthy();
    expect(screen.getByText('4 de janeiro, 15:10')).toBeTruthy();
    await press('Desfazer e voltar para confirmado');
    expect(lastAlert()?.[1]).toBe('Foi o cliente que cancelou. Combine com ele antes. O link dele volta a mostrar o agendamento como confirmado.');
    await answerAlert('Voltar');
    expect(service.changeStatus).not.toHaveBeenCalled();
    await press('Desfazer e voltar para confirmado');
    await answerAlert('Confirmar');
    expect(service.changeStatus).toHaveBeenCalledWith(expect.objectContaining({ from: 'canceled', to: 'confirmed' }));
  });

  it('[TDD-35] cancelado pelo dono volta sem perguntar', async () => {
    await open({ ...fromLink, status: 'canceled', link_canceled_at: null });
    await press('Desfazer e voltar para confirmado');
    expect(service.changeStatus).toHaveBeenCalled();
  });
});
