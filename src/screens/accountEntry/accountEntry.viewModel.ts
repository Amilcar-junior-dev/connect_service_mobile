import { useCallback, useEffect, useState } from 'react';

import { router } from 'expo-router';

import { checkAccount, hasSavedCompany, openAccount } from '~/store/accountEntry';
import { useAuthStore } from '~/store/useAuthStore';

/** Com a empresa salva, não vale segurar quem está com internet ruim. */
const LIMIT_WITH_SAVED_MS = 3000;
const LIMIT_MS = 15000;

export function useAccountEntryViewModel() {
  const isLogged = useAuthStore((state) => !!state.token);
  const email = useAuthStore((state) => state.user?.email);
  const [hasError, setHasError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!isLogged) return;
    let isCurrent = true;
    const giveUp = () => {
      if (!isCurrent) return;
      isCurrent = false;
      // A área privada confere de novo quando a internet voltar
      if (hasSavedCompany()) router.replace('/(private)/(tabs)/home');
      else setHasError(true);
    };
    const timer = setTimeout(giveUp, hasSavedCompany() ? LIMIT_WITH_SAVED_MS : LIMIT_MS);

    setHasError(false);
    checkAccount()
      .then((status) => {
        if (!isCurrent || !status) return;
        isCurrent = false;
        openAccount(status);
      })
      .catch(giveUp)
      .finally(() => clearTimeout(timer));

    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [isLogged, email, attempt]);

  return {
    isLogged,
    hasError,
    onRetry: useCallback(() => setAttempt((current) => current + 1), []),
    onLeave: () => useAuthStore.getState().logout(),
  };
}
