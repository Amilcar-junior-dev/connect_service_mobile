import { useCallback, useState } from 'react';

import { useFocusEffect } from 'expo-router';

/**
 * Rodinha de "puxar para atualizar". Só aparece quando o dono puxa: ligada por uma busca automática,
 * durante a troca de telas, ela fica presa no iPhone.
 */
export function usePullToRefresh(load: () => Promise<unknown>) {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await load();
    } finally {
      setIsRefreshing(false);
    }
  }, [load]);
  // Quem puxa e sai antes de a busca terminar não pode encontrá-la presa na volta
  useFocusEffect(useCallback(() => () => setIsRefreshing(false), []));
  return { isRefreshing, onRefresh };
}
