import { useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { Modalize } from 'react-native-modalize';

import { useFutureAppointments } from '~/components/futureAppointments/useFutureAppointments';
import { useIsMounted } from '~/hooks/useIsMounted';
import { Client } from '~/models/client.model';
import { APPOINTMENT_ERROR, hasErrorCode } from '~/services/appointmentService';
import { clientService } from '~/services/clientService';
import { getAccountVersion } from '~/store/accountVersion';
import { useClientStore } from '~/store/useClientStore';
import { useModalStore } from '~/store/useModalStore';
import { toast } from '~/store/useToastStore';
import { calculateAge } from '~/utils/birthDate';
import { openPhoneCall, openWhatsApp } from '~/utils/contact';
import { formatPhone } from '~/utils/phone';

export interface ModalClientProfileData {
  client?: Client;
}

function describeBirthDate(birthDate?: string | null): string | null {
  if (!birthDate) return null;
  const age = calculateAge(birthDate);
  if (age === null) return birthDate;
  return `${birthDate} (${age} ${age === 1 ? 'ano' : 'anos'})`;
}

export const useModalClientProfileViewModel = (data?: ModalClientProfileData | null) => {
  const modalRef = useRef<Modalize>(null);
  const isMounted = useIsMounted();
  // Em ref porque o Modalize guarda a função do botão voltar só na abertura
  const isBusy = useRef(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const closeModal = useModalStore((state) => state.closeModal);
  const openModal = useModalStore((state) => state.openModal);
  const removeClient = useClientStore((state) => state.removeClient);
  const client = data?.client;
  const futureAppointments = useFutureAppointments({ clientId: client?.id });

  useEffect(() => {
    modalRef.current?.open();
  }, []);

  const deleteClient = async (id: string) => {
    const account = getAccountVersion();
    isBusy.current = true;
    setIsDeleting(true);
    try {
      await clientService.deleteClient(id);
      if (account !== getAccountVersion()) return;
      removeClient(id);
      if (isMounted()) closeModal();
      toast.success('Cliente excluído com sucesso!');
    } catch (error) {
      if (account !== getAccountVersion()) return;
      isBusy.current = false;
      setIsDeleting(false);
      if (hasErrorCode(error, APPOINTMENT_ERROR.hasFuture)) {
        toast.error('Este cliente tem agendamentos futuros. Cancele cada um antes de excluir.');
        futureAppointments.show();
        return;
      }
      toast.error('Não foi possível excluir o cliente');
    }
  };

  const handleDelete = () => {
    if (!client) return;
    Alert.alert('Excluir Cliente', 'Tem certeza que deseja excluir este cliente?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Excluir', style: 'destructive', onPress: () => deleteClient(client.id) },
    ]);
  };

  return {
    modalRef,
    client,
    phoneLabel: formatPhone(client?.phone),
    birthDateLabel: describeBirthDate(client?.birth_date),
    isDeleting,
    futureAppointments,
    closeModal,
    handleClose: () => {
      if (!isBusy.current) modalRef.current?.close();
    },
    // Se outra modal já tomou o lugar desta, o fim da animação não pode fechá-la
    handleClosed: () => {
      if (isMounted()) closeModal();
    },
    // Troca direta: fechar antes faria o fim da animação fechar também a edição
    handleEdit: () => openModal('CLIENT', { client }),
    handleDelete,
    handleWhatsApp: () => client && openWhatsApp(client.phone),
    handlePhoneCall: () => client && openPhoneCall(client.phone),
  };
};
