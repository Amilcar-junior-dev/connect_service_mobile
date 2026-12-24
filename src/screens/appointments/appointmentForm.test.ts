import { Alert } from 'react-native';

import { router } from 'expo-router';

import { act, renderHook, waitFor } from '@testing-library/react-native';

import { CustomSelectOption } from '~/components/inputs/selectInput/customSelectDropdown.scheme';
import { Appointment } from '~/models/appointment.model';
import { Employee } from '~/models/employee.model';
import { appointmentService } from '~/services/appointmentService';
import { companyService } from '~/services/companyService';
import { employeeService } from '~/services/employeeService';
import { scheduleBlockService } from '~/services/scheduleBlockService';
import { serviceCatalogService } from '~/services/serviceCatalogService';
import { bumpAccountVersion } from '~/store/accountVersion';
import { useAgendaStore } from '~/store/useAgendaStore';
import { useCompanyStore } from '~/store/useCompanyStore';
import { useEmployeeStore } from '~/store/useEmployeeStore';
import { useModalStore } from '~/store/useModalStore';
import { useServiceStore } from '~/store/useServiceStore';
import { useToastStore } from '~/store/useToastStore';
import { answerAlert, booking, bruno, caio, company, lastAlert, TODAY } from '~/utils/testing/appointmentFixtures';

import { AppointmentFormOptions, useAppointmentViewModel } from './appointmentsViewModel';

jest.mock('~/services/clientService', () => ({ clientService: { fetchClients: jest.fn(async () => []) } }));
jest.mock('~/services/serviceCatalogService', () => ({ serviceCatalogService: { fetchServices: jest.fn() } }));
jest.mock('~/services/employeeService', () => ({ employeeService: { fetchEmployees: jest.fn() } }));
jest.mock('~/services/companyService', () => ({ companyService: { getCompanyByOwner: jest.fn() } }));
jest.mock('~/services/scheduleBlockService', () => ({ scheduleBlockService: { fetchBlocksOfDay: jest.fn() } }));
jest.mock('~/services/appointmentService', () => ({
  ...jest.requireActual('~/services/appointmentService'),
  appointmentService: { fetchAppointments: jest.fn(), save: jest.fn() },
}));
jest.mock('~/utils/localDate', () => ({ ...jest.requireActual('~/utils/localDate'), todayIso: () => '2027-01-05' }));

const service = jest.mocked(appointmentService);
const toastText = () => useToastStore.getState().description;
const ana: CustomSelectOption = { id: 'k1', label: 'Ana' };

const setup = async (team: Employee[] = [bruno], options: AppointmentFormOptions = {}) => {
  jest.mocked(employeeService.fetchEmployees).mockResolvedValue(team);
  const { result, rerender } = await renderHook((props: AppointmentFormOptions) => useAppointmentViewModel(props), {
    initialProps: options,
  });
  await waitFor(() => expect(result.current.canSave).toBe(true));
  await waitFor(() => expect(result.current.serviceOptions.length).toBeGreaterThan(1));
  const vm = () => result.current;
  return {
    vm,
    rerender,
    choose: (...ids: string[]) =>
      act(async () => {
        vm().onChangeServices(vm().serviceOptions.filter(({ id }) => ids.includes(String(id))));
      }),
    pickTime: async (time: string, warnings: string[] = []) => {
      await act(async () => vm().openDateTime());
      const { modalData } = useModalStore.getState();
      await act(async () => (modalData?.onSelect as (choice: object) => void)({ date: TODAY, time, warnings }));
    },
    setClient: () => act(async () => vm().methods.setValue('client', ana)),
    submit: () =>
      act(async () => {
        vm().onSubmit();
      }),
  };
};

/** Formulário preenchido: Ana, Corte, Bruno, às 10:00. */
const filled = async (warnings: string[] = []) => {
  const form = await setup();
  await form.setClient();
  await form.choose('s1');
  await form.pickTime('10:00', warnings);
  return form;
};

beforeEach(() => {
  jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  useEmployeeStore.getState().clearEmployees();
  useServiceStore.setState({ services: [] });
  useCompanyStore.setState({ company, isFresh: true, hasLoadError: false, isLoading: false });
  useToastStore.setState({ visible: false, description: '' });
  useModalStore.getState().closeModal();
  jest.mocked(companyService.getCompanyByOwner).mockResolvedValue(company as never);
  jest.mocked(serviceCatalogService.fetchServices).mockResolvedValue([
    { id: 's1', name: 'Corte', price: 50, duration_minutes: 30 },
    { id: 's2', name: 'Barba', price: 30, duration_minutes: 30 },
  ] as never);
  jest.mocked(scheduleBlockService.fetchBlocksOfDay).mockResolvedValue([]);
  service.fetchAppointments.mockResolvedValue([]);
  service.save.mockResolvedValue('a1');
});

describe('profissional', () => {
  it('[TDD-09] o único apto já vem escolhido', async () => {
    const { vm, choose } = await setup([bruno, caio, { ...bruno, id: 'e3', active: false }]);
    await choose('s1');
    expect(vm().employeeOptions.map(({ label }) => label)).toEqual(['Bruno', 'Caio']);
    expect(vm().employee).toBeNull();
    await choose('s1', 's2');
    expect(vm().employeeOptions.map(({ label }) => label)).toEqual(['Bruno']);
    expect(vm().employee).toMatchObject({ id: 'e1', label: 'Bruno' });
  });

  it('[TDD-09] nenhum apto explica e não salva', async () => {
    const { vm, choose, setClient, submit } = await setup([caio]);
    await setClient();
    await choose('s1', 's2');
    expect(vm().hasNoEmployee).toBe(true);
    expect(vm().employee).toBeNull();
    await submit();
    expect(service.save).not.toHaveBeenCalled();
  });

  it('[TDD-09] todos os campos obrigatórios são cobrados', async () => {
    const { vm, submit } = await setup([bruno, caio]);
    await submit();
    const required = ['client', 'employee', 'services', 'time'] as const;
    expect(required.filter((name) => vm().methods.getFieldState(name).invalid)).toEqual(required);
    expect(service.save).not.toHaveBeenCalled();
  });
});

describe('horário', () => {
  it('[TDD-10] horário livre grava sem perguntar', async () => {
    const { submit } = await filled();
    await submit();
    expect(Alert.alert).not.toHaveBeenCalled();
    expect(service.save).toHaveBeenCalledWith({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/), updatedAt: null, price: 50, minutes: 30, clientId: 'k1', employeeId: 'e1', date: TODAY, startTime: '10:00',
      serviceIds: ['s1'], total: null, notes: null,
    });
  });

  it('[TDD-10] horário que ficou ocupado explica e não grava', async () => {
    const { vm, submit } = await filled();
    service.fetchAppointments.mockResolvedValue([{ ...booking, id: 'a9', client_id: 'k9', client_name: 'Rui' }]);
    await submit();
    expect(lastAlert()?.[1]).toMatch(/Ocupado com Rui, das 10:00 às 10:30/);
    await answerAlert('Entendi');
    expect(service.save).not.toHaveBeenCalled();
    expect(vm()).toMatchObject({ client: ana, time: '10:00' });
  });

  it('[TDD-10] aviso já confirmado na escolha não pergunta de novo', async () => {
    const { submit } = await filled(['Folga o dia todo.']);
    jest.mocked(scheduleBlockService.fetchBlocksOfDay).mockResolvedValue([
      { id: 'b1', employee_id: null, start_date: TODAY, end_date: TODAY, start_time: null, end_time: null, reason: null },
    ] as never);
    await submit();
    expect(Alert.alert).not.toHaveBeenCalled();
    expect(service.save).toHaveBeenCalledTimes(1);
  });

  it('[TDD-10] escolher outro dia pela Home descarta a hora e o aviso confirmado', async () => {
    const { vm, rerender, submit } = await filled(['Folga o dia todo.']);
    await rerender({ initialDate: '2027-01-07', requestId: '1' });
    expect(vm()).toMatchObject({ date: '2027-01-07', time: null, client: ana });
    await submit();
    expect(service.save).not.toHaveBeenCalled();
  });

  it('[TDD-10] serviço alterado depois de escolhido atualiza valor e confere a duração nova', async () => {
    const { vm, pickTime, submit } = await filled();
    await pickTime('17:30');
    const [corte] = useServiceStore.getState().services;
    await act(async () =>
      useServiceStore.setState({ services: [{ ...corte, service_value: 60, time_hours: 1, time_minuts: 0 }] })
    );
    expect(vm()).toMatchObject({ sum: 60, duration: 60 });
    expect(toastText()).toMatch(/foi alterado/);
    await submit();
    expect(lastAlert()?.[1]).toMatch(/Fora do expediente/);
    await answerAlert('Marcar');
    expect(service.save).toHaveBeenCalledWith(expect.objectContaining({ price: 60, minutes: 60 }));
  });

  it('[TDD-10] cliente com outro profissional no mesmo horário só avisa', async () => {
    const { submit } = await filled();
    service.fetchAppointments.mockResolvedValue([{ ...booking, id: 'a9', employee_id: 'e2', employee_name: 'Caio' }]);
    await submit();
    expect(lastAlert()?.[1]).toBe('Ana já tem atendimento com Caio, das 10:00 às 10:30.');
    await answerAlert('Marcar');
    expect(service.save).toHaveBeenCalledTimes(1);
  });

  it('[TDD-11] recusa do banco explica e mantém o formulário', async () => {
    const { vm, submit } = await filled();
    service.save.mockRejectedValueOnce({ code: 'AG001' });
    await submit();
    expect(lastAlert()?.[0]).toBe('Horário ocupado');
    await answerAlert('Entendi');
    expect(vm()).toMatchObject({ client: ana, date: TODAY, time: '10:00' });
    expect(service.save).toHaveBeenCalledTimes(1);
  });

  it('[TDD-11] sem conseguir conferir o horário, não grava', async () => {
    const { vm, submit } = await filled();
    service.fetchAppointments.mockRejectedValue(new Error('sem rede'));
    await submit();
    expect(service.save).not.toHaveBeenCalled();
    expect(toastText()).toBe('Não foi possível salvar. Tente novamente.');
    expect(vm().client).toEqual(ana);
  });
});

describe('valor', () => {
  it('[TDD-12] acompanha a soma e guarda o ajuste', async () => {
    const { vm, submit } = await filled();
    expect(vm().totalText).toMatch(/50,00/);
    await act(async () => vm().setTotal('R$ 40,00'));
    expect(vm().isTotalAdjusted).toBe(true);
    expect(vm().sum).toBe(50);
    await submit();
    expect(service.save).toHaveBeenCalledWith(expect.objectContaining({ total: 40 }));
  });

  it('[TDD-12] soma centavos sem sobra', async () => {
    const [corte, barba] = [19.9, 89.9].map((price, index) => ({
      id: `s${index + 1}`, name: `S${index}`, price, duration_minutes: 30,
    }));
    jest.mocked(serviceCatalogService.fetchServices).mockResolvedValue([corte, barba] as never);
    const { vm, choose } = await setup();
    await choose('s1', 's2');
    expect(vm().sum).toBe(109.8);
  });

  it('[TDD-12] mudar os serviços pergunta antes de trocar o valor ajustado', async () => {
    const { vm, choose } = await filled();
    await act(async () => vm().setTotal('R$ 40,00'));
    await choose('s1', 's2');
    expect(lastAlert()?.[0]).toBe('Recalcular o valor?');
    await answerAlert('Manter o ajuste');
    expect(vm().totalText).toBe('R$ 40,00');
    await choose('s1');
    await answerAlert('Usar a soma');
    expect(vm().totalText).toMatch(/50,00/);
    expect(vm().isTotalAdjusted).toBe(false);
  });
});

describe('gravação', () => {
  it('[TDD-20] tentar de novo usa o mesmo id, sem conflitar com o que já entrou', async () => {
    const { submit } = await filled();
    service.save.mockRejectedValueOnce(new Error('sem resposta'));
    await submit();
    const [{ id }] = service.save.mock.calls[0];
    service.fetchAppointments.mockResolvedValue([{ ...booking, id }]);
    await submit();
    expect(Alert.alert).not.toHaveBeenCalled();
    expect(service.save.mock.calls[1][0].id).toBe(id);
  });

  it('[TDD-20] tentativa anterior já gravada: avisa e o próximo envio é outro agendamento', async () => {
    const { vm, submit } = await filled();
    service.save.mockRejectedValueOnce({ code: 'AG008' });
    await submit();
    expect(toastText()).toMatch(/já tinha sido salva/);
    expect(vm().client).toEqual(ana);
    await submit();
    const [[first], [second]] = service.save.mock.calls;
    expect(second.id).not.toBe(first.id);
  });

  it('[TDD-20] serviço mudou em outro aparelho: avisa e busca de novo', async () => {
    const { submit } = await filled();
    service.save.mockRejectedValue({ code: 'AG007' });
    await submit();
    expect(toastText()).toMatch(/preço ou a duração/);
    expect(serviceCatalogService.fetchServices).toHaveBeenCalledTimes(2);
  });

  it('[TDD-20] dois toques gravam uma vez', async () => {
    const { vm } = await filled();
    await act(async () => {
      vm().onSubmit();
      vm().onSubmit();
    });
    expect(service.save).toHaveBeenCalledTimes(1);
  });

  it('[TDD-20] falha mantém o que foi preenchido', async () => {
    const { vm, submit } = await filled();
    service.save.mockRejectedValue(new Error('sem rede'));
    await submit();
    expect(toastText()).toBe('Não foi possível salvar. Tente novamente.');
    expect(vm()).toMatchObject({ client: ana, time: '10:00', isSaving: false });
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('[TDD-21] sucesso limpa o formulário e mostra o dia na agenda', async () => {
    const { vm, submit } = await filled();
    await submit();
    expect(toastText()).toBe('Agendamento salvo!');
    expect(vm()).toMatchObject({ client: null, services: [], date: null, time: null });
    expect(useAgendaStore.getState().selectedDate).toBe(TODAY);
    expect(router.navigate).toHaveBeenCalledWith('/(private)/(tabs)/home');
    // Mês da agenda e abertos até hoje, depois da conferência do dia
    expect(service.fetchAppointments.mock.calls.length).toBeGreaterThanOrEqual(3);
  });

  it('[TDD-08] conta trocada durante a gravação não muda nada na nova', async () => {
    const { submit } = await filled();
    let finish: (id: string) => void = () => undefined;
    service.save.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await submit();
    await act(async () => {
      bumpAccountVersion();
      finish('a1');
    });
    expect(toastText()).toBe('');
    expect(router.navigate).not.toHaveBeenCalled();
  });
});

describe('edição', () => {
  const edit = (extra: Partial<Appointment> = {}) => setup([bruno, caio], { appointment: { ...booking, ...extra } });

  it('[TDD-05] mudar só a nota não confere o horário de novo', async () => {
    const { vm, submit } = await edit();
    await act(async () => vm().methods.setValue('notes', 'Trazer foto', { shouldDirty: true }));
    await submit();
    expect(service.save).toHaveBeenCalledWith(expect.objectContaining({ id: 'a1', updatedAt: booking.updated_at, notes: 'Trazer foto', startTime: '10:00' }));
    expect(Alert.alert).not.toHaveBeenCalled();
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('[TDD-05] remarcar não conflita com o próprio agendamento', async () => {
    const { pickTime, submit } = await edit();
    service.fetchAppointments.mockResolvedValue([booking]);
    await pickTime('10:15');
    await submit();
    expect(Alert.alert).not.toHaveBeenCalled();
    expect(service.save).toHaveBeenCalledWith(expect.objectContaining({ startTime: '10:15' }));
  });

  it('[TDD-12] mantém o preço do dia da marcação e o total ajustado', async () => {
    const services = [{ service_id: 's1', name: 'Corte', price: 35, duration_minutes: 30 }];
    const { vm } = await edit({ services, original_price: 35, total_price: 20 });
    expect(vm().sum).toBe(35);
    expect(vm().totalText).toMatch(/20,00/);
  });

  it('[TDD-11] mudança em outro aparelho avisa', async () => {
    const { submit } = await edit();
    service.save.mockRejectedValue({ code: 'AG004' });
    await submit();
    expect(toastText()).toMatch(/já foi alterado/);
    expect(router.back).not.toHaveBeenCalled();
  });
});
