import { useAuthStore } from '~/store/useAuthStore';

/** Quais grupos de telas a conta pode abrir agora. */
export function useAccountAccess() {
  const isLogged = useAuthStore((state) => !!state.token);
  const hasPurgeDate = useAuthStore((state) => !!state.purgeAt);
  return { canUseApp: isLogged && !hasPurgeDate, isClosing: isLogged && hasPurgeDate };
}
