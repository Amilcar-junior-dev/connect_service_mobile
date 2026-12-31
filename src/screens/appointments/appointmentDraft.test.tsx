import React from 'react';

import { Alert } from 'react-native';

import { router } from 'expo-router';

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { Employee } from '~/models/employee.model';
import { appointmentService } from '~/services/appointmentService';
import { clientService } from '~/services/clientService';
import { companyService } from '~/services/companyService';
import { employeeService } from '~/services/employeeService';
import { scheduleBlockService } from '~/services/scheduleBlockService';
import { serviceCatalogService } from '~/services/serviceCatalogService';
import { discardDraft } from '~/store/draftReminder';
import { useAuthStore } from '~/store/useAuthStore';
import { useCompanyStore } from '~/store/useCompanyStore';
import { useDraftStore } from '~/store/useDraftStore';
import { useEmployeeStore } from '~/store/useEmployeeStore';
import { useServiceStore } from '~/store/useServiceStore';
import { useToastStore } from '~/store/useToastStore';
import { DraftContent } from '~/utils/appointmentDraft';
import { openNewAppointment } from '~/utils/openNewAppointment';
import { answerAlert, booking, bruno, caio, company, lastAlert } from '~/utils/testing/appointmentFixtures';

import ApointmentScreen from './appointments.view';
import { AppointmentFormOptions } from './appointmentsViewModel';

jest.mock('~/services/clientService', () => ({ clientService: { fetchClients: jest.fn() } }));
jest.mock('~/services/serviceCatalogService', () => ({ serviceCatalogService: { fetchServices: jest.fn() } }));
jest.mock('~/services/employeeService', () => ({ employeeService: { fetchEmployees: jest.fn() } }));
jest.mock('~/services/companyService', () => ({ companyService: { getCompanyByOwner: jest.fn() } }));
jest.mock('~/services/scheduleBlockService', () => ({ scheduleBlockService: { fetchBlocksBetween: jest.fn() } }));
jest.mock('~/services/appointmentService', () => ({
  ...jest.requireActual('~/services/appointmentService'),
  appointmentService: {
    fetchAppointments: jest.fn(), save: jest.fn(), saveSeries: jest.fn(), fetchFollowing: jest.fn(async () => []),
  },
}));
jest.mock('~/utils/localDate', () => ({ ...jest.requireActual('~/utils/localDate'), todayIso: () => '2027-01-05' }));

const service = jest.mocked(appointmentService);
const corte = { id: 's1', label: 'Corte', price: 50, duration: { hours: 0, minutes: 30 } };
const content: DraftContent = {
  form: {
    client: { id: 'k1', label: 'Ana Lima' }, services: [corte], employee: { id: 'e1', label: 'Bruno' },
    date: '2027-01-15', time: '10:00', total: null, repeat: null, repeatUntil: '', notes: 'Chega cedo',
  },
  isEmployeeChosen: true,
  mainId: 'id-guardado',
  series: { id: 'serie-guardada', others: [], mayBeSaved: false },
};
const draft = () => useDraftStore.getState().draft;
const toastText = () => (useToastStore.getState().visible ? useToastStore.getState().description : null);
const save = (form: Partial<DraftContent['form']> = {}) =>
  useDraftStore.getState().saveContent({ ...content, form: { ...content.form, ...form } });

const open = async (options: AppointmentFormOptions = {}, team: Employee[] = [bruno, caio]) => {
  jest.mocked(employeeService.fetchEmployees).mockResolvedValue(team);
  const view = await render(<ApointmentScreen {...options} />);
  await waitFor(() => expect(useEmployeeStore.getState().isFresh).toBe(true));
  await act(async () => undefined);
  return view;
};
const press = async (text: string) => {
  await fireEvent.press(screen.getByText(text));
};

/** O nome também está na lista de opções: quem diz se há alguém escolhido é o texto do campo. */
const isClientEmpty = () => screen.queryByText('Selecione uma opção') !== null;

beforeEach(async () => {
  jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  await act(async () => {
    discardDraft();
    useEmployeeStore.getState().clearEmployees();
    useServiceStore.setState({ services: [] });
    useCompanyStore.setState({ company, isFresh: true, hasLoadError: false, isLoading: false });
    useToastStore.setState({ visible: false, description: '' });
  });
  jest.mocked(companyService.getCompanyByOwner).mockResolvedValue(company as never);
  jest.mocked(clientService.fetchClients).mockResolvedValue([{ id: 'k1', name: 'Ana Lima', phone: '1' }]);
  jest.mocked(serviceCatalogService.fetchServices).mockResolvedValue([
    { id: 's1', name: 'Corte', price: 50, duration_minutes: 30 },
  ] as never);
  jest.mocked(scheduleBlockService.fetchBlocksBetween).mockResolvedValue([]);
  service.fetchAppointments.mockResolvedValue([]);
  service.save.mockResolvedValue('a1');
  service.saveSeries.mockResolvedValue(undefined);
});
afterEach(() => discardDraft());

it('reabrir o app traz de volta tudo o que foi preenchido, sem aviso', async () => {
  save({ repeat: 'weekly', repeatUntil: '15/02/2027', total: 'R$ 40,00' });
  await open();
  expect(isClientEmpty()).toBe(false);
  ['Ana Lima', 'Bruno', '15/01/2027 às 10:00'].forEach((text) =>
    expect(screen.getAllByText(text).length).toBeGreaterThan(0)
  );
  expect(screen.getAllByText('Corte').length).toBeGreaterThan(0);
  expect(screen.getByDisplayValue('Chega cedo')).toBeTruthy();
  expect(screen.getByDisplayValue('15/02/2027')).toBeTruthy();
  expect(screen.getByLabelText('Valor total').props.value).toContain('40,00');
  expect(toastText()).toBeNull();
});

it('cada mudança fica gravada no aparelho', async () => {
  const view = await open();
  await fireEvent.changeText(screen.getByPlaceholderText('Digite aqui alguma observação'), 'Trazer foto');
  expect(draft()?.form.notes).toBe('Trazer foto');
  await view.unmount();
  // O app fecha: a memória se perde, e só volta o que foi gravado
  const { name = '', storage } = useDraftStore.persist.getOptions();
  const saved = await storage?.getItem(name);
  useDraftStore.setState({ draft: null });
  if (saved) storage?.setItem(name, saved);
  await useDraftStore.persist.rehydrate();
  await open();
  expect(screen.getByDisplayValue('Trazer foto')).toBeTruthy();
  await fireEvent.changeText(screen.getByDisplayValue('Trazer foto'), '');
  expect(draft()).toBeNull();
  expect(screen.queryByText('Limpar')).toBeNull();
});

it('sair da tela começa a contagem do aviso, e voltar cancela', async () => {
  const view = await open();
  await fireEvent.changeText(screen.getByPlaceholderText('Digite aqui alguma observação'), 'Trazer foto');
  expect(draft()?.remindAt).toBeNull();
  await view.unmount();
  expect(draft()?.remindAt).toBeGreaterThan(Date.now());
  await open();
  expect(draft()?.remindAt).toBeNull();
});

it('data sugerida e profissional escolhido pelo app não criam rascunho; o escolhido pelo dono cria', async () => {
  const view = await open({ initialDate: '2027-01-20', requestId: '1' }, [bruno]);
  await waitFor(() => expect(screen.queryByText('Selecione o profissional')).toBeNull());
  expect(screen.getByText('20/01/2027, escolha a hora')).toBeTruthy();
  expect(draft()).toBeNull();
  expect(screen.queryByText('Limpar')).toBeNull();
  await view.unmount();

  await act(async () => useEmployeeStore.getState().clearEmployees());
  await open();
  await press('Selecione o profissional');
  await press('Caio');
  expect(draft()).toMatchObject({ isEmployeeChosen: true, form: { employee: { id: 'e2' } } });
});

it('Limpar confirma antes: cancelar mantém, confirmar esvazia', async () => {
  save();
  await open();
  await press('Limpar');
  expect(lastAlert()?.[0]).toBe('Limpar o agendamento?');
  await answerAlert('Cancelar');
  expect(isClientEmpty()).toBe(false);
  await press('Limpar');
  await answerAlert('Limpar');
  expect(isClientEmpty()).toBe(true);
  expect(screen.queryByDisplayValue('Chega cedo')).toBeNull();
  expect(screen.getByText('Selecionar data e hora')).toBeTruthy();
  expect(draft()).toBeNull();
});

describe('+ com rascunho', () => {
  const plus = () => act(async () => void openNewAppointment('2027-01-20'));

  it('Cancelar não muda nada, e Continuar mantém a data do rascunho', async () => {
    save();
    await open();
    await plus();
    expect(lastAlert()).toMatchObject({ 0: 'Agendamento não salvo', 1: 'Ana Lima · Corte. Quer continuar de onde parou?' });
    await answerAlert('Cancelar');
    expect(router.navigate).not.toHaveBeenCalled();
    await plus();
    await answerAlert('Continuar');
    expect(router.navigate).toHaveBeenCalledWith({ pathname: '/(private)/(tabs)/appointment', params: {} });
    expect(screen.getByText('15/01/2027 às 10:00')).toBeTruthy();
  });

  it('Começar outro abre vazio, com a data tocada', async () => {
    save();
    const view = await open();
    await plus();
    await answerAlert('Começar outro');
    expect(router.navigate).toHaveBeenCalledWith(
      expect.objectContaining({ params: expect.objectContaining({ date: '2027-01-20' }) })
    );
    await view.rerender(<ApointmentScreen initialDate="2027-01-20" requestId="2" />);
    expect(isClientEmpty()).toBe(true);
    expect(screen.getByText('20/01/2027, escolha a hora')).toBeTruthy();
    expect(draft()).toBeNull();
  });

  it('sem rascunho, abre direto', async () => {
    await plus();
    expect(Alert.alert).not.toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalled();
  });
});

describe('ao restaurar', () => {
  it('dia que já passou sai com aviso; hoje continua', async () => {
    save({ date: '2027-01-04' });
    const view = await open();
    expect(screen.getByText('Selecionar data e hora')).toBeTruthy();
    expect(toastText()).toContain('já passou');
    await view.unmount();
    save({ date: '2027-01-05', time: '08:00' });
    await open();
    expect(screen.getByText('05/01/2027 às 08:00')).toBeTruthy();
  });

  it('cliente e serviço que não existem mais saem, com um aviso só', async () => {
    save({ date: '2027-01-04' });
    jest.mocked(clientService.fetchClients).mockResolvedValue([]);
    jest.mocked(serviceCatalogService.fetchServices).mockResolvedValue([]);
    await open();
    expect(isClientEmpty()).toBe(true);
    expect(screen.queryByText('Corte')).toBeNull();
    expect(toastText()).toMatch(/já passou.*cliente.*não existe mais.*serviço.*não existe mais/);
    // A nota continua
    expect(screen.getByDisplayValue('Chega cedo')).toBeTruthy();
  });

  it('sem internet, nada é removido', async () => {
    save();
    jest.mocked(clientService.fetchClients).mockRejectedValue(new Error('sem rede'));
    jest.mocked(serviceCatalogService.fetchServices).mockRejectedValue(new Error('sem rede'));
    await open();
    expect(isClientEmpty()).toBe(false);
    expect(screen.getAllByText('Corte').length).toBeGreaterThan(0);
  });
});

describe('envio', () => {
  const submit = () => press('Salvar Agendamento');

  it('salvar apaga o rascunho e esvazia o formulário', async () => {
    save();
    await open();
    await submit();
    await waitFor(() => expect(service.save).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(draft()).toBeNull());
    expect(isClientEmpty()).toBe(true);
  });

  it('sem resposta e com o app reaberto, o novo envio usa os mesmos ids', async () => {
    save();
    service.save.mockRejectedValueOnce(new Error('sem rede'));
    const view = await open();
    await submit();
    await waitFor(() => expect(toastText()).toContain('Não foi possível salvar'));
    await view.unmount();
    await open();
    await submit();
    await waitFor(() => expect(service.save).toHaveBeenCalledTimes(2));
    expect(service.save.mock.calls.map(([{ id }]) => id)).toEqual(['id-guardado', 'id-guardado']);
  });

  it('repetição sem resposta e com o app fechado durante o envio usa os mesmos ids', async () => {
    save({ repeat: 'weekly', repeatUntil: '29/01/2027' });
    service.saveSeries.mockReturnValueOnce(new Promise(() => undefined));
    const view = await open();
    await submit();
    await waitFor(() => expect(service.saveSeries).toHaveBeenCalledTimes(1));
    // Gravado antes da resposta: o app pode ser fechado agora
    expect(draft()?.series.mayBeSaved).toBe(true);
    await view.unmount();
    await open();
    await submit();
    await waitFor(() => expect(service.saveSeries).toHaveBeenCalledTimes(2));
    const [first, second] = service.saveSeries.mock.calls.map(([input]) => input);
    expect(second.seriesId).toBe('serie-guardada');
    expect(second.items).toEqual(first.items);
    expect(first.items).toHaveLength(3);
  });
});

it('a edição não cria rascunho nem mexe no que existe', async () => {
  save();
  const before = draft();
  await open({ appointment: { ...booking, notes: 'Nota antiga' } });
  await fireEvent.changeText(screen.getByDisplayValue('Nota antiga'), 'Nota nova');
  expect(screen.queryByText('Limpar')).toBeNull();
  expect(draft()).toEqual(before);
});

it('sair da edição com mudança não salva pede confirmação', async () => {
  const listeners: Record<string, (event: unknown) => void> = {};
  const navigation = {
    setOptions: jest.fn(),
    dispatch: jest.fn(),
    addListener: jest.fn((type: string, listener: (event: unknown) => void) => {
      listeners[type] = listener;
      return () => delete listeners[type];
    }),
  };
  const spy = jest.spyOn(jest.requireMock('expo-router'), 'useNavigation').mockReturnValue(navigation as never);
  useAuthStore.setState({ token: 'token' });
  await open({ appointment: { ...booking, notes: 'Nota antiga' } });
  expect(listeners.beforeRemove).toBeUndefined();
  await fireEvent.changeText(screen.getByDisplayValue('Nota antiga'), 'Nota nova');
  const preventDefault = jest.fn();
  listeners.beforeRemove({ preventDefault, data: { action: { type: 'GO_BACK' } } });
  expect(preventDefault).toHaveBeenCalled();
  expect(lastAlert()?.[0]).toBe('Descartar mudanças?');
  spy.mockRestore();
  useAuthStore.setState({ token: null });
});
