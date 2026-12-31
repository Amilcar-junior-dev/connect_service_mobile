import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert, AlertButton } from 'react-native';

import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';

import { ITEM_HEIGHT } from '~/components/inputs/timeSelect/timeSelectDropdown.scheme';
import { Company, ScheduleBlock } from '~/models/company.model';
import { appointmentService } from '~/services/appointmentService';
import { companyService } from '~/services/companyService';
import { scheduleBlockService } from '~/services/scheduleBlockService';
import { bumpAccountVersion } from '~/store/accountVersion';
import { useAuthStore } from '~/store/useAuthStore';
import { useCompanyStore } from '~/store/useCompanyStore';
import { useEmployeeStore } from '~/store/useEmployeeStore';
import { useToastStore } from '~/store/useToastStore';
import { booking, bruno } from '~/utils/testing/appointmentFixtures';
import { renderWithProviders } from '~/utils/testing/renderWithProviders';

import { MoreScreen } from './more.view';

jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));
jest.mock('~/services/companyService', () => ({
  companyService: {
    getCompanyByOwner: jest.fn(),
    updateProfile: jest.fn(),
    updateHours: jest.fn(),
    updateBookingRules: jest.fn(),
    uploadImage: jest.fn(),
  },
}));
jest.mock('~/services/appointmentService', () => ({
  ...jest.requireActual('~/services/appointmentService'),
  appointmentService: { fetchAppointments: jest.fn() },
}));
jest.mock('~/services/scheduleBlockService', () => ({
  scheduleBlockService: { fetchBlocks: jest.fn(), createBlock: jest.fn(), deleteBlock: jest.fn() },
}));

const service = companyService as jest.Mocked<typeof companyService>;
const blockService = scheduleBlockService as jest.Mocked<typeof scheduleBlockService>;

const hours = (start: number, end: number, active = true) => ({
  active,
  startHours: start,
  startMinutes: 0,
  endHours: end,
  endMinutes: 0,
});
const company: Company = {
  id: 'company-1',
  company_name: 'Studio Ana',
  slug: 'studio-ana',
  about: null,
  contact_email: null,
  contact_phone: '11988887777',
  address: 'Rua A',
  city: 'São Paulo',
  state: 'SP',
  zip_code: '01001000',
  instagram: null,
  facebook: null,
  primary_color: null,
  logo_url: 'https://cdn/logo.jpg',
  cover_url: null,
  avatar_url: null,
  booking_min_notice_minutes: 60,
  booking_window_days: 60,
  cancel_deadline_minutes: 120,
  operating_hours: { segunda: hours(8, 17), terca: hours(9, 18), domingo: hours(9, 13, false) },
};
const saved = { id: 'block-1', start_date: '2099-01-10', end_date: '2099-01-15', start_time: null, end_time: null, reason: 'Férias' };

const toastText = () => useToastStore.getState();
const field = (placeholder: string) => screen.getByPlaceholderText(placeholder);
const press = async (label: string) => {
  await fireEvent.press(screen.getByLabelText(label));
};
const open = async (title: string) => {
  await fireEvent.press(screen.getByText(title));
};
const type = async (placeholder: string, text: string) => {
  await fireEvent.changeText(field(placeholder), text);
};
const alertButton = (text: string) =>
  (jest.mocked(Alert.alert).mock.calls.at(-1)?.[2] as AlertButton[]).find((button) => button.text === text);
const isDisabled = (label: string) => screen.getByLabelText(label).props.accessibilityState?.disabled === true;

const NAME = 'Digite o nome da sua empresa';
const SLUG = 'ex: minha-empresa';
const PHONE = '(00) 00000-0000';
const EMAIL = 'exemplo@email.com';

const setup = async () => {
  await renderWithProviders(<MoreScreen />);
  await waitFor(() => expect(useCompanyStore.getState().isLoading).toBe(false));
  await waitFor(() => expect(screen.queryByLabelText('Carregando dados da empresa')).toBeNull());
};
/** Uma gravação que só responde quando o teste mandar. */
const defer = <T,>() => {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
};

beforeEach(() => {
  jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  useCompanyStore.getState().clearCompany();
  useToastStore.setState({ visible: false, description: '', title: undefined });
  service.getCompanyByOwner.mockResolvedValue(company as never);
  service.updateProfile.mockImplementation(async (profile) => ({ ...company, ...profile }));
  service.updateHours.mockImplementation(async (operating_hours) => ({ ...company, operating_hours }));
  service.updateBookingRules.mockImplementation(async (rules) => ({ ...company, ...rules }));
  blockService.fetchBlocks.mockResolvedValue([saved]);
  jest.mocked(appointmentService.fetchAppointments).mockResolvedValue([]);
});

describe('carregamento', () => {
  it('[TDD-12] abre com os dados e os horários salvos', async () => {
    await setup();
    await open('Dados da empresa');
    expect(field(NAME).props.value).toBe('Studio Ana');
    expect(field(SLUG).props.value).toBe('studio-ana');
    expect(field(PHONE).props.value).toBe('(11) 98888-7777');
    await open('Horários de atendimento');
    expect(screen.getByLabelText('Segunda-feira, início: 08:00')).toBeTruthy();
    expect(screen.getByLabelText('Segunda-feira, fim: 17:00')).toBeTruthy();
    // Dia que não está no banco aparece fechado, sem horário inventado
    expect(screen.queryByLabelText(/^Quarta-feira, início/)).toBeNull();
  });

  it('[TDD-13] falha sem dados salvos: mostra erro, nenhum horário e permite tentar de novo', async () => {
    service.getCompanyByOwner.mockRejectedValueOnce(new Error('sem rede'));
    await setup();
    expect(screen.getByText('Não foi possível carregar os dados da empresa.')).toBeTruthy();
    expect(screen.queryByText('Horários de atendimento')).toBeNull();
    await fireEvent.press(screen.getByText('Tentar novamente'));
    await waitFor(() => expect(screen.getByText('Horários de atendimento')).toBeTruthy());
  });

  it('[TDD-14] falha com dados salvos: mostra os últimos, sem poder gravar', async () => {
    useCompanyStore.setState({ company });
    service.getCompanyByOwner.mockRejectedValue(new Error('sem rede'));
    await setup();
    await open('Dados da empresa');
    expect(field(NAME).props.value).toBe('Studio Ana');
    expect(screen.getByText(/últimos dados salvos/)).toBeTruthy();
    expect(isDisabled('Salvar dados')).toBe(true);
    await press('Salvar dados');
    expect(service.updateProfile).not.toHaveBeenCalled();
  });

  it('[TDD-30] não mostra integrações, benefícios nem link falso', async () => {
    await setup();
    for (const text of [/google/i, /benefícios/i, /empresa123/, /integrações/i, /compartilhar app/i]) {
      expect(screen.queryByText(text)).toBeNull();
    }
  });
});

describe('dados da empresa', () => {
  const openProfile = async () => {
    await setup();
    await open('Dados da empresa');
  };

  it.each([
    ['nome vazio', NAME, '', 'O nome precisa ter 2 caracteres ou mais'],
    ['endereço curto', SLUG, 'a', 'O endereço precisa ter 2 caracteres ou mais'],
    ['endereço com maiúscula e espaço', SLUG, 'Studio Ana', /letras minúsculas/],
    ['endereço com sublinhado', SLUG, 'studio_ana', /letras minúsculas/],
    ['endereço reservado', SLUG, 'download', /reservado/],
  ])('[TDD-15] recusa %s', async (_name, placeholder, value, message) => {
    await openProfile();
    await type(placeholder, value);
    await press('Salvar dados');
    await waitFor(() => expect(screen.getByText(message)).toBeTruthy());
    expect(service.updateProfile).not.toHaveBeenCalled();
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it('[TDD-18] valida e-mail e telefone, e grava o telefone só com dígitos', async () => {
    await openProfile();
    await type(EMAIL, 'ana@');
    await type(PHONE, '(11) 9');
    await press('Salvar dados');
    await waitFor(() => expect(screen.getByText('E-mail inválido')).toBeTruthy());
    expect(screen.getByText('Informe um telefone válido com DDD')).toBeTruthy();
    expect(service.updateProfile).not.toHaveBeenCalled();

    await type(EMAIL, '');
    await type(PHONE, '+55 11 97777-6666');
    await press('Salvar dados');
    await waitFor(() => expect(service.updateProfile).toHaveBeenCalledTimes(1));
    expect(service.updateProfile.mock.calls[0][0]).toEqual({ contact_phone: '11977776666' });
  });

  it('[TDD-17] mudar o endereço pede confirmação, e cancelar não grava', async () => {
    await openProfile();
    await type(SLUG, 'ana-studio');
    await press('Salvar dados');
    await waitFor(() => expect(Alert.alert).toHaveBeenCalled());
    await act(async () => alertButton('Cancelar')?.onPress?.());
    expect(service.updateProfile).not.toHaveBeenCalled();
    await press('Salvar dados');
    await waitFor(() => expect(Alert.alert).toHaveBeenCalledTimes(2));
    await act(async () => alertButton('Mudar endereço')?.onPress?.());
    expect(service.updateProfile.mock.calls[0][0].slug).toBe('ana-studio');
    expect(useCompanyStore.getState().company?.slug).toBe('ana-studio');
  });

  it('[TDD-17] confirmar depois de trocar de conta não grava', async () => {
    await openProfile();
    await type(SLUG, 'ana-studio');
    await press('Salvar dados');
    await waitFor(() => expect(Alert.alert).toHaveBeenCalled());
    bumpAccountVersion();
    await act(async () => alertButton('Mudar endereço')?.onPress?.());
    expect(service.updateProfile).not.toHaveBeenCalled();
  });

  it('[TDD-16] endereço já usado aparece no campo', async () => {
    service.updateProfile.mockRejectedValue({ code: '23505' });
    await openProfile();
    await type(SLUG, 'ocupado');
    await press('Salvar dados');
    await waitFor(() => expect(Alert.alert).toHaveBeenCalled());
    await act(async () => alertButton('Mudar endereço')?.onPress?.());
    expect(screen.getByText('Este endereço já está em uso')).toBeTruthy();
    expect(field(SLUG).props.value).toBe('ocupado');
    expect(useCompanyStore.getState().company?.slug).toBe('studio-ana');
  });

  const pickImage = () => {
    jest.mocked(ImagePicker.requestMediaLibraryPermissionsAsync).mockResolvedValue({ granted: true } as never);
    jest
      .mocked(ImagePicker.launchImageLibraryAsync)
      .mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///nova.jpg', base64: 'Zm90bw==' }] } as never);
  };

  it('[TDD-19] envia a capa nova, mantém o logo e grava as URLs', async () => {
    pickImage();
    service.uploadImage.mockResolvedValue('https://cdn/capa.jpg');
    await openProfile();
    await press('Escolher capa');
    await waitFor(() => expect(screen.getByLabelText('Remover capa')).toBeTruthy());
    expect(screen.getByText('Não salvo')).toBeTruthy();
    await press('Salvar dados');
    await waitFor(() => expect(service.updateProfile).toHaveBeenCalled());
    expect(service.uploadImage.mock.calls).toEqual([[{ kind: 'cover', base64: 'Zm90bw==' }]]);
    expect(service.updateProfile.mock.calls[0][0]).toEqual({ cover_url: 'https://cdn/capa.jpg' });
    expect(useCompanyStore.getState().company?.logo_url).toBe('https://cdn/logo.jpg');
    await waitFor(() => expect(screen.queryByText('Não salvo')).toBeNull());
  });

  it('[TDD-19] remover o logo grava nulo', async () => {
    await openProfile();
    // Só o logo tem imagem salva
    await press('Remover foto: Logotipo');
    await press('Salvar dados');
    await waitFor(() => expect(service.updateProfile).toHaveBeenCalled());
    expect(service.updateProfile.mock.calls[0][0].logo_url).toBeNull();
    expect(service.uploadImage).not.toHaveBeenCalled();
  });

  it('[TDD-20] falha no envio da imagem não grava nada', async () => {
    pickImage();
    service.uploadImage.mockRejectedValue(new Error('sem rede'));
    await openProfile();
    await press('Escolher capa');
    await press('Salvar dados');
    await waitFor(() => expect(toastText().title).toBe('Erro ao enviar a imagem'));
    expect(service.updateProfile).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Remover capa')).toBeTruthy();
  });

  it('[TDD-20] nova tentativa não reenvia a imagem que já subiu', async () => {
    pickImage();
    service.uploadImage.mockResolvedValue('https://cdn/capa.jpg');
    service.updateProfile.mockRejectedValueOnce(new Error('sem rede'));
    await openProfile();
    await press('Escolher capa');
    await press('Salvar dados');
    await waitFor(() => expect(toastText().description).toBe('Não foi possível salvar. Tente novamente.'));
    await press('Salvar dados');
    await waitFor(() => expect(service.updateProfile).toHaveBeenCalledTimes(2));
    expect(service.uploadImage).toHaveBeenCalledTimes(1);
  });

  it('[TDD-21] dois toques gravam uma vez, e o sucesso só aparece depois da resposta', async () => {
    const pending = defer<Company>();
    service.updateProfile.mockReturnValue(pending.promise);
    await openProfile();
    await type(NAME, 'Novo nome');
    await press('Salvar dados');
    await waitFor(() => expect(service.updateProfile).toHaveBeenCalled());
    await press('Salvar dados');
    expect(service.updateProfile).toHaveBeenCalledTimes(1);
    expect(toastText().visible).toBe(false);
    await act(async () => pending.resolve({ ...company, company_name: 'Novo nome' }));
    expect(toastText().description).toBe('Dados da empresa salvos!');
  });

  it('[TDD-22] falha ao gravar mostra o erro e mantém o que foi digitado', async () => {
    service.updateProfile.mockRejectedValue(new Error('sem rede'));
    await openProfile();
    await type(NAME, 'Novo nome');
    await press('Salvar dados');
    await waitFor(() => expect(toastText().description).toBe('Não foi possível salvar. Tente novamente.'));
    expect(field(NAME).props.value).toBe('Novo nome');
    expect(useCompanyStore.getState().company?.company_name).toBe('Studio Ana');
  });

  it('[TDD-35] grava só o que mudou, sem desfazer o que outro aparelho alterou', async () => {
    await openProfile();
    await type(PHONE, '(11) 97777-6666');
    await press('Salvar dados');
    await waitFor(() => expect(service.updateProfile).toHaveBeenCalledWith({ contact_phone: '11977776666' }));
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it('[TDD-35] apagar um campo grava nulo', async () => {
    await openProfile();
    await type(PHONE, '');
    await press('Salvar dados');
    await waitFor(() => expect(service.updateProfile).toHaveBeenCalledWith({ contact_phone: null }));
  });

  it('[TDD-19] escolher e remover uma capa, sem outra salva, não deixa mudança pendente', async () => {
    pickImage();
    await openProfile();
    await press('Escolher capa');
    await press('Remover capa');
    expect(screen.queryByText('Não salvo')).toBeNull();
  });

  it('[TDD-35] sem mudança, avisa e não grava', async () => {
    await openProfile();
    await press('Salvar dados');
    await waitFor(() => expect(toastText().description).toBe('Nenhuma mudança para salvar.'));
    expect(service.updateProfile).not.toHaveBeenCalled();
  });

  it('[TDD-21] dois toques com endereço novo abrem um aviso só', async () => {
    await openProfile();
    await type(SLUG, 'ana-studio');
    await press('Salvar dados');
    await press('Salvar dados');
    await waitFor(() => expect(Alert.alert).toHaveBeenCalled());
    expect(Alert.alert).toHaveBeenCalledTimes(1);
  });

  it('[TDD-19] envia a foto do dono', async () => {
    pickImage();
    service.uploadImage.mockResolvedValue('https://cdn/dono.jpg');
    await openProfile();
    await press('Escolher foto: Sua foto');
    await press('Salvar dados');
    await waitFor(() => expect(service.updateProfile).toHaveBeenCalledWith({ avatar_url: 'https://cdn/dono.jpg' }));
    expect(service.uploadImage.mock.calls[0][0].kind).toBe('avatar');
  });

  it('[TDD-36] resposta atrasada dos dados não desfaz os horários já salvos', async () => {
    const pending = defer<Company>();
    service.updateProfile.mockReturnValue(pending.promise);
    await openProfile();
    await type(NAME, 'Novo nome');
    await press('Salvar dados');
    await waitFor(() => expect(service.updateProfile).toHaveBeenCalled());
    await open('Horários de atendimento');
    await press('Segunda-feira, adicionar intervalo');
    await press('Salvar horários');
    await waitFor(() => expect(toastText().description).toBe('Horários salvos!'));
    await act(async () => pending.resolve({ ...company, company_name: 'Novo nome' }));
    expect(useCompanyStore.getState().company?.company_name).toBe('Novo nome');
    expect(screen.getByLabelText('Segunda-feira, fim do intervalo: 13:00')).toBeTruthy();
  });

  it('[TDD-31] fechar e abrir a seção mantém a mudança e o aviso', async () => {
    await openProfile();
    await type(NAME, 'Rascunho');
    await open('Dados da empresa');
    expect(screen.getByText('Não salvo')).toBeTruthy();
    await open('Dados da empresa');
    expect(field(NAME).props.value).toBe('Rascunho');
  });

  it('[TDD-31] salvar os horários não apaga o que está sendo digitado nos dados', async () => {
    await openProfile();
    await type(NAME, 'Rascunho');
    await open('Horários de atendimento');
    await press('Segunda-feira, adicionar intervalo');
    await press('Salvar horários');
    await waitFor(() => expect(toastText().description).toBe('Horários salvos!'));
    await open('Dados da empresa');
    expect(field(NAME).props.value).toBe('Rascunho');
  });
});

describe('horários', () => {
  const openHours = async () => {
    await setup();
    await open('Horários de atendimento');
  };
  const savedWeek = () => service.updateHours.mock.calls[0][0];

  it('[TDD-23] copia horário e intervalo, e o domingo segue fechado', async () => {
    await openHours();
    await press('Segunda-feira, adicionar intervalo');
    await open('Copiar Segunda-feira para os outros dias');
    await press('Salvar horários');
    await waitFor(() => expect(service.updateHours).toHaveBeenCalled());
    const pause = { startHours: 12, startMinutes: 0, endHours: 13, endMinutes: 0 };
    expect(savedWeek().terca).toEqual({ ...hours(8, 17), break: pause });
    expect(savedWeek().domingo).toEqual({ ...hours(8, 17, false), break: pause });
  });

  it('[TDD-24] dia inválido mostra o erro e nada é gravado', async () => {
    service.getCompanyByOwner.mockResolvedValue({ ...company, operating_hours: { segunda: hours(18, 9) } } as never);
    await openHours();
    expect(screen.getByText('O início precisa ser antes do fim')).toBeTruthy();
    await press('Salvar horários');
    expect(toastText().description).toBe('Corrija os dias com erro para salvar.');
    expect(service.updateHours).not.toHaveBeenCalled();
  });

  it('[TDD-25] grava o intervalo e some o aviso de não salvo', async () => {
    await openHours();
    await press('Segunda-feira, adicionar intervalo');
    expect(screen.getByText('Não salvo')).toBeTruthy();
    await press('Salvar horários');
    await waitFor(() => expect(screen.queryByText('Não salvo')).toBeNull());
    expect(savedWeek().segunda.break).toEqual({ startHours: 12, startMinutes: 0, endHours: 13, endMinutes: 0 });
    expect(screen.getByLabelText('Segunda-feira, fim do intervalo: 13:00')).toBeTruthy();
  });

  /** Gira a roda do seletor até o item da posição pedida. */
  it('[TDD-37] desliga um dia, muda uma hora pelo seletor e grava', async () => {
    await openHours();
    await press('Terça-feira, aberto');
    await press('Segunda-feira, início: 08:00');
    // "07" só existe nas horas; "45" só existe nos minutos quando o passo é 15
    await scrollTo('07', 10);
    await scrollTo('45', 1);
    await fireEvent.press(screen.getByText('Confirmar'));
    expect(screen.getByLabelText('Segunda-feira, início: 10:15')).toBeTruthy();
    await press('Salvar horários');
    await waitFor(() => expect(service.updateHours).toHaveBeenCalled());
    expect(savedWeek().segunda).toMatchObject({ active: true, startHours: 10, startMinutes: 15, endHours: 17 });
    expect(savedWeek().terca.active).toBe(false);
  });

  it('[TDD-37] o seletor oferece os minutos de 15 em 15', async () => {
    await openHours();
    await press('Segunda-feira, início: 08:00');
    for (const minute of ['30', '45']) expect(screen.getByText(minute)).toBeTruthy();
    // 00 e 15 também existem nas horas
    for (const minute of ['00', '15']) expect(screen.getAllByText(minute)).toHaveLength(2);
    for (const minute of ['25', '40', '50', '59']) expect(screen.queryByText(minute)).toBeNull();
  });

  it('[TDD-35] mantém os dias que outro aparelho mudou', async () => {
    await openHours();
    service.getCompanyByOwner.mockResolvedValue({
      ...company, operating_hours: { segunda: hours(8, 17), terca: hours(6, 12) },
    } as never);
    await press('Segunda-feira, adicionar intervalo');
    await press('Salvar horários');
    await waitFor(() => expect(service.updateHours).toHaveBeenCalled());
    expect(savedWeek().segunda.break).toBeTruthy();
    expect(savedWeek().terca).toMatchObject(hours(6, 12));
  });

  it('[TDD-23] não oferece copiar de um dia fechado', async () => {
    await openHours();
    await press('Segunda-feira, aberto');
    expect(screen.getByText('Copiar Terça-feira para os outros dias')).toBeTruthy();
    await press('Terça-feira, aberto');
    expect(screen.queryByText(/^Copiar/)).toBeNull();
  });

  it('[TDD-23] copiar horários iguais não marca como não salvo', async () => {
    const week = Object.fromEntries(
      ['segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado', 'domingo'].map((day) => [day, hours(8, 17)])
    );
    service.getCompanyByOwner.mockResolvedValue({ ...company, operating_hours: week } as never);
    await openHours();
    await open('Copiar Segunda-feira para os outros dias');
    expect(screen.queryByText('Não salvo')).toBeNull();
  });

  it('[TDD-24] avisa quando todos os dias estão fechados', async () => {
    service.getCompanyByOwner.mockResolvedValue({ ...company, operating_hours: null } as never);
    await openHours();
    expect(screen.getByText(/ninguém vai conseguir agendar/)).toBeTruthy();
  });
});

const scrollTo = async (visibleItem: string, index: number) => {
  await fireEvent(screen.getByText(visibleItem), 'momentumScrollEnd', {
    nativeEvent: { contentOffset: { y: index * ITEM_HEIGHT } },
  });
};

describe('agendamentos afetados', () => {
  // 05/01/2099 é uma segunda-feira: a empresa abre das 08:00 às 17:00
  const future = { ...booking, appointment_date: '2099-01-05', start_time: '08:00', end_time: '08:30' };
  const rui = { ...future, id: 'a2', client_name: 'Rui', start_time: '10:00', end_time: '10:30' };

  it('[TDD-25] horário reduzido lista quem ficou de fora, sem mexer neles', async () => {
    useEmployeeStore.setState({ employees: [bruno], isFresh: true });
    jest.mocked(appointmentService.fetchAppointments).mockResolvedValue([future, rui]);
    await setup();
    await open('Horários de atendimento');
    await press('Segunda-feira, início: 08:00');
    await scrollTo('07', 9);
    await fireEvent.press(screen.getByText('Confirmar'));
    await press('Salvar horários');
    expect(await screen.findByText('Ana')).toBeTruthy();
    expect(screen.queryByText('Rui')).toBeNull();
    expect(screen.getByText(/continuam marcados/)).toBeTruthy();
    // Salvar outro dia não pode tirar da lista quem continua fora
    service.getCompanyByOwner.mockResolvedValue({
      ...company, operating_hours: service.updateHours.mock.calls[0][0],
    } as never);
    await press('Terça-feira, aberto');
    await press('Salvar horários');
    await waitFor(() => expect(service.updateHours).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('Ana')).toBeTruthy();
  });

  it('[TDD-25] folga lista quem cai nela, e excluir a folga tira a lista', async () => {
    jest.mocked(appointmentService.fetchAppointments).mockResolvedValue([future, { ...rui, appointment_date: '2099-01-06' }]);
    blockService.createBlock.mockImplementation(async (block) => ({ id: 'novo', ...block }));
    blockService.deleteBlock.mockResolvedValue(undefined);
    await setup();
    await open('Folgas e bloqueios');
    await type('DD/MM/AAAA', '05/01/2099');
    await press('Adicionar folga');
    expect(await screen.findByText('Ana')).toBeTruthy();
    expect(screen.queryByText('Rui')).toBeNull();
    await press('Excluir folga de 05/01/2099, dia inteiro');
    await act(async () => alertButton('Excluir')?.onPress?.());
    expect(screen.queryByText('Ana')).toBeNull();
  });

  it('[TDD-25] folga sem ninguém marcado diz isso', async () => {
    blockService.createBlock.mockImplementation(async (block) => ({ id: 'novo', ...block }));
    await setup();
    await open('Folgas e bloqueios');
    await type('DD/MM/AAAA', '05/01/2099');
    await press('Adicionar folga');
    expect(await screen.findByText('Nenhum agendamento cai nesta folga.')).toBeTruthy();
  });
});

describe('folgas', () => {
  const openBlocks = async () => {
    await setup();
    await open('Folgas e bloqueios');
  };

  it('[TDD-26] mostra as folgas e grava uma de dia inteiro', async () => {
    blockService.createBlock.mockImplementation(async (block) => ({ id: 'block-2', ...block }));
    await openBlocks();
    expect(screen.getByText('10/01/2099 a 15/01/2099, dia inteiro')).toBeTruthy();
    await type('DD/MM/AAAA', '05/01/2099');
    await press('Adicionar folga');
    await waitFor(() => expect(screen.getByText('05/01/2099, dia inteiro')).toBeTruthy());
    expect(blockService.createBlock).toHaveBeenCalledWith({
      start_date: '2099-01-05', end_date: '2099-01-05', start_time: null, end_time: null, reason: null,
    }, undefined);
    expect(field('DD/MM/AAAA').props.value).toBe('');
  });

  it('[TDD-26] grava uma folga de período', async () => {
    blockService.createBlock.mockImplementation(async (block) => ({ id: 'block-2', ...block }));
    await openBlocks();
    await type('DD/MM/AAAA', '05/01/2099');
    await press('Só um período');
    await press('Adicionar folga');
    await waitFor(() => expect(screen.getByText('05/01/2099, das 12:00 às 14:00')).toBeTruthy());
    expect(blockService.createBlock.mock.calls[0][0]).toMatchObject({ start_time: '12:00', end_time: '14:00' });
  });

  it.each([
    ['fim antes do início', '10/01/2099', '05/01/2099', 'O fim não pode ser antes do início'],
    ['data que não existe', '31/02/2099', '', 'Data inválida'],
    ['data que já passou', '05/01/2020', '', 'Esta data já passou'],
  ])('[TDD-26] recusa %s', async (_name, start, end, message) => {
    await openBlocks();
    await type('DD/MM/AAAA', start);
    await type('Mesmo dia', end);
    await press('Adicionar folga');
    await waitFor(() => expect(screen.getByText(message)).toBeTruthy());
    expect(blockService.createBlock).not.toHaveBeenCalled();
  });

  it('[TDD-26] exclui só depois de confirmar', async () => {
    blockService.deleteBlock.mockResolvedValue(undefined);
    await openBlocks();
    await press('Excluir folga de 10/01/2099 a 15/01/2099, dia inteiro');
    expect(blockService.deleteBlock).not.toHaveBeenCalled();
    await act(async () => alertButton('Excluir')?.onPress?.());
    expect(blockService.deleteBlock).toHaveBeenCalledWith('block-1');
    expect(screen.getByText('Nenhuma folga programada.')).toBeTruthy();
  });

  it('[TDD-26] o erro some ao corrigir o início', async () => {
    await openBlocks();
    await type('DD/MM/AAAA', '10/01/2099');
    await type('Mesmo dia', '05/01/2099');
    await press('Adicionar folga');
    await waitFor(() => expect(screen.getByText('O fim não pode ser antes do início')).toBeTruthy());
    await type('DD/MM/AAAA', '01/01/2099');
    await waitFor(() => expect(screen.queryByText('O fim não pode ser antes do início')).toBeNull());
  });

  it('[TDD-14] sem os dados atuais, não adiciona nem exclui folga', async () => {
    useCompanyStore.setState({ company });
    service.getCompanyByOwner.mockRejectedValue(new Error('sem rede'));
    await openBlocks();
    await waitFor(() => expect(screen.getByText('Férias')).toBeTruthy());
    expect(isDisabled('Adicionar folga')).toBe(true);
    await press('Excluir folga de 10/01/2099 a 15/01/2099, dia inteiro');
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it('[TDD-26] falha ao carregar permite tentar de novo', async () => {
    blockService.fetchBlocks.mockRejectedValueOnce(new Error('sem rede'));
    await openBlocks();
    await fireEvent.press(screen.getByText('Tentar novamente'));
    await waitFor(() => expect(screen.getByText('Férias')).toBeTruthy());
  });
});

describe('agendamento pelo link', () => {
  it('[TDD-27] sem valores salvos, usa 1 hora, 60 dias e 2 horas', async () => {
    const old: Partial<Company> = { ...company };
    delete old.booking_min_notice_minutes;
    delete old.booking_window_days;
    delete old.cancel_deadline_minutes;
    service.getCompanyByOwner.mockResolvedValue(old as never);
    await setup();
    await open('Agendamento pelo link');
    for (const label of ['Antecedência mínima: 1 h', 'Agenda aberta: 60 dias', 'Prazo para cancelar: 2 h']) {
      expect(screen.getByLabelText(label).props.accessibilityState.selected).toBe(true);
    }
    await press('Agenda aberta: 30 dias');
    await press('Salvar regras');
    await waitFor(() => expect(service.updateBookingRules).toHaveBeenCalled());
    expect(service.updateBookingRules).toHaveBeenCalledWith({ booking_window_days: 30 });
  });
});

describe('troca de conta durante a gravação', () => {
  const other = { ...company, id: 'company-2', company_name: 'Outra empresa' };
  const switchAccount = () =>
    act(async () => {
      bumpAccountVersion();
      useCompanyStore.getState().clearCompany();
      useCompanyStore.getState().setCompany(other);
    });

  it.each([
    ['dados', 'Dados da empresa', 'Salvar dados', 'updateProfile', () => type(NAME, 'Mudou')],
    ['horários', 'Horários de atendimento', 'Salvar horários', 'updateHours', () => press('Segunda-feira, aberto')],
    ['regras', 'Agendamento pelo link', 'Salvar regras', 'updateBookingRules', () => press('Agenda aberta: 30 dias')],
  ] as const)('[TDD-29] %s: a resposta não afeta a conta nova', async (_name, title, button, method, change) => {
    const pending = defer<Company>();
    service[method].mockReturnValue(pending.promise);
    await setup();
    await open(title);
    await change();
    await press(button);
    await waitFor(() => expect(service[method]).toHaveBeenCalled());
    await switchAccount();
    await act(async () => pending.resolve({ ...company, company_name: 'Conta antiga' }));
    expect(useCompanyStore.getState().company).toEqual(other);
    expect(toastText().visible).toBe(false);
  });

  it('[TDD-29] folga: a resposta não aparece na conta nova', async () => {
    const pending = defer<ScheduleBlock>();
    blockService.createBlock.mockReturnValue(pending.promise);
    await setup();
    await open('Folgas e bloqueios');
    await type('DD/MM/AAAA', '05/01/2099');
    await press('Adicionar folga');
    await waitFor(() => expect(blockService.createBlock).toHaveBeenCalled());
    await switchAccount();
    await act(async () => pending.resolve({ ...saved, id: 'block-9', reason: 'Da conta antiga' }));
    expect(screen.queryByText('Da conta antiga')).toBeNull();
    expect(toastText().visible).toBe(false);
  });

  it('[TDD-29] o que estava em edição some quando outra empresa entra', async () => {
    await setup();
    await open('Dados da empresa');
    await type(NAME, 'Rascunho da Ana');
    await switchAccount();
    expect(field(NAME).props.value).toBe('Outra empresa');
    expect(screen.queryByText('Não salvo')).toBeNull();
  });
});

it('[TDD-31] sair explica o que fica e o que se perde', async () => {
  useAuthStore.setState({ token: 't' });
  await setup();
  await open('Sair');
  await fireEvent.press(screen.getByText('Confirmar Logout'));
  const message = jest.mocked(Alert.alert).mock.calls[0][1];
  expect(message).toContain('Agendamentos, equipe, serviços e clientes continuam salvos');
  // Nada mais se perde ao sair
  expect(message).not.toMatch(/apagad/);
});

it('[TDD-06] "Excluir conta" abre a tela de exclusão mesmo sem a empresa carregada', async () => {
  service.getCompanyByOwner.mockRejectedValue(new Error('sem rede'));
  await renderWithProviders(<MoreScreen />);
  await fireEvent.press(screen.getByText('Excluir conta'));
  expect(router.push).toHaveBeenCalledWith('/delete-account');
});
