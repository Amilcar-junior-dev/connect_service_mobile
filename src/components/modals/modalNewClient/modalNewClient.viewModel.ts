import { useEffect, useRef, useState } from 'react';
import { Modalize } from 'react-native-modalize';

import { useAppForm } from '~/hooks/useAppForm';
import { useIsMounted } from '~/hooks/useIsMounted';
import { Client } from '~/models/client.model';
import { clientService } from '~/services/clientService';
import { getAccountVersion } from '~/store/accountVersion';
import { useClientStore } from '~/store/useClientStore';
import { useModalStore } from '~/store/useModalStore';
import { toast } from '~/store/useToastStore';
import { formatPhone, normalizePhone } from '~/utils/phone';

import { ClientFormType, ClientSchema } from './modalNewClient.schema';

export interface ModalNewClientData {
  /** Quando informado, a modal edita este cliente. */
  client?: Client;
  onClientCreated?: (client: Client) => void;
}

interface Avatar {
  uri: string;
  base64?: string;
  /** Escolhida agora e ainda não enviada ao Storage. */
  isLocal: boolean;
}

const DUPLICATED_PHONE = 'Já existe um cliente ativo com este telefone';
const UNIQUE_VIOLATION = '23505';

const isDuplicatedPhoneError = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && 'code' in error && error.code === UNIQUE_VIOLATION;

export const useModalNewClientViewModel = (data?: ModalNewClientData | null) => {
  const modalRef = useRef<Modalize>(null);
  const isMounted = useIsMounted();
  // Em ref porque o Modalize guarda a função do botão voltar só na abertura
  const isBusy = useRef(false);
  const isClosing = useRef(false);
  const editingClient = data?.client;
  const isEditing = Boolean(editingClient);

  const [avatar, setAvatar] = useState<Avatar | null>(
    editingClient?.avatar_url ? { uri: editingClient.avatar_url, isLocal: false } : null
  );

  const addClient = useClientStore((state) => state.addClient);
  const updateClient = useClientStore((state) => state.updateClient);
  const closeModal = useModalStore((state) => state.closeModal);

  const methods = useAppForm({
    schema: ClientSchema,
    mode: 'onTouched',
    defaultValues: {
      name: editingClient?.name ?? '',
      phone: formatPhone(editingClient?.phone),
      birth_date: editingClient?.birth_date ?? '',
      email: editingClient?.email ?? '',
      notes: editingClient?.notes ?? '',
    },
  });
  const { isValid, isSubmitting } = methods.formState;
  const { trigger } = methods;

  useEffect(() => {
    modalRef.current?.open();
    // Mostra de imediato o que impede salvar um cadastro antigo
    if (isEditing) trigger();
  }, [isEditing, trigger]);

  // A galeria pode responder depois do toque em Salvar
  const handleChangeImage = (uri: string, base64?: string) => {
    if (!isBusy.current) setAvatar({ uri, base64, isLocal: true });
  };
  const handleRemoveImage = () => {
    if (!isBusy.current) setAvatar(null);
  };

  /** Devolve a URL da foto, null se não houver, ou undefined se o envio falhar. */
  const resolveAvatarUrl = async (): Promise<string | null | undefined> => {
    if (!avatar) return null;
    if (!avatar.isLocal) return avatar.uri;
    if (!avatar.base64) return undefined;
    try {
      const url = await clientService.uploadClientAvatar(avatar.base64);
      // Se a gravação falhar depois daqui, a nova tentativa não reenvia a foto
      setAvatar({ uri: url, isLocal: false });
      return url;
    } catch {
      return undefined;
    }
  };

  const warnDuplicatedPhone = () => {
    methods.setError('phone', { message: DUPLICATED_PHONE });
    toast.error(DUPLICATED_PHONE);
  };

  const onSubmit = methods.handleSubmit(async (form: ClientFormType) => {
    if (isClosing.current) return;
    const account = getAccountVersion();
    const accountChanged = () => account !== getAccountVersion();
    isBusy.current = true;
    try {
      const phone = normalizePhone(form.phone);
      const phoneExists = await clientService.checkPhoneExists(phone, editingClient?.id);
      if (accountChanged()) return;
      if (phoneExists) {
        warnDuplicatedPhone();
        return;
      }

      const avatarUrl = await resolveAvatarUrl();
      if (accountChanged()) return;
      if (avatarUrl === undefined) {
        toast.error('Tente novamente ou remova a foto para salvar.', { title: 'Erro ao enviar foto' });
        return;
      }

      const payload = {
        name: form.name,
        phone,
        email: form.email || null,
        birth_date: form.birth_date || null,
        notes: form.notes || null,
        avatar_url: avatarUrl,
      };

      if (editingClient) {
        const updated = await clientService.updateClient(editingClient.id, payload);
        if (accountChanged()) return;
        updateClient(updated);
        toast.success('Cliente atualizado com sucesso!');
      } else {
        const created = await clientService.createClient(payload);
        if (accountChanged()) return;
        addClient(created);
        data?.onClientCreated?.(created);
        toast.success('Cliente cadastrado com sucesso!');
      }
      if (isMounted()) closeModal();
    } catch (error) {
      if (accountChanged()) return;
      if (isDuplicatedPhoneError(error)) warnDuplicatedPhone();
      else toast.error('Ocorreu um erro ao salvar o cliente');
    } finally {
      isBusy.current = false;
    }
  });

  return {
    modalRef,
    methods,
    onSubmit,
    imageUri: avatar?.uri ?? '',
    handleChangeImage,
    handleRemoveImage,
    isEditing,
    isSubmitting,
    canSubmit: isValid && !isSubmitting,
    handleClose: () => {
      if (isBusy.current) return;
      isClosing.current = true;
      modalRef.current?.close();
    },
    // Se outra modal já tomou o lugar desta, o fim da animação não pode fechá-la
    handleClosed: () => {
      if (isMounted()) closeModal();
    },
  };
};
