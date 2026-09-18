import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

import { Service } from '~/models/service.model';

import { mmkvStorage } from './mmkvStorage';

interface ServiceState {
  services: Service[];
  setServices: (services: Service[]) => void;
  addService: (service: Service | Omit<Service, 'id'>) => void;
  clearServices: () => void;
}

export const useServiceStore = create<ServiceState>()(
  persist(
    (set) => ({
      services: [],
      setServices: (services) => set({ services }),
      addService: (service) =>
        set((state) => ({
          services: [
            ...state.services,
            {
              ...service,
              id: 'id' in service && service.id ? service.id : String(Date.now()),
            },
          ],
        })),
      clearServices: () => set({ services: [] }),
    }),
    {
      name: 'service-storage',
      storage: createJSONStorage(() => mmkvStorage),
    }
  )
);
