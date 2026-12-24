import { act, renderHook, waitFor } from '@testing-library/react-native';

import { Client } from '~/models/client.model';
import { clientService } from '~/services/clientService';
import { bumpAccountVersion } from '~/store/accountVersion';
import { useClientStore } from '~/store/useClientStore';
import { useModalStore } from '~/store/useModalStore';
import { useToastStore } from '~/store/useToastStore';

import { ClientSchema } from './modalNewClient.schema';
import { ModalNewClientData, useModalNewClientViewModel } from './modalNewClient.viewModel';

jest.mock('~/services/clientService', () => ({
  clientService: {
    checkPhoneExists: jest.fn(),
    createClient: jest.fn(),
    updateClient: jest.fn(),
    uploadClientAvatar: jest.fn(),
  },
}));

const service = clientService as jest.Mocked<typeof clientService>;
const DUPLICATED = 'Já existe um cliente ativo com este telefone';
const existing: Client = {
  id: 'client-1',
  name: 'Carlos',
  phone: '11966666666',
  email: 'carlos@example.com',
  avatar_url: 'https://url.com/antiga.jpg',
};

async function setup(data?: ModalNewClientData) {
  const { result, unmount } = await renderHook(() => useModalNewClientViewModel(data));
  return {
    unmount,
    vm: result,
    type: (field: 'name' | 'phone' | 'birth_date' | 'email', value: string) =>
      act(async () => result.current.methods.setValue(field, value, { shouldValidate: true, shouldTouch: true })),
    pickImage: (uri: string, base64?: string) => act(async () => result.current.handleChangeImage(uri, base64)),
    submit: () => act(async () => result.current.onSubmit()),
  };
}

async function setupFilled() {
  const form = await setup();
  await form.type('name', 'Ana');
  await form.type('phone', '(11) 98888-7777');
  return form;
}

const isModalOpen = () => useModalStore.getState().activeModal === 'CLIENT';

describe('useModalNewClientViewModel', () => {
  beforeEach(() => {
    useClientStore.setState({ clients: [] });
    useToastStore.setState({ visible: false, title: undefined, description: '' });
    useModalStore.getState().openModal('CLIENT');
    service.checkPhoneExists.mockResolvedValue(false);
    service.createClient.mockImplementation(async (payload) => ({ id: 'new', ...payload }));
    service.updateClient.mockImplementation(async (id, payload) => ({ ...existing, ...payload, id }));
    service.uploadClientAvatar.mockResolvedValue('https://url.com/nova.jpg');
  });

  it('[TDD-06] não deve submeter se campos obrigatórios forem inválidos', async () => {
    const { vm, submit } = await setup();
    await submit();

    expect(service.createClient).not.toHaveBeenCalled();
    expect(vm.current.methods.formState.errors.name?.message).toBe('Nome é obrigatório');
    expect(vm.current.methods.formState.errors.phone?.message).toBe('Telefone é obrigatório');
  });

  it('[TDD-27] recusa nome só com espaços, telefone incompleto, data impossível e e-mail inválido', () => {
    const valid = { name: 'Ana', phone: '(11) 98888-7777', birth_date: '', email: '', notes: '' };
    const accepts = (change: Partial<typeof valid>) => ClientSchema.safeParse({ ...valid, ...change }).success;

    expect(accepts({})).toBe(true);
    expect(accepts({ birth_date: '10/05/1990', email: 'ana@example.com' })).toBe(true);
    expect(accepts({ name: '   ' })).toBe(false);
    expect(accepts({ phone: '(11) 9888' })).toBe(false);
    expect(accepts({ birth_date: '31/02/2000' })).toBe(false);
    expect(accepts({ email: 'ana@' })).toBe(false);
  });

  it('[TDD-28] só libera o botão salvar com o formulário válido', async () => {
    const { vm, type } = await setup();
    expect(vm.current.canSubmit).toBe(false);

    await type('name', 'Ana');
    expect(vm.current.canSubmit).toBe(false);

    await type('phone', '(11) 98888-7777');
    await waitFor(() => expect(vm.current.canSubmit).toBe(true));

    await type('birth_date', '99/99/9999');
    await waitFor(() => expect(vm.current.canSubmit).toBe(false));
    expect(vm.current.methods.formState.errors.birth_date?.message).toBe('Data de nascimento inválida');
  });

  it('[TDD-33] bloqueia telefone duplicado mesmo com outra formatação', async () => {
    service.checkPhoneExists.mockResolvedValue(true);
    const { vm, submit } = await setupFilled();
    await submit();

    expect(service.checkPhoneExists).toHaveBeenCalledWith('11988887777', undefined);
    expect(service.createClient).not.toHaveBeenCalled();
    expect(vm.current.methods.formState.errors.phone?.message).toBe(DUPLICATED);
    expect(useToastStore.getState()).toMatchObject({ visible: true, description: DUPLICATED });
    expect(isModalOpen()).toBe(true);
  });

  it('[TDD-32] trata a recusa do índice único como telefone duplicado', async () => {
    service.createClient.mockRejectedValue({ code: '23505' });
    const { submit } = await setupFilled();
    await submit();

    expect(useToastStore.getState().description).toBe(DUPLICATED);
    expect(useClientStore.getState().clients).toEqual([]);
  });

  it('[TDD-08] deve criar cliente com sucesso e fechar a modal', async () => {
    useClientStore.setState({ clients: [existing] });
    const onClientCreated = jest.fn();
    const { type, submit } = await setup({ onClientCreated });
    await type('name', '  Ana  ');
    await type('phone', '(11) 98888-7777');
    await submit();

    expect(service.createClient).toHaveBeenCalledWith({
      name: 'Ana',
      phone: '11988887777',
      email: null,
      birth_date: null,
      notes: null,
      avatar_url: null,
    });
    expect(useClientStore.getState().clients.map((c) => c.id)).toEqual(['new', 'client-1']);
    expect(onClientCreated).toHaveBeenCalledWith(expect.objectContaining({ id: 'new', name: 'Ana' }));
    expect(isModalOpen()).toBe(false);
  });

  it('[TDD-29] envia a foto e grava a URL devolvida pelo Storage', async () => {
    const { pickImage, submit } = await setupFilled();
    await pickImage('file:///foto.jpg', 'YWJj');
    await submit();

    expect(service.uploadClientAvatar).toHaveBeenCalledWith('YWJj');
    expect(service.createClient).toHaveBeenCalledWith(
      expect.objectContaining({ avatar_url: 'https://url.com/nova.jpg' })
    );
  });

  it('[TDD-30] não grava o cliente quando o envio da foto falha', async () => {
    service.uploadClientAvatar.mockRejectedValue(new Error('sem rede'));
    const { pickImage, submit } = await setupFilled();
    await pickImage('file:///foto.jpg', 'YWJj');
    await submit();

    expect(useToastStore.getState()).toMatchObject({ visible: true, title: 'Erro ao enviar foto' });
    expect(service.createClient).not.toHaveBeenCalled();
    expect(isModalOpen()).toBe(true);
  });

  it('[TDD-09] deve atualizar cliente no modo de edição', async () => {
    useClientStore.setState({ clients: [existing] });
    const { vm, type, submit } = await setup({ client: existing });
    expect(vm.current.isEditing).toBe(true);
    expect(vm.current.methods.getValues('phone')).toBe('(11) 96666-6666');

    await type('name', 'Carlos Editado');
    await submit();

    expect(service.checkPhoneExists).toHaveBeenCalledWith('11966666666', 'client-1');
    expect(service.updateClient).toHaveBeenCalledWith(
      'client-1',
      expect.objectContaining({ name: 'Carlos Editado', phone: '11966666666', avatar_url: existing.avatar_url })
    );
    expect(service.uploadClientAvatar).not.toHaveBeenCalled();
    expect(useClientStore.getState().clients[0].name).toBe('Carlos Editado');
    expect(isModalOpen()).toBe(false);
  });

  it('[TDD-31] grava a remoção da foto e de campos opcionais', async () => {
    useClientStore.setState({ clients: [existing] });
    const { vm, type, submit } = await setup({ client: existing });
    await act(async () => vm.current.handleRemoveImage());
    await type('email', '');
    await submit();

    expect(service.updateClient).toHaveBeenCalledWith(
      'client-1',
      expect.objectContaining({ avatar_url: null, email: null })
    );
    expect(useClientStore.getState().clients[0].avatar_url).toBeNull();
  });

  it('[TDD-45] não grava o cliente se a conta mudar durante o envio da foto', async () => {
    let finish: (url: string) => void = () => {};
    service.uploadClientAvatar.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const { vm, pickImage } = await setupFilled();
    await pickImage('file:///foto.jpg', 'YWJj');

    await act(async () => {
      const saving = vm.current.onSubmit();
      await waitFor(() => expect(service.uploadClientAvatar).toHaveBeenCalled());
      bumpAccountVersion();
      finish('https://url.com/nova.jpg');
      await saving;
    });

    expect(service.createClient).not.toHaveBeenCalled();
    expect(useClientStore.getState().clients).toEqual([]);
    expect(useToastStore.getState().visible).toBe(false);
  });

  it('[TDD-45] não mostra na conta nova o cliente que acabou de ser gravado na anterior', async () => {
    service.createClient.mockImplementation(async (payload) => {
      bumpAccountVersion();
      return { id: 'new', ...payload };
    });
    const { submit } = await setupFilled();
    await submit();
    expect(useClientStore.getState().clients).toEqual([]);
  });

  it('[TDD-48] não fecha outra modal quando o salvamento termina atrasado', async () => {
    let finish: () => void = () => {};
    service.createClient.mockImplementation(
      (payload) => new Promise((resolve) => (finish = () => resolve({ id: 'new', ...payload })))
    );
    const { vm, unmount } = await setupFilled();
    let saving: Promise<void> = Promise.resolve();
    await act(async () => {
      saving = vm.current.onSubmit();
      await waitFor(() => expect(service.createClient).toHaveBeenCalled());
    });
    await unmount();
    useModalStore.getState().openModal('SERVICE');
    finish();
    await saving;

    expect(useModalStore.getState().activeModal).toBe('SERVICE');
    expect(useClientStore.getState().clients).toHaveLength(1);
  });

  it('[TDD-61] não altera a lista da conta nova quando uma edição termina atrasada', async () => {
    useClientStore.setState({ clients: [existing] });
    service.updateClient.mockImplementation(async () => {
      bumpAccountVersion();
      return { ...existing, name: 'Outro nome' };
    });
    const { submit } = await setup({ client: existing });
    await submit();
    expect(useClientStore.getState().clients).toEqual([existing]);
    expect(useToastStore.getState().visible).toBe(false);
  });

  it('[TDD-63] não troca nem remove a foto que está sendo gravada', async () => {
    let finish: (url: string) => void = () => {};
    service.uploadClientAvatar.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const { vm, pickImage } = await setupFilled();
    await pickImage('file:///primeira.jpg', 'YWJj');
    let saving: Promise<void> = Promise.resolve();
    await act(async () => {
      saving = vm.current.onSubmit();
    });
    await waitFor(() => expect(service.uploadClientAvatar).toHaveBeenCalled());

    await act(async () => vm.current.handleChangeImage('file:///segunda.jpg', 'ZGVm'));
    expect(vm.current.imageUri).toBe('file:///primeira.jpg');
    await act(async () => vm.current.handleRemoveImage());
    expect(vm.current.imageUri).toBe('file:///primeira.jpg');

    await act(async () => {
      finish('https://url.com/primeira.jpg');
      await saving;
    });
    expect(vm.current.imageUri).toBe('https://url.com/primeira.jpg');
    expect(service.createClient).toHaveBeenCalledWith(
      expect.objectContaining({ avatar_url: 'https://url.com/primeira.jpg' })
    );
  });

  it('[TDD-65] não grava depois que o usuário mandou fechar', async () => {
    const { vm, submit } = await setupFilled();
    vm.current.handleClose();
    await submit();
    expect(service.checkPhoneExists).not.toHaveBeenCalled();
    expect(service.createClient).not.toHaveBeenCalled();
  });

  it('[TDD-62] o fim da animação do formulário não fecha outra modal que já abriu', async () => {
    const { result, unmount } = await renderHook(() => useModalNewClientViewModel());
    const { handleClosed } = result.current;
    await unmount();
    useModalStore.getState().openModal('CLIENT_PROFILE', { client: existing });
    handleClosed();
    expect(useModalStore.getState().activeModal).toBe('CLIENT_PROFILE');
  });
});
