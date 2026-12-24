import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as ImagePicker from 'expo-image-picker';

import { clientService } from '~/services/clientService';
import { useModalStore } from '~/store/useModalStore';
import { useClientStore } from '~/store/useClientStore';
import { renderWithProviders } from '~/utils/testing/renderWithProviders';

import { ModalNewClient } from './ModalNewClient.view';

jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));
jest.mock('~/services/clientService', () => ({
  clientService: {
    checkPhoneExists: jest.fn(),
    createClient: jest.fn(),
    updateClient: jest.fn(),
    uploadClientAvatar: jest.fn(),
  },
}));

const service = clientService as jest.Mocked<typeof clientService>;
const { pressHardwareBack } = jest.requireActual<{ pressHardwareBack: () => void }>('react-native-modalize');
const field = (placeholder: string) => screen.getByPlaceholderText(placeholder);
const isDisabled = (label: string) => screen.getByLabelText(label).props.accessibilityState?.disabled === true;

describe('ModalNewClient', () => {
  beforeEach(() => {
    useClientStore.setState({ clients: [] });
    useModalStore.getState().openModal('CLIENT');
    service.checkPhoneExists.mockResolvedValue(false);
    service.createClient.mockImplementation(async (payload) => ({ id: 'new', ...payload }));
  });

  it('[TDD-54] aplica máscaras, libera o botão e grava o que foi digitado', async () => {
    await renderWithProviders(<ModalNewClient />);
    expect(isDisabled('Salvar')).toBe(true);

    await fireEvent.changeText(field('Nome do cliente'), 'Ana');
    await fireEvent.changeText(field('(00) 00000-0000'), '+55 11 98888-7777');
    await fireEvent.changeText(field('DD/MM/AAAA'), '10051990');
    await fireEvent.changeText(field('Preferências, alergias e outros detalhes'), 'Alergia a amônia');
    expect(field('(00) 00000-0000').props.value).toBe('(11) 98888-7777');
    expect(field('DD/MM/AAAA').props.value).toBe('10/05/1990');

    await waitFor(() => expect(isDisabled('Salvar')).toBe(false));
    await fireEvent.press(screen.getByLabelText('Salvar'));

    await waitFor(() =>
      expect(service.createClient).toHaveBeenCalledWith({
        name: 'Ana',
        phone: '11988887777',
        email: null,
        birth_date: '10/05/1990',
        notes: 'Alergia a amônia',
        avatar_url: null,
      })
    );
  });

  it('[TDD-54] mostra a mensagem de erro no campo inválido e mantém o botão desabilitado', async () => {
    await renderWithProviders(<ModalNewClient />);
    await fireEvent.changeText(field('(00) 00000-0000'), '119');
    await fireEvent(field('(00) 00000-0000'), 'blur');
    await fireEvent(field('Nome do cliente'), 'blur');

    expect(await screen.findByText('Informe um telefone válido com DDD')).toBeTruthy();
    expect(await screen.findByText('Nome é obrigatório')).toBeTruthy();
    expect(isDisabled('Salvar')).toBe(true);
  });

  it('[TDD-54] envia a foto escolhida na galeria', async () => {
    (ImagePicker.requestMediaLibraryPermissionsAsync as jest.Mock).mockResolvedValue({ granted: true });
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///foto.jpg', base64: 'YWJj' }],
    });
    service.uploadClientAvatar.mockResolvedValue('https://url.com/foto.jpg');
    await renderWithProviders(<ModalNewClient />);
    await fireEvent.changeText(field('Nome do cliente'), 'Ana');
    await fireEvent.changeText(field('(00) 00000-0000'), '11988887777');
    await fireEvent.press(screen.getByLabelText('Escolher foto'));
    await fireEvent.press(await screen.findByLabelText('Salvar'));

    await waitFor(() => expect(service.uploadClientAvatar).toHaveBeenCalledWith('YWJj'));
    await waitFor(() =>
      expect(service.createClient).toHaveBeenCalledWith(
        expect.objectContaining({ avatar_url: 'https://url.com/foto.jpg' })
      )
    );
  });

  it('[TDD-49] bloqueia Fechar e Salvar enquanto grava', async () => {
    let finish: (exists: boolean) => void = () => {};
    service.checkPhoneExists.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await renderWithProviders(<ModalNewClient />);
    await fireEvent.changeText(field('Nome do cliente'), 'Ana');
    await fireEvent.changeText(field('(00) 00000-0000'), '11988887777');
    expect(isDisabled('Fechar')).toBe(false);
    await waitFor(() => expect(isDisabled('Salvar')).toBe(false));
    // Sem await: o toque só termina quando a gravação terminar
    const saving = fireEvent.press(screen.getByLabelText('Salvar'));

    await waitFor(() => expect(isDisabled('Fechar')).toBe(true));
    expect(isDisabled('Salvar')).toBe(true);

    finish(true);
    await saving;
    await waitFor(() => expect(isDisabled('Fechar')).toBe(false));
  });

  it('[TDD-56] o botão voltar não fecha durante a gravação, e os dados continuam após a falha', async () => {
    let finish: (exists: boolean) => void = () => {};
    service.checkPhoneExists.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await renderWithProviders(<ModalNewClient />);
    await fireEvent.changeText(field('Nome do cliente'), 'Ana');
    await fireEvent.changeText(field('(00) 00000-0000'), '11988887777');
    await waitFor(() => expect(isDisabled('Salvar')).toBe(false));
    const saving = fireEvent.press(screen.getByLabelText('Salvar'));
    await waitFor(() => expect(service.checkPhoneExists).toHaveBeenCalled());

    pressHardwareBack();
    expect(useModalStore.getState().activeModal).toBe('CLIENT');

    finish(true);
    await saving;
    expect(field('Nome do cliente').props.value).toBe('Ana');

    await act(async () => pressHardwareBack());
    expect(useModalStore.getState().activeModal).toBeNull();
  });

  it('[TDD-58] fecha pelo X quando nada está sendo gravado', async () => {
    await renderWithProviders(<ModalNewClient />);
    await fireEvent.press(screen.getByLabelText('Fechar'));
    expect(useModalStore.getState().activeModal).toBeNull();
  });

  it('[TDD-60] remove a foto pelo botão e grava sem ela', async () => {
    const client = { id: '1', name: 'Ana', phone: '11988887777', avatar_url: 'https://url.com/foto.jpg' };
    service.updateClient.mockResolvedValue({ ...client, avatar_url: null });
    await renderWithProviders(<ModalNewClient data={{ client }} />);
    await fireEvent.press(screen.getByLabelText('Remover foto'));
    expect(screen.queryByLabelText('Remover foto')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Salvar'));

    await waitFor(() =>
      expect(service.updateClient).toHaveBeenCalledWith('1', expect.objectContaining({ avatar_url: null }))
    );
  });

  it('[TDD-64] bloqueia campos e foto durante o salvamento e libera depois da falha', async () => {
    const client = { id: '1', name: 'Ana', phone: '11988887777', avatar_url: 'https://url.com/foto.jpg' };
    let fail: () => void = () => {};
    service.updateClient.mockReturnValue(new Promise((_resolve, reject) => (fail = () => reject(new Error('sem rede')))));
    await renderWithProviders(<ModalNewClient data={{ client }} />);
    const saving = fireEvent.press(screen.getByLabelText('Salvar'));
    await waitFor(() => expect(service.updateClient).toHaveBeenCalled());

    const placeholders = [
      'Nome do cliente',
      '(00) 00000-0000',
      'cliente@email.com',
      'DD/MM/AAAA',
      'Preferências, alergias e outros detalhes',
    ];
    placeholders.forEach((placeholder) => expect(field(placeholder).props.editable).toBe(false));
    expect(isDisabled('Trocar foto')).toBe(true);
    expect(isDisabled('Remover foto')).toBe(true);

    fail();
    await saving;
    await waitFor(() => expect(isDisabled('Trocar foto')).toBe(false));
    placeholders.forEach((placeholder) => expect(field(placeholder).props.editable).toBe(true));
    await fireEvent.changeText(field('Nome do cliente'), 'Ana Maria');
    expect(field('Nome do cliente').props.value).toBe('Ana Maria');
  });
});
