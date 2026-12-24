import { useCallback, useEffect, useMemo, useState } from 'react';

import { Client } from '~/models/client.model';
import { useClientStore } from '~/store/useClientStore';
import { useModalStore } from '~/store/useModalStore';
import { toast } from '~/store/useToastStore';
import { openPhoneCall, openWhatsApp } from '~/utils/contact';
import { normalizePhone } from '~/utils/phone';

export const SEARCH_DELAY_MS = 300;

const LOOKS_LIKE_PHONE = /^[\d\s()+-]*\d[\d\s()+-]*$/;

function matches(client: Client, term: string): boolean {
  if (LOOKS_LIKE_PHONE.test(term)) return client.phone.includes(normalizePhone(term));
  return client.name.toLowerCase().includes(term.toLowerCase());
}

export const useClientsScreenViewModel = () => {
  const clients = useClientStore((state) => state.clients);
  const isLoading = useClientStore((state) => state.isLoading);
  const hasLoadError = useClientStore((state) => state.hasLoadError);
  const fetchClients = useClientStore((state) => state.fetchClients);
  const openModal = useModalStore((state) => state.openModal);

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');

  const load = useCallback(async () => {
    const loaded = await fetchClients();
    // Sem nada na lista, a própria tela mostra o erro
    if (!loaded && useClientStore.getState().clients.length > 0) {
      toast.error('Não foi possível atualizar os clientes');
    }
  }, [fetchClients]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const timer = setTimeout(() => setTerm(search.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [search]);

  const onRefresh = async () => {
    setIsRefreshing(true);
    await load();
    setIsRefreshing(false);
  };

  const filteredClients = useMemo(
    () => (term ? clients.filter((client) => matches(client, term)) : clients),
    [clients, term]
  );

  return {
    clients: filteredClients,
    total: clients.length,
    isLoading,
    showLoadError: hasLoadError && clients.length === 0,
    isRefreshing,
    onRefresh,
    onRetry: load,
    search,
    setSearch,
    onAddClient: () => openModal('CLIENT'),
    onClientPress: (client: Client) => openModal('CLIENT_PROFILE', { client }),
    onWhatsApp: (client: Client) => openWhatsApp(client.phone),
    onCall: (client: Client) => openPhoneCall(client.phone),
  };
};
