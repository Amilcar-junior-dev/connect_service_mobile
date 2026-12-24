import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

import { Client } from '~/models/client.model';
import { clientService } from '~/services/clientService';

import { getAccountVersion } from './accountVersion';
import { mmkvStorage } from './mmkvStorage';

interface ClientState {
  clients: Client[];
  isLoading: boolean;
  hasLoadError: boolean;
  /** Devolve false se a busca falhar. A lista atual é mantida. */
  fetchClients: () => Promise<boolean>;
  addClient: (client: Client) => void;
  updateClient: (client: Client) => void;
  removeClient: (clientId: string) => void;
  clearClients: () => void;
}

// Muda quando a lista é alterada, para descartar buscas iniciadas antes da alteração
let revision = 0;

export const useClientStore = create<ClientState>()(
  persist(
    (set, get) => ({
      clients: [],
      isLoading: false,
      hasLoadError: false,
      fetchClients: async () => {
        const account = getAccountVersion();
        const startedAt = revision;
        set({ isLoading: true, hasLoadError: false });
        try {
          const clients = await clientService.fetchClients();
          if (account !== getAccountVersion()) return true;
          if (startedAt !== revision) return get().fetchClients();
          set({ clients, isLoading: false });
          return true;
        } catch {
          if (account !== getAccountVersion()) return true;
          set({ isLoading: false, hasLoadError: true });
          return false;
        }
      },
      addClient: (client) => {
        revision += 1;
        set((state) => ({ clients: [client, ...state.clients] }));
      },
      updateClient: (client) => {
        revision += 1;
        set((state) => ({ clients: state.clients.map((c) => (c.id === client.id ? client : c)) }));
      },
      removeClient: (clientId) => {
        revision += 1;
        set((state) => ({ clients: state.clients.filter((c) => c.id !== clientId) }));
      },
      clearClients: () => set({ clients: [], isLoading: false, hasLoadError: false }),
    }),
    {
      name: 'client-storage',
      storage: createJSONStorage(() => mmkvStorage),
      partialize: ({ clients }) => ({ clients }),
      // A versão 0 guardava clientes só do aparelho, em outro formato
      version: 1,
      migrate: () => ({ clients: [] }),
    }
  )
);
