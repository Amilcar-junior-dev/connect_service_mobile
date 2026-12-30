import { Alert, Clipboard, Linking, Share } from 'react-native';

import { router } from 'expo-router';

import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { SafeAreaProvider } from 'react-native-safe-area-context';

import MoreTab from '~/app/(private)/(tabs)/more';
import { Company } from '~/models/company.model';
import { Employee } from '~/models/employee.model';
import { companyService } from '~/services/companyService';
import { employeeService } from '~/services/employeeService';
import { serviceCatalogService } from '~/services/serviceCatalogService';
import { bumpAccountVersion } from '~/store/accountVersion';
import { mmkvStorage } from '~/store/mmkvStorage';
import { useAuthStore } from '~/store/useAuthStore';
import { useCompanyStore } from '~/store/useCompanyStore';
import { useEmployeeStore } from '~/store/useEmployeeStore';
import { useServiceStore } from '~/store/useServiceStore';
import { useTeamReviewStore } from '~/store/useTeamReviewStore';
import { useToastStore } from '~/store/useToastStore';
import { answerAlert, bruno, caio, company as base, lastAlert } from '~/utils/testing/appointmentFixtures';
import { renderWithProviders } from '~/utils/testing/renderWithProviders';

import { MoreScreen } from '../more.view';

jest.mock('~/services/companyService', () => ({ companyService: { getCompanyByOwner: jest.fn(), updateBookingRules: jest.fn() } }));
jest.mock('~/services/employeeService', () => ({ employeeService: { fetchEmployees: jest.fn() } }));
jest.mock('~/services/serviceCatalogService', () => ({ serviceCatalogService: { fetchServices: jest.fn() } }));

const service = jest.mocked(companyService);
const services = jest.mocked(serviceCatalogService);
const company: Company = {
  ...base,
  slug: 'studio-ana',
  company_name: 'Studio Ana',
  contact_phone: '11988887777',
  booking_min_notice_minutes: 60,
  booking_window_days: 60,
  cancel_deadline_minutes: 120,
  booking_page_enabled: true,
  booking_show_prices: true,
  booking_choose_employee: true,
  booking_email_field: 'optional',
  booking_birth_field: 'off',
  booking_notes_field: 'optional',
  booking_question_field: 'off',
  booking_question: null,
  booking_payment_methods: ['pix', 'credit', 'cash'],
};
const corte = { id: 's1', name: 'Corte', duration_minutes: 30, price: 50, category_id: null };

const toastText = () => useToastStore.getState().description;
const press = async (label: string) => {
  await fireEvent.press(screen.getByLabelText(label));
};
const isDisabled = (label: string) => screen.getByLabelText(label).props.accessibilityState?.disabled === true;
const isSelected = (label: string) => screen.getByLabelText(label).props.accessibilityState?.selected === true;

const open = async (extra: Partial<Company> = {}, team: Employee[] = [bruno]) => {
  service.getCompanyByOwner.mockResolvedValue({ ...company, ...extra } as never);
  jest.mocked(employeeService.fetchEmployees).mockResolvedValue(team);
  await renderWithProviders(<MoreScreen />);
  await waitFor(() => expect(useCompanyStore.getState().isFresh).toBe(true));
  await fireEvent.press(screen.getByText('Agendamento pelo link'));
  await waitFor(() => expect(useEmployeeStore.getState().isFresh).toBe(true));
};

beforeEach(() => {
  process.env.EXPO_PUBLIC_BOOKING_URL = 'https://site.teste';
  jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  jest.spyOn(Share, 'share').mockResolvedValue({ action: 'dismissedAction' });
  useCompanyStore.getState().clearCompany();
  useEmployeeStore.getState().clearEmployees();
  useServiceStore.getState().clearServices();
  useTeamReviewStore.getState().clearReviews();
  useToastStore.setState({ visible: false, description: '' });
  service.updateBookingRules.mockImplementation(async (changes) => ({ ...company, ...changes }));
  services.fetchServices.mockResolvedValue([corte] as never);
});

describe('página no ar', () => {
  it('[TDD-08] liga na hora, e a tela só muda depois da resposta', async () => {
    let finish: (value: Company) => void = () => undefined;
    service.updateBookingRules.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await open({ booking_page_enabled: false });
    expect(screen.getByText('Página desligada')).toBeTruthy();
    expect(screen.getByText('Ligue a página para compartilhar o link.')).toBeTruthy();
    expect(screen.queryByLabelText('Compartilhar o link')).toBeNull();
    await press('Ligar a página');
    expect(service.updateBookingRules).toHaveBeenCalledWith({ booking_page_enabled: true });
    expect(screen.getByText('Página desligada')).toBeTruthy();
    await act(async () => finish({ ...company, booking_page_enabled: true }));
    expect(screen.getByText('Página no ar')).toBeTruthy();
    expect(screen.getByText('https://site.teste/studio-ana')).toBeTruthy();
  });

  it('[TDD-08] desligar só depois de confirmar', async () => {
    await open();
    await press('Desligar a página');
    expect(lastAlert()?.[1]).toBe('Ninguém consegue marcar pelo link. Quem já marcou continua podendo ver e cancelar.');
    await answerAlert('Voltar');
    expect(service.updateBookingRules).not.toHaveBeenCalled();
    await press('Desligar a página');
    await answerAlert('Desligar');
    expect(service.updateBookingRules).toHaveBeenCalledWith({ booking_page_enabled: false });
    expect(screen.getByText('Página desligada')).toBeTruthy();
  });

  it('[TDD-08] confirmar depois de trocar de conta não desliga', async () => {
    await open();
    await press('Desligar a página');
    bumpAccountVersion();
    await answerAlert('Desligar');
    expect(service.updateBookingRules).not.toHaveBeenCalled();
  });

  it('[TDD-08] mudança não salva bloqueia ligar, até salvar ou desfazer', async () => {
    await open({ booking_page_enabled: false });
    await press('Mostrar preços: Não');
    expect(isDisabled('Ligar a página')).toBe(true);
    expect(screen.getByText('Salve ou desfaça as mudanças abaixo antes de ligar.')).toBeTruthy();
    await press('Desfazer mudanças');
    expect(isSelected('Mostrar preços: Sim')).toBe(true);
    expect(isDisabled('Ligar a página')).toBe(false);
  });

  it('[TDD-08] mudança não salva não impede desligar', async () => {
    await open();
    await press('Mostrar preços: Não');
    expect(isDisabled('Desligar a página')).toBe(false);
  });

  it('[TDD-08] sem os dados atuais, não liga nem desliga', async () => {
    await open();
    await act(async () => useCompanyStore.setState({ isFresh: false }));
    expect(isDisabled('Desligar a página')).toBe(true);
  });

  it('[TDD-08] falha ao ligar mostra o erro e continua desligada', async () => {
    service.updateBookingRules.mockRejectedValue(new Error('x'));
    await open({ booking_page_enabled: false });
    await press('Ligar a página');
    expect(toastText()).toBe('Não foi possível salvar. Tente novamente.');
    expect(screen.getByText('Página desligada')).toBeTruthy();
  });

  it('[TDD-09] compartilha o endereço salvo, e não o que está sendo digitado', async () => {
    await open();
    await fireEvent.changeText(screen.getByPlaceholderText('ex: minha-empresa', { includeHiddenElements: true }), 'outro');
    await press('Compartilhar o link');
    expect(Share.share).toHaveBeenCalledWith({ message: 'https://site.teste/studio-ana' });
  });

  it('[TDD-09] copia e abre pela seção', async () => {
    const copy = jest.spyOn(Clipboard, 'setString').mockImplementation(() => undefined);
    const openUrl = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    await open();
    await press('Copiar o link');
    expect(copy).toHaveBeenCalledWith('https://site.teste/studio-ana');
    await press('Abrir a página');
    expect(openUrl).toHaveBeenCalledWith('https://site.teste/studio-ana');
  });

  it('[TDD-08] a tela diz o que vale na hora e o que precisa salvar', async () => {
    await open({ booking_page_enabled: false });
    expect(screen.getByText('Este botão vale na hora, sem precisar salvar.')).toBeTruthy();
    expect(screen.getByText('As mudanças daqui só valem depois de tocar em Salvar regras.')).toBeTruthy();
    await press('Mostrar preços: Não');
    expect(screen.queryByText('Este botão vale na hora, sem precisar salvar.')).toBeNull();
    expect(screen.getByText('Salve ou desfaça as mudanças abaixo antes de ligar.')).toBeTruthy();
  });

  it('[TDD-08] dois toques em desligar abrem uma pergunta só', async () => {
    await open();
    await press('Desligar a página');
    await press('Desligar a página');
    expect(Alert.alert).toHaveBeenCalledTimes(1);
  });

  it('[TDD-09] sem site publicado, explica no lugar do link', async () => {
    process.env.EXPO_PUBLIC_BOOKING_URL = '';
    await open();
    expect(screen.getByText('O site ainda não foi publicado, então o link não funcionaria.')).toBeTruthy();
    expect(screen.queryByLabelText('Compartilhar o link')).toBeNull();
  });
});

describe('antes de divulgar', () => {
  const NO_SERVICE = 'Cadastre um serviço com duração. Sem isso, não há o que marcar.';
  const CHECK_TEAM = 'Confira o que cada profissional faz.';
  const OWNER = 'Você aparece como profissional. Se não atende, desative-se na Equipe.';

  it('[TDD-22] nada falta: a lista não aparece', async () => {
    await open();
    await waitFor(() => expect(useServiceStore.getState().services).toHaveLength(1));
    expect(screen.queryByText('Antes de divulgar')).toBeNull();
  });

  it('[TDD-22] serviço sem duração conta como nenhum, e o atalho abre Serviços', async () => {
    services.fetchServices.mockResolvedValue([{ ...corte, duration_minutes: 0 }] as never);
    await open({ booking_page_enabled: false });
    expect(await screen.findByText(NO_SERVICE)).toBeTruthy();
    // Só orienta: não impede ligar
    expect(isDisabled('Ligar a página')).toBe(false);
    await press('Abrir Serviços');
    expect(router.navigate).toHaveBeenCalledWith('/services');
  });

  it('[TDD-22] sem conseguir buscar os serviços, não diz que faltam', async () => {
    services.fetchServices.mockRejectedValue(new Error('sem rede'));
    await open();
    expect(screen.queryByText(NO_SERVICE)).toBeNull();
  });

  it.each([
    [{ operating_hours: {} }, 'Defina os horários de atendimento.', 'Abrir Horários de atendimento', 'Horários de atendimento'],
    [{ contact_phone: null }, 'Preencha o telefone: é ele que o cliente usa fora do prazo.', 'Abrir Dados da empresa', 'Dados da empresa'],
  ])('[TDD-22] %j', async (extra, text, shortcut, section) => {
    await open(extra as Partial<Company>);
    expect(screen.getByText(text)).toBeTruthy();
    await press(shortcut);
    expect(screen.getByRole('button', { name: section }).props.accessibilityState.expanded).toBe(true);
  });

  it('[TDD-22] "Já conferi" vale até a quantidade de ativos mudar, e some ao sair da conta', async () => {
    await open({}, [bruno, caio]);
    expect(screen.getByText(CHECK_TEAM)).toBeTruthy();
    expect(screen.getByText(OWNER)).toBeTruthy();
    await press('Já conferi: Confira o que cada profissional faz.');
    expect(screen.queryByText(CHECK_TEAM)).toBeNull();
    expect(screen.getByText(OWNER)).toBeTruthy();
    const team = [bruno, caio, { ...caio, id: 'e3' }];
    await act(async () => useEmployeeStore.setState({ employees: team }));
    expect(screen.getByText(CHECK_TEAM)).toBeTruthy();
    await press('Já conferi: Confira o que cada profissional faz.');
    expect(screen.queryByText(CHECK_TEAM)).toBeNull();
    await act(async () => useAuthStore.getState().logout());
    await act(async () => {
      useCompanyStore.getState().setCompany(company);
      useEmployeeStore.setState({ employees: team });
    });
    expect(screen.getByText(CHECK_TEAM)).toBeTruthy();
  });

  it('[TDD-22] o lembrete abre a Equipe, e "Já conferi" fica guardado no aparelho', async () => {
    await open({}, [bruno, caio]);
    await press(`Já conferi: ${CHECK_TEAM}`);
    expect(JSON.parse(String(mmkvStorage.getItem('team-review-storage'))).state.reviewed).toEqual({ services: 2 });
    await press('Abrir Equipe');
    expect(screen.getByRole('button', { name: 'Equipe' }).props.accessibilityState.expanded).toBe(true);
  });

  it('[TDD-22] dono desativado não recebe o lembrete dele, e um só ativo não recebe nenhum', async () => {
    await open({}, [{ ...bruno, active: false }, caio, { ...caio, id: 'e3' }]);
    expect(screen.getByText(CHECK_TEAM)).toBeTruthy();
    expect(screen.queryByText(OWNER)).toBeNull();
    await act(async () => useEmployeeStore.setState({ employees: [bruno, { ...caio, active: false }] }));
    expect(screen.queryByText(CHECK_TEAM)).toBeNull();
  });
});

describe('configurações', () => {
  it('[TDD-13] grava só o que mudou', async () => {
    await open();
    await press('Mostrar preços: Não');
    await press('Data de nascimento: Obrigatório');
    await press('E-mail: Obrigatório');
    await press('E-mail: Opcional');
    await press('Salvar regras');
    expect(service.updateBookingRules).toHaveBeenCalledWith({ booking_show_prices: false, booking_birth_field: 'required' });
    expect(screen.queryByText('Não salvo')).toBeNull();
  });

  it('[TDD-13] pergunta ligada sem texto não salva; com texto, vai junto', async () => {
    await open();
    expect(screen.queryByLabelText('Texto da pergunta')).toBeNull();
    await press('Pergunta sua: Obrigatório');
    await fireEvent.changeText(screen.getByLabelText('Texto da pergunta'), '   ');
    await press('Salvar regras');
    expect(screen.getByText('Escreva a pergunta')).toBeTruthy();
    expect(service.updateBookingRules).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText('Texto da pergunta'), ' Máquina ou tesoura? ');
    expect(screen.queryByText('Escreva a pergunta')).toBeNull();
    expect(screen.getByLabelText('Texto da pergunta').props.maxLength).toBe(80);
    await press('Salvar regras');
    expect(service.updateBookingRules).toHaveBeenCalledWith({ booking_question_field: 'required', booking_question: 'Máquina ou tesoura?' });
  });

  it('[TDD-13] durante a gravação, o texto não pode ser editado e se perder', async () => {
    let finish: (value: Company) => void = () => undefined;
    service.updateBookingRules.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await open({ booking_question_field: 'optional', booking_question: 'Antiga?' });
    await fireEvent.changeText(screen.getByLabelText('Texto da pergunta'), 'Nova?');
    await press('Salvar regras');
    expect(screen.getByLabelText('Texto da pergunta').props.editable).toBe(false);
    await act(async () => finish({ ...company, booking_question_field: 'optional', booking_question: 'Nova?' }));
    expect(screen.getByLabelText('Texto da pergunta').props.editable).toBe(true);
  });

  it('[TDD-13] mudar só o texto também manda os dois; desligar guarda o texto', async () => {
    await open({ booking_question_field: 'optional', booking_question: 'Antiga?' });
    await fireEvent.changeText(screen.getByLabelText('Texto da pergunta'), 'Nova?');
    await press('Salvar regras');
    expect(service.updateBookingRules).toHaveBeenLastCalledWith({ booking_question_field: 'optional', booking_question: 'Nova?' });
    await press('Pergunta sua: Não pedir');
    await press('Salvar regras');
    expect(service.updateBookingRules).toHaveBeenLastCalledWith({ booking_question_field: 'off', booking_question: 'Nova?' });
  });

  it('[TDD-13] formas de pagamento: marca, desmarca e avisa quando não sobra nenhuma', async () => {
    const NONE = 'Sem nenhuma forma marcada, a página não pergunta como o cliente vai pagar.';
    await open({ booking_payment_methods: ['pix'] });
    await press('Formas de pagamento: Cartão de débito');
    await press('Formas de pagamento: Pix');
    expect(screen.queryByText(NONE)).toBeNull();
    await press('Formas de pagamento: Cartão de débito');
    expect(screen.getByText(NONE)).toBeTruthy();
    await press('Salvar regras');
    expect(service.updateBookingRules).toHaveBeenCalledWith({ booking_payment_methods: [] });
  });

  it('[TDD-13] marcar e desmarcar a mesma forma não conta como mudança', async () => {
    await open({ booking_payment_methods: ['cash', 'pix'] });
    await press('Formas de pagamento: Pix');
    await press('Formas de pagamento: Pix');
    expect(screen.queryByText('Não salvo')).toBeNull();
  });

  it('[TDD-13] escolher o profissional só aparece com mais de um ativo', async () => {
    await open({}, [bruno, { ...caio, active: false }]);
    expect(screen.queryByLabelText('Cliente escolhe o profissional: Sim')).toBeNull();
    await act(async () => useEmployeeStore.setState({ employees: [bruno, caio] }));
    expect(isSelected('Cliente escolhe o profissional: Sim')).toBe(true);
    await press('Cliente escolhe o profissional: Não');
    await press('Salvar regras');
    expect(service.updateBookingRules).toHaveBeenCalledWith({ booking_choose_employee: false });
  });

  it('[TDD-36] empresa salva por uma versão anterior mostra os padrões do banco', async () => {
    const old = Object.fromEntries(Object.entries(company).filter(([key]) => !key.startsWith('booking_')));
    service.getCompanyByOwner.mockResolvedValue(old as never);
    jest.mocked(employeeService.fetchEmployees).mockResolvedValue([bruno, caio]);
    await renderWithProviders(<MoreScreen />);
    await waitFor(() => expect(useCompanyStore.getState().isFresh).toBe(true));
    await fireEvent.press(screen.getByText('Agendamento pelo link'));
    expect(screen.getByText('Página desligada')).toBeTruthy();
    await waitFor(() => expect(isSelected('Cliente escolhe o profissional: Sim')).toBe(true));
    for (const label of ['Mostrar preços: Sim', 'E-mail: Opcional', 'Data de nascimento: Não pedir', 'Observação: Opcional',
      'Pergunta sua: Não pedir', 'Formas de pagamento: Pix', 'Formas de pagamento: Cartão de crédito', 'Formas de pagamento: Dinheiro']) {
      expect(isSelected(label)).toBe(true);
    }
    expect(isSelected('Formas de pagamento: Cartão de débito')).toBe(false);
    expect(screen.queryByText('Não salvo')).toBeNull();
  });
});

it('[TDD-22] a seção abre pelo atalho de outra tela, e de novo no segundo toque', async () => {
  service.getCompanyByOwner.mockResolvedValue(company as never);
  const params = jest.fn(() => ({ section: 'link', request: '1' }));
  Object.assign(jest.requireMock('expo-router'), { useLocalSearchParams: params });
  const view = await renderWithProviders(<MoreTab />);
  await waitFor(() => expect(useCompanyStore.getState().isFresh).toBe(true));
  const section = () => screen.getByRole('button', { name: 'Agendamento pelo link' });
  expect(section().props.accessibilityState.expanded).toBe(true);
  await fireEvent.press(section());
  expect(section().props.accessibilityState.expanded).toBe(false);
  params.mockReturnValue({ section: 'link', request: '2' });
  await view.rerender(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, bottom: 0, left: 0, right: 0 } }}>
      <MoreTab />
    </SafeAreaProvider>
  );
  expect(section().props.accessibilityState.expanded).toBe(true);
});
