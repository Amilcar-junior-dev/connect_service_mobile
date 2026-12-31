import { useRef, useState } from 'react';

import { router } from 'expo-router';

import { AppointmentStatus, PaymentMethod } from '~/models/appointment.model';
import { APPOINTMENT_ERROR, appointmentService, hasErrorCode } from '~/services/appointmentService';
import { getAccountVersion } from '~/store/accountVersion';
import { useAppointmentStore } from '~/store/useAppointmentStore';
import { toast } from '~/store/useToastStore';
import { describeMoment, isOpenStatus } from '~/utils/agenda';
import { askChoice, askConfirmation, showNotice } from '~/utils/confirm';
import { formatCurrency, parseCurrency } from '~/utils/masks';

import { useBooking } from './useBooking';

const DONE_MESSAGES: Record<AppointmentStatus, string> = {
  pending: 'Agendamento atualizado!',
  confirmed: 'Agendamento de volta para confirmado!',
  completed: 'Atendimento concluído!',
  canceled: 'Agendamento cancelado!',
  no_show: 'Falta registrada!',
};

const CANCEL_MESSAGE = 'O horário fica livre, e o registro continua no histórico.';

const UNDO_CLIENT_CANCEL =
  'Foi o cliente que cancelou. Combine com ele antes. O link dele volta a mostrar o agendamento como confirmado.';

export function useBookingViewModel(id: string) {
  const { appointment, status, load } = useBooking(id);
  // Indefinido enquanto o dono não mexe: vale a forma que o cliente previu. Nulo é desmarcada de propósito
  const [chosenPayment, setChosenPayment] = useState<PaymentMethod | null>();
  const [total, setTotal] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const isBusy = useRef(false);
  const paymentMethod = chosenPayment === undefined ? (appointment?.expected_payment_method ?? null) : chosenPayment;
  const isOpen = Boolean(appointment && isOpenStatus(appointment.status));
  const clientCanceledAt = appointment?.status === 'canceled' ? appointment.link_canceled_at : null;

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

  /** Uma gravação por vez, e só da conta que a iniciou. A resposta nula indica desistência. */
  const run = async (request: () => Promise<string | null>) => {
    if (status !== 'ready' || isBusy.current) return;
    const account = getAccountVersion();
    const isSameAccount = () => account === getAccountVersion();
    isBusy.current = true;
    setIsSaving(true);
    try {
      const success = await request();
      if (!success) return;
      if (!isSameAccount()) return;
      setTotal(null);
      setChosenPayment(undefined);
      useAppointmentStore.getState().refresh();
      toast.success(success);
    } catch (error) {
      if (isSameAccount()) explainError(error);
    } finally {
      isBusy.current = false;
      setIsSaving(false);
    }
  };

  const changeStatus = (to: AppointmentStatus) =>
    run(async () => {
      if (!appointment) return null;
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
      return DONE_MESSAGES[to];
    });

  const askAndChange = async ({ to, title, message }: { to: AppointmentStatus; title: string; message: string }) => {
    const account = getAccountVersion();
    const isAccepted = await askConfirmation({ title, message, confirm: 'Confirmar', cancel: 'Voltar', isDestructive: to !== 'confirmed' });
    if (isAccepted && account === getAccountVersion()) await changeStatus(to);
  };

  const cancelSeries = () =>
    run(async () => {
      const account = getAccountVersion();
      const following = appointment ? await appointmentService.fetchFollowing(appointment) : [];
      if (!appointment || account !== getAccountVersion()) return null;
      const scope = await askChoice({
        title: 'Cancelar agendamento?',
        message:
          following.length > 0
            ? `Esta repetição tem mais ${following.length} à frente. Os horários ficam livres, e os registros continuam no histórico.`
            : CANCEL_MESSAGE,
        options: [
          { value: 'one', label: following.length > 0 ? 'Só este' : 'Confirmar', isDestructive: true },
          ...(following.length > 0
            ? [{ value: 'all' as const, label: 'Este e os próximos', isDestructive: true }]
            : []),
        ],
        cancel: 'Voltar',
      });
      if (!scope || account !== getAccountVersion()) return null;
      const chosen = scope === 'all' ? [appointment, ...following] : [appointment];
      await appointmentService.cancelMany(chosen);
      return chosen.length > 1 ? `${chosen.length} agendamentos cancelados!` : DONE_MESSAGES.canceled;
    });

  const cancel = () =>
    appointment?.series_id ? cancelSeries() : askAndChange({ to: 'canceled', title: 'Cancelar agendamento?', message: CANCEL_MESSAGE });

  return {
    appointment,
    status,
    load,
    isOpen,
    isFromLink: appointment?.source === 'link',
    clientCanceledAt: clientCanceledAt ? describeMoment(clientCanceledAt) : null,
    expectedPayment: isOpen ? appointment?.expected_payment_method : null,
    canChange: status === 'ready' && !isSaving,
    isSaving,
    paymentMethod,
    // Tocar de novo desmarca: a forma de pagamento é opcional
    togglePayment: (method: PaymentMethod) => setChosenPayment(paymentMethod === method ? null : method),
    totalText: total ?? formatCurrency(appointment?.total_price),
    setTotal,
    complete: () => changeStatus('completed'),
    undo: () =>
      clientCanceledAt
        ? askAndChange({ to: 'confirmed', title: 'Voltar para confirmado?', message: UNDO_CLIENT_CANCEL })
        : changeStatus('confirmed'),
    cancel,
    markNoShow: () =>
      askAndChange({
        to: 'no_show',
        title: 'Cliente não compareceu?',
        message: 'O valor sai do previsto, e o registro continua no histórico.',
      }),
    edit: () => router.navigate({ pathname: '/booking/edit/[id]', params: { id } }),
    goBack: () => router.back(),
  };
}
