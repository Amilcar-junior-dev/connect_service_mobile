import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

import { Service } from '~/models/service.model';

import { mmkvStorage } from './mmkvStorage';

interface ServiceState {
  services: Service[];
  setServices: (services: Service[]) => void;
  addService: (service: Service | Omit<Service, 'id'>) => void;
  updateService: (service: Service) => void;
  removeService: (serviceId: string) => void;
  updateCategoryLabel: (categoryId: string, newName: string) => void;
  reassignCategoryToOthers: (categoryId: string) => void;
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
      updateService: (service) =>
        set((state) => ({
          services: state.services.map((s) => (s.id === service.id ? service : s)),
        })),
      removeService: (serviceId) =>
        set((state) => ({
          services: state.services.filter((s) => s.id !== serviceId),
        })),
      updateCategoryLabel: (categoryId, newName) =>
        set((state) => ({
          services: state.services.map((s) => {
            if (typeof s.category === 'object' && s.category !== null && s.category.id === categoryId) {
              return { ...s, category: { ...s.category, label: newName } };
            }
            return s;
          }),
        })),
      reassignCategoryToOthers: (categoryId) =>
        set((state) => ({
          services: state.services.map((s) => {
            if (typeof s.category === 'object' && s.category !== null && s.category.id === categoryId) {
              return { ...s, category: { id: 'outros', label: 'Outros' } };
            }
            return s;
          }),
        })),
      clearServices: () => set({ services: [] }),
    }),
    {
      name: 'service-storage',
      storage: createJSONStorage(() => mmkvStorage),
    }
  )
);
