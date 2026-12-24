import { useEffect, useRef } from 'react';
import { Keyboard } from 'react-native';

import { router } from 'expo-router';
import { Modalize } from 'react-native-modalize';

import { useAppForm } from '~/hooks/useAppForm';
import { useImageField } from '~/hooks/useImageField';
import { useIsMounted } from '~/hooks/useIsMounted';
import { employeeService } from '~/services/employeeService';
import { getAccountVersion } from '~/store/accountVersion';
import { useEmployeeStore } from '~/store/useEmployeeStore';
import { useModalStore } from '~/store/useModalStore';
import { toast } from '~/store/useToastStore';
import { normalizePhone } from '~/utils/phone';

import { EmployeeSchema } from './modalNewEmployee.schema';

export function useModalNewEmployeeViewModel() {
  const modalRef = useRef<Modalize>(null);
  const isMounted = useIsMounted();
  // Em ref porque o Modalize guarda a função do botão voltar só na abertura
  const isBusy = useRef(false);
  const isClosing = useRef(false);
  const closeModal = useModalStore((state) => state.closeModal);
  const methods = useAppForm({ schema: EmployeeSchema, mode: 'onTouched', defaultValues: { name: '', phone: '' } });
  const photo = useImageField({ kind: 'employee', savedUrl: null });

  useEffect(() => {
    modalRef.current?.open();
  }, []);

  /** Devolve a URL da foto, nulo sem foto, ou indefinido se o envio falhar. */
  const sendPhoto = async (): Promise<string | null | undefined> => {
    try {
      return (await photo.resolve()) ?? null;
    } catch {
      return undefined;
    }
  };

  const onSubmit = methods.handleSubmit(async (form) => {
    if (isBusy.current || isClosing.current) return;
    const account = getAccountVersion();
    const accountChanged = () => account !== getAccountVersion();
    isBusy.current = true;
    Keyboard.dismiss();
    try {
      const avatarUrl = await sendPhoto();
      if (accountChanged()) return;
      if (avatarUrl === undefined) {
        toast.error('Tente novamente ou remova a foto para salvar.', { title: 'Erro ao enviar a foto' });
        return;
      }
      const created = await employeeService.createEmployee({
        name: form.name,
        phone: normalizePhone(form.phone) || null,
        avatar_url: avatarUrl,
      });
      if (accountChanged()) return;
      useEmployeeStore.getState().addEmployee(created);
      toast.success('Profissional adicionado!');
      if (isMounted()) closeModal();
      router.push(`/employee/${created.id}`);
    } catch {
      if (!accountChanged()) toast.error('Não foi possível salvar. Tente novamente.');
    } finally {
      isBusy.current = false;
    }
  });

  return {
    modalRef,
    methods,
    photoUri: photo.uri,
    // A galeria pode responder depois do toque em Salvar
    changePhoto: (uri: string, base64?: string) => {
      if (!isBusy.current) photo.change(uri, base64);
    },
    removePhoto: photo.remove,
    onSubmit,
    isSaving: methods.formState.isSubmitting,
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
}
