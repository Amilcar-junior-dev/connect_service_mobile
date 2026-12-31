import { useEffect } from 'react';

import { AppState } from 'react-native';

import { checkAccount, openAccount } from '~/store/accountEntry';
import { useModalStore } from '~/store/useModalStore';

const RETRY_MS = 30000;

/** Com o app aberto, confere se a conta ainda pode usar as telas. Sem internet, tenta de novo. */
export function useAccountCheck() {
  useEffect(() => {
    let isMounted = true;
    let isChecking = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const check = async () => {
      if (isChecking) return;
      isChecking = true;
      clearTimeout(timer);
      try {
        const status = await checkAccount();
        if (!isMounted || !status || status.destination === 'home') return;
        useModalStore.getState().closeModal();
        openAccount(status);
      } catch {
        if (isMounted) timer = setTimeout(check, RETRY_MS);
      } finally {
        isChecking = false;
      }
    };

    check();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => {
      isMounted = false;
      clearTimeout(timer);
      subscription.remove();
    };
  }, []);
}
