import { useCallback, useEffect, useRef, useState } from 'react';

import dayjs from 'dayjs';

import { router } from 'expo-router';

import { accountDeletionService } from '~/services/accountDeletionService';
import { closeStackedScreens } from '~/store/accountEntry';
import { getAccountVersion } from '~/store/accountVersion';
import { useAuthStore } from '~/store/useAuthStore';
import { useCompanyStore } from '~/store/useCompanyStore';
import { toast } from '~/store/useToastStore';

const CONFIRMATION = 'EXCLUIR';
const DAYS_TO_GIVE_UP = 30;
const BR_DATE = 'DD/MM/YYYY';

export function useDeleteAccountViewModel() {
  const hasCompany = useCompanyStore((state) => state.company !== null);
  const [futureCount, setFutureCount] = useState<number | null>(null);
  const [hasLoadError, setHasLoadError] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const [isSending, setIsSending] = useState(false);
  const isBusy = useRef(false);
  /** O pedido pode ter sido gravado sem a resposta chegar. */
  const [isUncertain, setIsUncertain] = useState(false);

  const load = useCallback(async () => {
    const account = getAccountVersion();
    setHasLoadError(false);
    try {
      const count = await accountDeletionService.countFutureAppointments();
      if (account === getAccountVersion()) setFutureCount(count);
    } catch {
      if (account === getAccountVersion()) setHasLoadError(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const canDelete = futureCount !== null && confirmation.trim().toUpperCase() === CONFIRMATION;

  const onDelete = async () => {
    // O estado só muda na próxima renderização: a referência segura o segundo toque
    if (!canDelete || isBusy.current) return;
    isBusy.current = true;
    setIsSending(true);
    const account = getAccountVersion();
    try {
      const purgeAt = await accountDeletionService.requestDeletion();
      if (account !== getAccountVersion()) return;
      // Sem sessão, as telas da conta saem da pilha e a entrada leva ao login. Não espera os outros aparelhos: o banco já recusa mudanças deles
      useAuthStore.getState().logout({ everywhere: true });
      toast.success(`Para desistir, entre até ${dayjs(purgeAt).format(BR_DATE)}.`, { title: 'Exclusão pedida' });
    } catch {
      if (account !== getAccountVersion()) return;
      setIsUncertain(true);
      toast.error('Não foi possível confirmar a exclusão. Confira a internet e tente novamente.');
    } finally {
      isBusy.current = false;
      setIsSending(false);
    }
  };

  return {
    purgeDate: dayjs().add(DAYS_TO_GIVE_UP, 'day').format(BR_DATE),
    hasCompany,
    futureCount,
    hasLoadError,
    onRetry: load,
    confirmation,
    setConfirmation,
    canDelete,
    isSending,
    isUncertain,
    onDelete,
    onKeep: () => {
      if (!isUncertain) {
        router.back();
        return;
      }
      // A entrada confere a conta e escolhe o destino certo
      closeStackedScreens();
      router.replace('/');
    },
  };
}
