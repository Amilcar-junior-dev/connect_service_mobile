import { useRef, useState } from 'react';

import { router } from 'expo-router';

import { AppointmentStatus, PaymentMethod } from '~/models/appointment.model';
import { APPOINTMENT_ERROR, appointmentService, hasErrorCode } from '~/services/appointmentService';
import { getAccountVersion } from '~/store/accountVersion';
import { useAppointmentStore } from '~/store/useAppointmentStore';
import { toast } from '~/store/useToastStore';
import { isOpenStatus } from '~/utils/agenda';
import { askConfirmation, showNotice } from '~/utils/confirm';
import { formatCurrency, parseCurrency } from '~/utils/masks';

import { useBooking } from './useBooking';

const DONE_MESSAGES: Record<AppointmentStatus, string> = {
  pending: 'Agendamento atualizado!',
  confirmed: 'Agendamento de volta para confirmado!',
  completed: 'Atendimento concluído!',
  canceled: 'Agendamento cancelado!',
  no_show: 'Falta registrada!',
};

export function useBookingViewModel(id: string) {
  const { appointment, status, load } = useBooking(id);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | null>(null);
  const [total, setTotal] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const isBusy = useRef(false);

  const explainError = (error: unknown) => {
    if (hasErrorCode(error, APPOINTMENT_ERROR.busy)) {
      showNotice(
        'Horário ocupado',
        'Já há outro agendamento neste horário. Para desfazer, remarque ou cancele antes o que está nele.'
      );
    } else if (hasErrorCode(error, APPOINTMENT_ERROR.changed)) {
      toast.error('Este agendamento mudou em outro aparelho. Confira a situação atual.');
      load();
    } else if (hasErrorCode(error, APPOINTMENT_ERROR.employee)) {
      toast.error('O profissional está desativado. Reative em "Mais" → Equipe para desfazer.');
    } else if (hasErrorCode(error, APPOINTMENT_ERROR.client)) {
      toast.error('O cliente foi excluído. Crie um novo agendamento.');
    } else {
      toast.error('Não foi possível salvar. Tente novamente.');
    }
  };

  const changeStatus = async (to: AppointmentStatus) => {
    if (!appointment || status !== 'ready' || isBusy.current) return;
    const account = getAccountVersion();
    const isSameAccount = () => account === getAccountVersion();
    isBusy.current = true;
    setIsSaving(true);
    try {
      await appointmentService.changeStatus({
        id,
        updatedAt: appointment.updated_at,
        from: appointment.status,
        to,
        ...(to === 'completed' && {
          paymentMethod,
          // Sem ajuste, o valor que está no banco continua
          total: (total === null ? null : parseCurrency(total)) ?? undefined,
        }),
      });
      if (!isSameAccount()) return;
      setTotal(null);
      setPaymentMethod(null);
      useAppointmentStore.getState().refresh();
      toast.success(DONE_MESSAGES[to]);
    } catch (error) {
      if (isSameAccount()) explainError(error);
    } finally {
      isBusy.current = false;
      setIsSaving(false);
    }
  };

  const askAndChange = async (to: AppointmentStatus, title: string, message: string) => {
    const account = getAccountVersion();
    const isAccepted = await askConfirmation({ title, message, confirm: 'Confirmar', cancel: 'Voltar', isDestructive: true });
    if (isAccepted && account === getAccountVersion()) await changeStatus(to);
  };

  return {
    appointment,
    status,
    load,
    isOpen: Boolean(appointment && isOpenStatus(appointment.status)),
    canChange: status === 'ready' && !isSaving,
    isSaving,
    paymentMethod,
    // Tocar de novo desmarca: a forma de pagamento é opcional
    togglePayment: (method: PaymentMethod) => setPaymentMethod((current) => (current === method ? null : method)),
    totalText: total ?? formatCurrency(appointment?.total_price),
    setTotal,
    complete: () => changeStatus('completed'),
    undo: () => changeStatus('confirmed'),
    cancel: () => askAndChange('canceled', 'Cancelar agendamento?', 'O horário fica livre, e o registro continua no histórico.'),
    markNoShow: () => askAndChange('no_show', 'Cliente não compareceu?', 'O valor sai do previsto, e o registro continua no histórico.'),
    edit: () => router.navigate({ pathname: '/booking/edit/[id]', params: { id } }),
    goBack: () => router.back(),
  };
}
