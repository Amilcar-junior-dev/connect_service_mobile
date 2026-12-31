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
import { discardDraft } from '~/store/draftReminder';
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
jest.mock('~/services/scheduleBlockService', () => ({ scheduleBlockService: { fetchBlocksBetween: jest.fn() } }));
jest.mock('~/services/appointmentService', () => ({
  ...jest.requireActual('~/services/appointmentService'),
  appointmentService: {
    fetchAppointments: jest.fn(), save: jest.fn(), saveSeries: jest.fn(), fetchFollowing: jest.fn(async () => []),
  },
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
  discardDraft();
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
  jest.mocked(scheduleBlockService.fetchBlocksBetween).mockResolvedValue([]);
  service.fetchAppointments.mockResolvedValue([]);
  service.save.mockResolvedValue('a1');
  service.saveSeries.mockResolvedValue(undefined);
  service.fetchFollowing.mockResolvedValue([]);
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
    jest.mocked(scheduleBlockService.fetchBlocksBetween).mockResolvedValue([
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

describe('repetição', () => {
  const series = [
    { ...booking, series_id: 'r1' },
    { ...booking, id: 'a2', series_id: 'r1', appointment_date: '2027-01-12', updated_at: 'v2' },
    { ...booking, id: 'a3', series_id: 'r1', appointment_date: '2027-01-19', updated_at: 'v3' },
  ];
  const rui = { ...booking, id: 'a9', client_id: 'k9', client_name: 'Rui' };
  const repeating = async (until = '26/01/2027') => {
    const form = await filled();
    await act(async () => form.vm().setRepeat('weekly'));
    await act(async () => form.vm().methods.setValue('repeatUntil', until));
    return form;
  };
  const savedItems = () => service.saveSeries.mock.calls.at(-1)?.[0].items.map(({ id, date }) => [id, date]);

  it('[TDD-22] grava todas as datas em uma operação', async () => {
    const { vm, submit } = await repeating();
    expect(vm().repeatSummary).toBe('4 atendimentos, o último em 26/01/2027');
    await submit();
    expect(Alert.alert).not.toHaveBeenCalled();
    expect(service.save).not.toHaveBeenCalled();
    const [input] = service.saveSeries.mock.calls[0];
    expect(input).toMatchObject({ clientId: 'k1', startTime: '10:00', price: 50, minutes: 30, mainId: null });
    expect(input.items.map(({ date }) => date)).toEqual(['2027-01-05', '2027-01-12', '2027-01-19', '2027-01-26']);
    expect(new Set(input.items.map(({ id }) => id)).size).toBe(4);
    expect(toastText()).toBe('4 agendamentos salvos!');
    expect(vm().repeat).toBeNull();
  });

  it('[TDD-22] recusa data final inválida, sem repetição ou depois de 6 meses', async () => {
    for (const until of ['', '31/02/2027', '06/01/2027', '06/07/2027']) {
      const { vm, submit } = await repeating(until);
      await submit();
      expect(vm().methods.getFieldState('repeatUntil').invalid).toBe(true);
    }
    expect(service.saveSeries).not.toHaveBeenCalled();
  });

  it('[TDD-23] mostra a data ocupada antes de gravar, e o dono pode desistir ou pular', async () => {
    const { vm, submit } = await repeating();
    service.fetchAppointments.mockResolvedValue([{ ...rui, appointment_date: '2027-01-19' }]);
    await submit();
    expect(lastAlert()?.[0]).toBe('1 data com horário ocupado');
    expect(lastAlert()?.[1]).toBe('19/01/2027: Ocupado com Rui, das 10:00 às 10:30.');
    await answerAlert('Trocar o horário');
    expect(service.saveSeries).not.toHaveBeenCalled();
    expect(vm()).toMatchObject({ repeat: 'weekly', time: '10:00' });
    await submit();
    await answerAlert('Pular essa data');
    expect(savedItems()?.map(([, date]) => date)).toEqual(['2027-01-05', '2027-01-12', '2027-01-26']);
  });

  it('[TDD-23] todas ocupadas não oferece pular', async () => {
    const { submit } = await repeating('12/01/2027');
    service.fetchAppointments.mockResolvedValue([rui, { ...rui, id: 'a8', appointment_date: '2027-01-12' }]);
    await submit();
    expect(lastAlert()?.[0]).toBe('Horário ocupado');
    await answerAlert('Entendi');
    expect(service.saveSeries).not.toHaveBeenCalled();
  });

  it('[TDD-23] folga em uma data pode ser pulada ou marcada', async () => {
    const { submit } = await repeating();
    jest.mocked(scheduleBlockService.fetchBlocksBetween).mockResolvedValue([
      { id: 'b1', start_date: '2027-01-12', end_date: '2027-01-12', start_time: null, end_time: null, reason: 'Feriado' },
    ]);
    await submit();
    expect(lastAlert()?.[1]).toBe('12/01/2027: Folga o dia todo: Feriado.');
    await answerAlert('Pular essa data');
    expect(savedItems()).toHaveLength(3);
  });

  it('[TDD-23] recusa do banco diz a data e mantém o formulário', async () => {
    const { vm, submit } = await repeating();
    service.saveSeries.mockRejectedValueOnce({ code: 'AG001', details: '2027-01-12' });
    await submit();
    expect(lastAlert()?.[1]).toMatch(/12\/01\/2027/);
    expect(vm().repeat).toBe('weekly');
  });

  it('[TDD-20] repetir o envio da repetição usa os mesmos ids', async () => {
    const { submit } = await repeating();
    service.saveSeries.mockRejectedValueOnce(new Error('sem resposta'));
    await submit();
    const first = savedItems();
    await submit();
    expect(savedItems()).toEqual(first);
  });

  const editSeries = async () => {
    service.fetchFollowing.mockResolvedValue(series.slice(1));
    const form = await setup([bruno], { appointment: series[0] });
    service.fetchAppointments.mockResolvedValue(series);
    return form;
  };

  it('[TDD-24] mudar só este não toca nos próximos', async () => {
    const { pickTime, submit } = await editSeries();
    await pickTime('11:00');
    await submit();
    expect(lastAlert()?.[0]).toBe('Mudar só este?');
    await answerAlert('Só este');
    expect(service.save).toHaveBeenCalledWith(expect.objectContaining({ id: 'a1', startTime: '11:00' }));
    expect(service.saveSeries).not.toHaveBeenCalled();
  });

  it('[TDD-24] desistir na pergunta não grava', async () => {
    const { pickTime, submit } = await editSeries();
    await pickTime('11:00');
    await submit();
    await answerAlert('Cancelar');
    expect(service.save).not.toHaveBeenCalled();
    expect(service.saveSeries).not.toHaveBeenCalled();
  });

  it('[TDD-24] este e os próximos andam os mesmos dias, do último para o primeiro', async () => {
    const { vm, submit } = await editSeries();
    await act(async () => vm().methods.setValue('date', '2027-01-12', { shouldDirty: true }));
    await submit();
    await answerAlert('Este e os próximos');
    expect(service.saveSeries).toHaveBeenCalledWith(expect.objectContaining({
      seriesId: 'r1', mainId: 'a1',
      items: [
        { id: 'a3', date: '2027-01-26', updatedAt: 'v3' },
        { id: 'a2', date: '2027-01-19', updatedAt: 'v2' },
        { id: 'a1', date: '2027-01-12', updatedAt: booking.updated_at },
      ],
    }));
    expect(toastText()).toBe('3 agendamentos atualizados!');
  });

  it('[TDD-24] pular um próximo o deixa no lugar, e ele volta a contar como ocupado', async () => {
    const { vm, submit } = await editSeries();
    // a3 iria para o dia 26, ocupado; parado no dia 19, ele impede a2 de ir para lá
    service.fetchAppointments.mockResolvedValue([...series, { ...rui, appointment_date: '2027-01-26' }]);
    await act(async () => vm().methods.setValue('date', '2027-01-12', { shouldDirty: true }));
    await submit();
    await answerAlert('Este e os próximos');
    await answerAlert('Pular essa data');
    expect(lastAlert()?.[1]).toBe('19/01/2027: Ocupado com Ana, das 10:00 às 10:30.');
    await answerAlert('Pular essa data');
    // Agora a2 fica no dia 12, que é o destino do agendamento aberto: não há como seguir
    expect(lastAlert()?.[0]).toBe('Horário ocupado');
    expect(service.saveSeries).not.toHaveBeenCalled();
  });

  it('[TDD-24] dois da repetição no mesmo dia: um precisa ser pulado', async () => {
    // a2 foi movido sozinho para o dia de a3
    const moved = { ...series[1], appointment_date: '2027-01-19', start_time: '14:00', end_time: '14:30' };
    const { pickTime, submit } = await editSeries();
    service.fetchFollowing.mockResolvedValue([moved, series[2]]);
    service.fetchAppointments.mockResolvedValue([series[0], moved, series[2]]);
    await pickTime('11:00');
    await submit();
    await answerAlert('Este e os próximos');
    expect(lastAlert()?.[1]).toBe('19/01/2027: Outro desta repetição já fica neste horário.');
    await answerAlert('Pular essa data');
    expect(savedItems()).toEqual([['a1', '2027-01-05'], ['a2', '2027-01-19']]);
  });

  it('[TDD-24] cada próximo é conferido com a própria duração', async () => {
    const long = { ...series[1], services: series[1].services.map((item) => ({ ...item, duration_minutes: 60 })) };
    const { pickTime, submit } = await editSeries();
    service.fetchFollowing.mockResolvedValue([long]);
    service.fetchAppointments.mockResolvedValue([
      series[0], long, { ...rui, appointment_date: '2027-01-12', start_time: '11:30', end_time: '12:00' },
    ]);
    await pickTime('11:00');
    await submit();
    await answerAlert('Este e os próximos');
    expect(lastAlert()?.[1]).toBe('12/01/2027: Ocupado com Rui, das 11:30 às 12:00.');
  });

  it('[TDD-24] a pergunta diz quantos dias os próximos andam', async () => {
    const { vm, submit } = await editSeries();
    await act(async () => vm().methods.setValue('date', '2027-01-06', { shouldDirty: true }));
    await submit();
    expect(lastAlert()?.[1]).toMatch(/A data de cada um avança 1 dia\.$/);
    await answerAlert('Cancelar');
  });

  it('[TDD-20] repetição sem resposta e trocada por um só: o envio vai em conjunto, e o banco recusa', async () => {
    const { vm, submit } = await repeating();
    service.saveSeries.mockRejectedValueOnce(new Error('sem resposta'));
    await submit();
    const { seriesId, items } = service.saveSeries.mock.calls[0][0];
    await act(async () => vm().setRepeat(null));
    service.saveSeries.mockRejectedValueOnce({ code: 'AG008' });
    await submit();
    expect(service.save).not.toHaveBeenCalled();
    expect(service.saveSeries).toHaveBeenLastCalledWith(
      expect.objectContaining({ seriesId, items: [{ id: items[0].id, date: '2027-01-05', updatedAt: null }] })
    );
    expect(toastText()).toMatch(/já tinha sido salva/);
  });

  it('[TDD-24] repetição recusada e trocada por um só vira um agendamento comum', async () => {
    const { vm, submit } = await repeating();
    service.saveSeries.mockRejectedValueOnce({ code: 'AG001', details: '2027-01-12' });
    await submit();
    await answerAlert('Entendi');
    await act(async () => vm().setRepeat(null));
    await submit();
    expect(service.saveSeries).toHaveBeenCalledTimes(1);
    expect(service.save).toHaveBeenCalledTimes(1);
  });
});
