import { useRef, useState } from 'react';

import dayjs from 'dayjs';

import { router } from 'expo-router';

import { AccountPurgingError, accountDeletionService } from '~/services/accountDeletionService';
import { getAccountVersion } from '~/store/accountVersion';
import { useAuthStore } from '~/store/useAuthStore';
import { toast } from '~/store/useToastStore';

export function useAccountDeletionViewModel() {
  const purgeAt = useAuthStore((state) => state.purgeAt);
  const [isSending, setIsSending] = useState(false);
  const isBusy = useRef(false);

  const onRecover = async () => {
    if (isBusy.current) return;
    isBusy.current = true;
    setIsSending(true);
    const account = getAccountVersion();
    try {
      await accountDeletionService.cancelDeletion();
      if (account !== getAccountVersion()) return;
      toast.success('Seus dados e sua página voltaram como estavam.', { title: 'Conta recuperada' });
      // A entrada confere a conta de novo e escolhe o destino
      useAuthStore.getState().setPurgeAt(null);
      router.replace('/');
    } catch (error) {
      if (account !== getAccountVersion()) return;
      toast.error(
        error instanceof AccountPurgingError
          ? 'Sua conta já está sendo apagada e não pode mais ser recuperada.'
          : 'Não foi possível cancelar a exclusão. Tente novamente.'
      );
    } finally {
      isBusy.current = false;
      setIsSending(false);
    }
  };

  return {
    purgeDate: purgeAt ? dayjs(purgeAt).format('DD/MM/YYYY') : '',
    isSending,
    onRecover,
    onLeave: () => useAuthStore.getState().logout(),
  };
}
