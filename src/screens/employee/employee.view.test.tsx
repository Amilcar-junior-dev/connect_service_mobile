import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert, AlertButton } from 'react-native';

import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';

import { Company } from '~/models/company.model';
import { Employee } from '~/models/employee.model';
import { Service } from '~/models/service.model';
import { appointmentService } from '~/services/appointmentService';
import { companyService } from '~/services/companyService';
import { employeeService } from '~/services/employeeService';
import { scheduleBlockService } from '~/services/scheduleBlockService';
import { bumpAccountVersion } from '~/store/accountVersion';
import { loadServices } from '~/store/loadServices';
import { useAppointmentStore } from '~/store/useAppointmentStore';
import { useAuthStore } from '~/store/useAuthStore';
import { useCompanyStore } from '~/store/useCompanyStore';
import { useEmployeeStore } from '~/store/useEmployeeStore';
import { useServiceStore } from '~/store/useServiceStore';
import { useToastStore } from '~/store/useToastStore';
import { booking } from '~/utils/testing/appointmentFixtures';
import { renderWithProviders } from '~/utils/testing/renderWithProviders';

import { EmployeeScreen } from './employee.view';

const mockNavigation = {
  listener: null as ((event: unknown) => void) | null,
  dispatch: jest.fn(),
  setOptions: jest.fn(),
  addListener: (_name: string, listener: (event: unknown) => void) => {
    mockNavigation.listener = listener;
    return () => {
      mockNavigation.listener = null;
    };
  },
};
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), navigate: jest.fn(), back: jest.fn(), replace: jest.fn() },
  useNavigation: () => mockNavigation,
}));
jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));
jest.mock('~/services/appointmentService', () => ({
  ...jest.requireActual('~/services/appointmentService'),
  appointmentService: { fetchAppointments: jest.fn() },
}));
jest.mock('~/store/loadServices', () => ({ loadServices: jest.fn() }));
jest.mock('~/services/companyService', () => ({ companyService: { getCompanyByOwner: jest.fn(), uploadImage: jest.fn() } }));
jest.mock('~/services/employeeService', () => ({
  employeeService: {
    fetchEmployees: jest.fn(),
    updateProfile: jest.fn(),
    updateHours: jest.fn(),
    setActive: jest.fn(),
    setServices: jest.fn(),
  },
}));
jest.mock('~/services/scheduleBlockService', () => ({
  scheduleBlockService: { fetchBlocks: jest.fn(), createBlock: jest.fn(), deleteBlock: jest.fn() },
}));

const service = jest.mocked(employeeService);
const companies = jest.mocked(companyService);
const blocks = jest.mocked(scheduleBlockService);

const hours = (start: number, end: number) => ({
  active: true, startHours: start, startMinutes: 0, endHours: end, endMinutes: 0, break: null,
});
const company = { id: 'c1', avatar_url: 'https://cdn/dona.jpg', operating_hours: { segunda: hours(9, 18) } } as unknown as Company;
const bruno: Employee = {
  id: 'e2', name: 'Bruno', phone: '11988887777', avatar_url: null, active: true,
  is_owner: false, all_services: true, service_ids: [], working_hours: null,
};
const ana: Employee = { ...bruno, id: 'e1', name: 'Ana', is_owner: true };
const serviceOf = (id: string, service_name: string) => ({ id, service_name }) as Service;

const press = async (label: string) => {
  await fireEvent.press(screen.getByLabelText(label));
};
const open = async (title: string) => {
  await fireEvent.press(screen.getByText(title));
};
const isOn = (label: string) => screen.getByLabelText(label).props.accessibilityState?.checked;
const isDisabled = (label: string) => screen.getByLabelText(label).props.accessibilityState?.disabled === true;
const toastText = () => useToastStore.getState().description;
const lastAlert = () => jest.mocked(Alert.alert).mock.calls.at(-1);
const answer = async (text: string) => {
  const button = (lastAlert()?.[2] as AlertButton[]).find((option) => option.text === text);
  // Sem esperar a gravação, que pode estar pendente de propósito
  await act(async () => {
    button?.onPress?.();
  });
};
const stored = (id = 'e2') => useEmployeeStore.getState().employees.find((employee) => employee.id === id);
const pickImage = async () => {
  jest.mocked(ImagePicker.requestMediaLibraryPermissionsAsync).mockResolvedValue({ granted: true, status: 'granted' } as never);
  jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue({
    canceled: false,
    assets: [{ uri: 'file://nova.jpg', base64: 'Zm90bw==' }],
  } as never);
  await press('Escolher foto: Foto');
  await waitFor(() => expect(screen.getByLabelText('Remover foto: Foto')).toBeTruthy());
};
const defer = <T,>() => {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
};

const setup = async (team: Employee[] = [ana, bruno], id = 'e2') => {
  service.fetchEmployees.mockResolvedValue(team);
  await renderWithProviders(<EmployeeScreen employeeId={id} />);
  await waitFor(() => expect(useEmployeeStore.getState().isLoading).toBe(false));
  await waitFor(() => expect(screen.queryByLabelText('Carregando serviços')).toBeNull());
};

beforeEach(() => {
  jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  useEmployeeStore.getState().clearEmployees();
  useCompanyStore.setState({ company, isFresh: true, hasLoadError: false, isLoading: false });
  useServiceStore.setState({ services: [serviceOf('s1', 'Corte'), serviceOf('s2', 'Barba')] });
  useToastStore.setState({ visible: false, description: '', title: undefined });
  useAuthStore.setState({ token: 't' });
  companies.getCompanyByOwner.mockResolvedValue(company as never);
  blocks.fetchBlocks.mockResolvedValue([]);
  jest.mocked(loadServices).mockResolvedValue(undefined);
  for (const method of ['updateProfile', 'updateHours', 'setActive', 'setServices'] as const) {
    service[method].mockResolvedValue(undefined);
  }
});

describe('dados', () => {
  it.each([
    ['nome vazio', 'Nome do profissional', '', 'Nome é obrigatório'],
    ['nome curto', 'Nome do profissional', 'A', 'Mínimo de 2 caracteres'],
    ['telefone inválido', '(00) 00000-0000', '123', 'Informe um telefone válido com DDD'],
  ])('[TDD-13] recusa %s', async (_name, placeholder, text, message) => {
    await setup();
    await fireEvent.changeText(screen.getByPlaceholderText(placeholder), text);
    await press('Salvar dados');
    await waitFor(() => expect(screen.getByText(message)).toBeTruthy());
    expect(service.updateProfile).not.toHaveBeenCalled();
  });

  it('[TDD-13] grava só o que mudou, e o telefone só com dígitos', async () => {
    await setup();
    await fireEvent.changeText(screen.getByPlaceholderText('(00) 00000-0000'), '(21) 97777-6666');
    expect(screen.getByText('Não salvo')).toBeTruthy();
    await press('Salvar dados');
    await waitFor(() => expect(toastText()).toBe('Dados salvos!'));
    expect(service.updateProfile.mock.calls).toEqual([['e2', { phone: '21977776666' }]]);
    expect(stored()).toEqual({ ...bruno, phone: '21977776666' });
    expect(screen.queryByText('Não salvo')).toBeNull();
  });

  it('[TDD-13] apagar o telefone grava nulo', async () => {
    await setup();
    await fireEvent.changeText(screen.getByPlaceholderText('(00) 00000-0000'), '');
    await press('Salvar dados');
    await waitFor(() => expect(service.updateProfile).toHaveBeenCalledWith('e2', { phone: null }));
  });

  it('[TDD-15] envia a foto nova e grava a URL', async () => {
    companies.uploadImage.mockResolvedValue('https://cdn/bruno.jpg');
    await setup();
    await pickImage();
    await press('Salvar dados');
    await waitFor(() => expect(service.updateProfile).toHaveBeenCalledWith('e2', { avatar_url: 'https://cdn/bruno.jpg' }));
    expect(companies.uploadImage).toHaveBeenCalledWith({ kind: 'employee', base64: 'Zm90bw==' });
  });

  it('[TDD-15] remover a foto grava nulo', async () => {
    await setup([ana, { ...bruno, avatar_url: 'https://cdn/b.jpg' }]);
    await press('Remover foto: Foto');
    await press('Salvar dados');
    await waitFor(() => expect(service.updateProfile).toHaveBeenCalledWith('e2', { avatar_url: null }));
  });

  it('[TDD-15] falha no envio da foto não grava nada', async () => {
    companies.uploadImage.mockRejectedValue(new Error('sem rede'));
    await setup();
    await fireEvent.changeText(screen.getByPlaceholderText('Nome do profissional'), 'Bruno Lima');
    await pickImage();
    await press('Salvar dados');
    await waitFor(() => expect(useToastStore.getState().title).toBe('Erro ao enviar a foto'));
    expect(service.updateProfile).not.toHaveBeenCalled();
    expect(screen.getByDisplayValue('Bruno Lima')).toBeTruthy();
  });

  it('[TDD-15] o dono sem foto própria usa a de Dados da empresa', async () => {
    await setup([ana, bruno], 'e1');
    expect(screen.getByText('Usando a sua foto de "Dados da empresa"')).toBeTruthy();
  });
});

describe('serviços', () => {
  it('[TDD-14] começa com todos os serviços e com o horário da empresa', async () => {
    await setup();
    await open('Serviços');
    expect([isOn('Faz todos os serviços'), isOn('Faz Corte'), isOn('Faz Barba')]).toEqual([true, true, true]);
    await open('Horário');
    expect(screen.getByText('Segue o horário da empresa')).toBeTruthy();
    expect(screen.getByText('Segunda-feira: 09:00 às 18:00')).toBeTruthy();
  });

  it('[TDD-16] desmarcar um grava a lista própria', async () => {
    await setup();
    await open('Serviços');
    await press('Faz Barba');
    expect(isOn('Faz todos os serviços')).toBe(false);
    await press('Salvar serviços');
    await waitFor(() => expect(toastText()).toBe('Serviços salvos!'));
    expect(service.setServices.mock.calls).toEqual([[{ id: 'e2', all: false, serviceIds: ['s1'] }]]);
    expect(stored()).toMatchObject({ all_services: false, service_ids: ['s1'] });
  });

  it('[TDD-16] volta a fazer todos', async () => {
    await setup([ana, { ...bruno, all_services: false, service_ids: ['s1'] }]);
    await open('Serviços');
    await press('Faz todos os serviços');
    await press('Salvar serviços');
    await waitFor(() => expect(stored()).toMatchObject({ all_services: true, service_ids: [] }));
    expect(service.setServices.mock.calls[0][0].all).toBe(true);
  });

  it.each([
    ['soma o que outro aparelho marcou', { all_services: false, service_ids: ['s1'] }, { all_services: false, service_ids: ['s1', 's3'] }, 'Faz Barba', { all: false, serviceIds: ['s1', 's3', 's2'] }],
    ['tira só o que foi desmarcado aqui', { all_services: false, service_ids: ['s1', 's2'] }, { all_services: false, service_ids: ['s1', 's2', 's3'] }, 'Faz Barba', { all: false, serviceIds: ['s1', 's3'] }],
    ['incluir não desfaz o "todos" de outro aparelho', { all_services: false, service_ids: ['s1'] }, { all_services: true, service_ids: [] }, 'Faz Barba', { all: true, serviceIds: [] }],
    ['desmarcar vale mesmo se outro aparelho marcou todos', { all_services: false, service_ids: ['s1', 's2'] }, { all_services: true, service_ids: [] }, 'Faz Barba', { all: false, serviceIds: ['s1', 's3'] }],
    ['sair de "todos" respeita a lista feita em outro aparelho', { all_services: true, service_ids: [] }, { all_services: false, service_ids: ['s1', 's2'] }, 'Faz Barba', { all: false, serviceIds: ['s1'] }],
  ])('[TDD-27] %s', async (_name, seen, current, label, expected) => {
    useServiceStore.setState({ services: [serviceOf('s1', 'Corte'), serviceOf('s2', 'Barba'), serviceOf('s3', 'Sobrancelha')] });
    await setup([ana, { ...bruno, ...seen }]);
    service.fetchEmployees.mockResolvedValue([ana, { ...bruno, ...current }]);
    await open('Serviços');
    await press(label);
    await press('Salvar serviços');
    await waitFor(() => expect(toastText()).toBe('Serviços salvos!'));
    expect(service.setServices.mock.calls).toEqual([[{ id: 'e2', ...expected }]]);
    expect(stored()).toMatchObject({ all_services: expected.all, service_ids: expected.serviceIds });
  });

  it('[TDD-27] tocar antes de a busca terminar não perde o serviço de outro aparelho', async () => {
    useServiceStore.setState({ services: [serviceOf('s1', 'Corte'), serviceOf('s2', 'Barba'), serviceOf('s3', 'Sobrancelha')] });
    const own = (service_ids: string[]) => [ana, { ...bruno, all_services: false, service_ids }];
    useEmployeeStore.setState({ employees: own(['s1']) });
    const pending = defer<Employee[]>();
    service.fetchEmployees.mockReturnValue(pending.promise);
    await renderWithProviders(<EmployeeScreen employeeId="e2" />);
    await waitFor(() => expect(screen.queryByLabelText('Carregando serviços')).toBeNull());
    await open('Serviços');
    await press('Faz Barba');
    await act(async () => pending.resolve(own(['s1', 's3'])));
    await press('Salvar serviços');
    await waitFor(() => expect(toastText()).toBe('Serviços salvos!'));
    expect(service.setServices.mock.calls[0][0].serviceIds).toEqual(['s1', 's3', 's2']);
  });

  it('[TDD-27] vários toques contam a partir do primeiro', async () => {
    useServiceStore.setState({ services: [serviceOf('s1', 'Corte'), serviceOf('s2', 'Barba'), serviceOf('s3', 'Sobrancelha')] });
    await setup([ana, { ...bruno, all_services: false, service_ids: ['s1'] }]);
    service.fetchEmployees.mockResolvedValue([ana, { ...bruno, all_services: false, service_ids: ['s1', 's3'] }]);
    await open('Serviços');
    await press('Faz Barba');
    await press('Faz Corte');
    await press('Salvar serviços');
    await waitFor(() => expect(toastText()).toBe('Serviços salvos!'));
    expect(service.setServices.mock.calls[0][0].serviceIds).toEqual(['s3', 's2']);
  });

  it('[TDD-27] serviço criado depois do toque não conta como desmarcado', async () => {
    await setup();
    await open('Serviços');
    await press('Faz Barba');
    await act(async () => {
      const { services } = useServiceStore.getState();
      useServiceStore.setState({ services: [...services, serviceOf('s3', 'Sobrancelha')] });
    });
    await press('Salvar serviços');
    await waitFor(() => expect(toastText()).toBe('Serviços salvos!'));
    expect(service.setServices.mock.calls[0][0].serviceIds).toEqual(['s1', 's3']);
  });

  it('[TDD-27] desligar "Todos" sem desmarcar nada grava a lista completa', async () => {
    await setup();
    await open('Serviços');
    await press('Faz todos os serviços');
    await press('Salvar serviços');
    await waitFor(() => expect(toastText()).toBe('Serviços salvos!'));
    expect(service.setServices.mock.calls).toEqual([[{ id: 'e2', all: false, serviceIds: ['s1', 's2'] }]]);
  });

  it('[TDD-10] serviços: conta trocada durante a releitura não grava', async () => {
    await setup();
    await open('Serviços');
    await press('Faz Barba');
    const pending = defer<Employee[]>();
    service.fetchEmployees.mockReturnValue(pending.promise);
    await press('Salvar serviços');
    await act(async () => {
      bumpAccountVersion();
      pending.resolve([ana, bruno]);
    });
    expect(service.setServices).not.toHaveBeenCalled();
    expect(toastText()).toBe('');
  });

  it('[TDD-27] não grava se a lista ficaria vazia por mudança de outro aparelho', async () => {
    await setup([ana, { ...bruno, all_services: false, service_ids: ['s1', 's2'] }]);
    service.fetchEmployees.mockResolvedValue([ana, { ...bruno, all_services: false, service_ids: ['s2'] }]);
    await open('Serviços');
    await press('Faz Barba');
    await press('Salvar serviços');
    await waitFor(() => expect(toastText()).toMatch(/mudou em outro aparelho/));
    expect(service.setServices).not.toHaveBeenCalled();
    // A tela volta para a lista do banco, pronta para uma nova escolha
    expect([isOn('Faz Corte'), isOn('Faz Barba')]).toEqual([false, true]);
  });

  it('[TDD-17] não deixa desmarcar o último', async () => {
    await setup([ana, { ...bruno, all_services: false, service_ids: ['s1'] }]);
    await open('Serviços');
    await press('Faz Corte');
    expect(isOn('Faz Corte')).toBe(true);
    expect(toastText()).toBe('Deixe pelo menos um serviço marcado.');
  });

  it.each([
    ['quem faz todos', true, true],
    ['quem tem lista própria', false, false],
  ])('[TDD-18] serviço novo e %s', async (_name, all, expected) => {
    await setup([ana, { ...bruno, all_services: all, service_ids: all ? [] : ['s1'] }]);
    await open('Serviços');
    await act(async () => {
      const { services } = useServiceStore.getState();
      useServiceStore.setState({ services: [...services, serviceOf('s3', 'Sobrancelha')] });
    });
    expect(isOn('Faz Sobrancelha')).toBe(expected);
  });

  it('[TDD-24] lista própria com serviços excluídos avisa que está sem serviços', async () => {
    await setup([ana, { ...bruno, all_services: false, service_ids: [] }]);
    expect(screen.getByText('Sem serviços')).toBeTruthy();
    await open('Serviços');
    expect(isDisabled('Salvar serviços')).toBe(true);
    await press('Faz Corte');
    await press('Salvar serviços');
    await waitFor(() => expect(service.setServices).toHaveBeenCalledWith({ id: 'e2', all: false, serviceIds: ['s1'] }));
  });

  it('[TDD-22] falha ao carregar os serviços mostra o erro e nenhuma lista', async () => {
    jest.mocked(loadServices).mockRejectedValueOnce(new Error('sem rede'));
    await setup();
    await open('Serviços');
    expect(screen.getByText('Não foi possível carregar os serviços.')).toBeTruthy();
    expect(screen.queryByLabelText('Faz Corte')).toBeNull();
  });
});

describe('horário', () => {
  const own = { segunda: hours(10, 18) };

  it('[TDD-19] define horário próprio, com intervalo próprio', async () => {
    await setup();
    await open('Horário');
    await press('Definir horário próprio');
    await press('Segunda-feira, adicionar intervalo');
    await press('Salvar horário');
    await waitFor(() => expect(toastText()).toBe('Horário salvo!'));
    const [id, week] = service.updateHours.mock.calls[0];
    expect(id).toBe('e2');
    expect(week?.segunda).toEqual({
      ...hours(9, 18), break: { startHours: 12, startMinutes: 0, endHours: 13, endMinutes: 0 },
    });
    expect(week?.terca.active).toBe(false);
  });

  it('[TDD-19] voltar a seguir a empresa pede confirmação e grava nulo', async () => {
    await setup([ana, { ...bruno, working_hours: own }]);
    await open('Horário');
    await press('Voltar a seguir a empresa');
    expect(service.updateHours).not.toHaveBeenCalled();
    await answer('Seguir a empresa');
    expect(service.updateHours).toHaveBeenCalledWith('e2', null);
    expect(screen.getByText('Segue o horário da empresa')).toBeTruthy();
  });

  it('[TDD-03] com a empresa toda fechada, não dá para definir horário próprio', async () => {
    await setup();
    await open('Horário');
    expect(isDisabled('Definir horário próprio')).toBe(false);
    await act(async () => {
      const { company } = useCompanyStore.getState();
      const segunda = { ...hours(9, 18), active: false };
      if (company) useCompanyStore.setState({ company: { ...company, operating_hours: { segunda } } });
    });
    expect(isDisabled('Definir horário próprio')).toBe(true);
  });

  it('[TDD-19] desistir de um horário ainda não salvo não grava nada', async () => {
    await setup();
    await open('Horário');
    await press('Definir horário próprio');
    await press('Voltar a seguir a empresa');
    expect(Alert.alert).not.toHaveBeenCalled();
    expect(service.updateHours).not.toHaveBeenCalled();
    expect(screen.queryByText('Não salvo')).toBeNull();
  });

  it('[TDD-03] dia em que a empresa não abre fica travado', async () => {
    await setup([ana, { ...bruno, working_hours: own }]);
    await open('Horário');
    expect(screen.queryByLabelText('Terça-feira, aberto')).toBeNull();
    expect(screen.getAllByText('A empresa não abre')).toHaveLength(6);
    expect(screen.getByLabelText('Segunda-feira, aberto')).toBeTruthy();
  });

  it('[TDD-03] a empresa deixou de abrir em um dia já salvo: não grava, e só dá para fechar', async () => {
    await setup([ana, { ...bruno, working_hours: { ...own, terca: hours(9, 18) } }]);
    await open('Horário');
    expect(screen.getByText('A empresa não abre neste dia')).toBeTruthy();
    expect(screen.queryByLabelText(/^Terça-feira, início/)).toBeNull();
    await press('Salvar horário');
    expect(service.updateHours).not.toHaveBeenCalled();
    await press('Terça-feira, aberto');
    await press('Salvar horário');
    await waitFor(() => expect(service.updateHours).toHaveBeenCalled());
    expect(service.updateHours.mock.calls[0][1]?.terca.active).toBe(false);
  });

  it('[TDD-04] empresa reduzida: mostra a parte que vale', async () => {
    useCompanyStore.setState({ company: { ...company, operating_hours: { segunda: hours(9, 17) } } });
    await setup([ana, { ...bruno, working_hours: own }]);
    await open('Horário');
    expect(screen.getByText(/O horário da empresa mudou/)).toBeTruthy();
    expect(screen.getByText('Segunda-feira: 10:00 às 17:00')).toBeTruthy();
  });

  it('[TDD-04] empresa reduzida em outro aparelho: nada é gravado e o erro aparece no dia', async () => {
    await setup([ana, { ...bruno, working_hours: own }]);
    companies.getCompanyByOwner.mockResolvedValue({ ...company, operating_hours: { segunda: hours(9, 17) } } as never);
    await open('Horário');
    await press('Segunda-feira, adicionar intervalo');
    await press('Salvar horário');
    await waitFor(() => expect(screen.getByText('A empresa atende das 09:00 às 17:00')).toBeTruthy());
    expect(service.updateHours).not.toHaveBeenCalled();
  });

  it('[TDD-04] conflito em dia mudado por outro aparelho também aparece na tela', async () => {
    await setup([ana, { ...bruno, working_hours: own }]);
    service.fetchEmployees.mockResolvedValue([ana, { ...bruno, working_hours: { ...own, terca: hours(9, 18) } }]);
    await open('Horário');
    await press('Segunda-feira, adicionar intervalo');
    await press('Salvar horário');
    await waitFor(() => expect(screen.getByText('A empresa não abre neste dia')).toBeTruthy());
    expect(service.updateHours).not.toHaveBeenCalled();
  });

  it('[TDD-19] mantém os dias que outro aparelho mudou', async () => {
    const wide = { ...company, operating_hours: { segunda: hours(9, 18), terca: hours(9, 18) } } as unknown as Company;
    useCompanyStore.setState({ company: wide });
    companies.getCompanyByOwner.mockResolvedValue(wide as never);
    await setup([ana, { ...bruno, working_hours: own }]);
    service.fetchEmployees.mockResolvedValue([ana, { ...bruno, working_hours: { ...own, terca: hours(11, 15) } }]);
    await open('Horário');
    await press('Segunda-feira, adicionar intervalo');
    await press('Salvar horário');
    await waitFor(() => expect(service.updateHours).toHaveBeenCalled());
    expect(service.updateHours.mock.calls[0][1]).toMatchObject({ segunda: { break: { startHours: 12 } }, terca: hours(11, 15) });
  });
});

describe('folgas e situação', () => {
  it('[TDD-25] horário próprio lista quem ficou de fora', async () => {
    const future = { ...booking, employee_id: 'e2', client_name: 'Lia', appointment_date: '2099-01-05', start_time: '12:00', end_time: '12:30' };
    jest.mocked(appointmentService.fetchAppointments).mockResolvedValue([future, { ...future, id: 'f2', client_name: 'Rui', start_time: '15:00', end_time: '15:30' }]);
    await setup();
    await open('Horário');
    await press('Definir horário próprio');
    // O intervalo entra das 12:00 às 13:00
    await press('Segunda-feira, adicionar intervalo');
    await press('Salvar horário');
    expect(await screen.findByText('Lia')).toBeTruthy();
    expect(screen.queryByText('Rui')).toBeNull();
  });

  it('[TDD-12] a folga criada aqui é só do profissional', async () => {
    blocks.createBlock.mockImplementation(async (block) => ({ id: 'b1', ...block }));
    await setup();
    await open('Folgas');
    expect(blocks.fetchBlocks).toHaveBeenCalledWith(expect.any(String), 'e2');
    await fireEvent.changeText(screen.getByPlaceholderText('DD/MM/AAAA'), '10/01/2099');
    await press('Adicionar folga');
    await waitFor(() => expect(screen.getByText('10/01/2099, dia inteiro')).toBeTruthy());
    expect(blocks.createBlock.mock.calls[0][1]).toBe('e2');
  });

  it('[TDD-20] desativa depois de confirmar e reativa', async () => {
    await setup();
    await open('Desativar');
    await press('Desativar profissional');
    expect(service.setActive).not.toHaveBeenCalled();
    await answer('Desativar');
    expect(service.setActive).toHaveBeenLastCalledWith('e2', false);
    expect(stored()?.active).toBe(false);
    await press('Reativar profissional');
    await waitFor(() => expect(stored()?.active).toBe(true));
  });

  it('[TDD-21] o único ativo não pode ser desativado, e a tela explica', async () => {
    await setup([ana, { ...bruno, active: false }], 'e1');
    await open('Desativar');
    expect(screen.queryByLabelText('Desativar profissional')).toBeNull();
    expect(screen.getByText(/É o único profissional ativo/)).toBeTruthy();
  });

  it('[TDD-21] recusa do banco explica o motivo e atualiza a equipe', async () => {
    service.setActive.mockRejectedValue({ code: 'P0001' });
    await setup();
    await open('Desativar');
    await press('Desativar profissional');
    await answer('Desativar');
    expect(toastText()).toBe('A empresa precisa de pelo menos um profissional ativo.');
    expect(service.fetchEmployees).toHaveBeenCalledTimes(2);
  });

  it('[TDD-18] agenda futura impede desativar e mostra cada agendamento', async () => {
    const future = { ...booking, id: 'f1', employee_id: 'e2', client_name: 'Lia', appointment_date: '2999-01-05' };
    const fetchFuture = jest.mocked(appointmentService.fetchAppointments);
    // Um já terminou: não impede e não aparece
    fetchFuture.mockResolvedValue([{ ...future, id: 'f0', client_name: 'Rui', appointment_date: '2020-01-01' }, future]);
    service.setActive.mockRejectedValue({ code: 'AG005' });
    await setup();
    await open('Desativar');
    await press('Desativar profissional');
    await answer('Desativar');
    expect(await screen.findByText('Lia')).toBeTruthy();
    expect(screen.queryByText('Rui')).toBeNull();
    expect(fetchFuture).toHaveBeenCalledWith(expect.objectContaining({ employeeId: 'e2', onlyOpen: true }));
    expect(stored()?.active).toBe(true);
    await fireEvent.press(screen.getByText('Lia'));
    expect(router.navigate).toHaveBeenCalledWith({ pathname: '/booking/[id]', params: { id: 'f1' } });

    fetchFuture.mockResolvedValue([]);
    await act(async () => useAppointmentStore.getState().refresh());
    expect(await screen.findByText(/Já dá para desativar/)).toBeTruthy();
  });
});

describe('gravação', () => {
  it('[TDD-22] sem rede e sem cache mostra o erro e permite tentar de novo', async () => {
    service.fetchEmployees.mockRejectedValueOnce(new Error('sem rede'));
    await renderWithProviders(<EmployeeScreen employeeId="e2" />);
    await waitFor(() => expect(screen.getByText('Não foi possível carregar o profissional.')).toBeTruthy());
    service.fetchEmployees.mockResolvedValue([ana, bruno]);
    await fireEvent.press(screen.getByText('Tentar novamente'));
    await waitFor(() => expect(screen.getByDisplayValue('Bruno')).toBeTruthy());
  });

  it('[TDD-22] sem rede, com cache, mostra os últimos dados sem poder gravar', async () => {
    useEmployeeStore.setState({ employees: [ana, bruno] });
    service.fetchEmployees.mockRejectedValue(new Error('sem rede'));
    await renderWithProviders(<EmployeeScreen employeeId="e2" />);
    await waitFor(() => expect(screen.getByText(/últimos dados salvos/)).toBeTruthy());
    expect(isDisabled('Salvar dados')).toBe(true);
    await open('Horário');
    expect(isDisabled('Definir horário próprio')).toBe(true);
    await open('Folgas');
    expect(isDisabled('Adicionar folga')).toBe(true);
  });

  it('[TDD-23] dois toques gravam uma vez, e o sucesso só aparece depois da resposta', async () => {
    const pending = defer<void>();
    service.setServices.mockReturnValue(pending.promise);
    await setup();
    await open('Serviços');
    await press('Faz Barba');
    const button = screen.getByLabelText('Salvar serviços');
    await fireEvent.press(button);
    await fireEvent.press(button);
    expect(service.setServices).toHaveBeenCalledTimes(1);
    expect(toastText()).toBe('');
    await act(async () => pending.resolve());
    expect(toastText()).toBe('Serviços salvos!');
  });

  it('[TDD-23] falha mostra o erro e mantém o que foi escolhido', async () => {
    service.setServices.mockRejectedValue(new Error('sem rede'));
    await setup();
    await open('Serviços');
    await press('Faz Barba');
    await press('Salvar serviços');
    await waitFor(() => expect(toastText()).toBe('Não foi possível salvar. Tente novamente.'));
    expect(isOn('Faz Barba')).toBe(false);
    expect(stored()).toEqual(bruno);
  });

  it.each([
    ['dados', 'Dados', async () => {
      await fireEvent.changeText(screen.getByPlaceholderText('Nome do profissional'), 'Outro nome');
      await press('Salvar dados');
    }, 'updateProfile'],
    ['serviços', 'Serviços', async () => {
      await press('Faz Barba');
      await press('Salvar serviços');
    }, 'setServices'],
    ['horário', 'Horário', async () => {
      await press('Definir horário próprio');
      await press('Salvar horário');
    }, 'updateHours'],
    ['situação', 'Desativar', async () => {
      await press('Desativar profissional');
      await answer('Desativar');
    }, 'setActive'],
  ] as const)('[TDD-10] %s: a resposta não afeta a conta nova', async (_name, title, change, method) => {
    const pending = defer<void>();
    service[method].mockReturnValue(pending.promise);
    await setup();
    if (title !== 'Dados') await open(title);
    await change();
    await waitFor(() => expect(service[method]).toHaveBeenCalled());
    const other = { ...bruno, name: 'De outra conta' };
    await act(async () => {
      bumpAccountVersion();
      useEmployeeStore.setState({ employees: [other] });
      pending.resolve();
    });
    expect(useEmployeeStore.getState().employees).toEqual([other]);
    expect(toastText()).toBe('');
  });
});

describe('sair com mudanças não salvas', () => {
  const leave = () => {
    const event = { preventDefault: jest.fn(), data: { action: { type: 'GO_BACK' } } };
    mockNavigation.listener?.(event);
    return event;
  };

  it('[TDD-26] avisa, e só sai se o dono descartar', async () => {
    await setup();
    expect(mockNavigation.listener).toBeNull();
    await fireEvent.changeText(screen.getByPlaceholderText('Nome do profissional'), 'Bruno Lima');
    expect(mockNavigation.setOptions).toHaveBeenLastCalledWith({ gestureEnabled: false });
    expect(leave().preventDefault).toHaveBeenCalled();
    expect(mockNavigation.dispatch).not.toHaveBeenCalled();
    await answer('Descartar');
    expect(mockNavigation.dispatch).toHaveBeenCalledWith({ type: 'GO_BACK' });
  });

  it('[TDD-26] sessão encerrada sai sem perguntar', async () => {
    await setup();
    await fireEvent.changeText(screen.getByPlaceholderText('Nome do profissional'), 'Bruno Lima');
    useAuthStore.setState({ token: null });
    expect(leave().preventDefault).not.toHaveBeenCalled();
  });
});
