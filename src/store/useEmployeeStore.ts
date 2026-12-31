import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { Employee } from '~/models/employee.model';
import { employeeService } from '~/services/employeeService';

import { getAccountVersion } from './accountVersion';
import { mmkvStorage } from './mmkvStorage';

interface EmployeeState {
  employees: Employee[];
  /** A equipe veio do banco nesta abertura. Sem isso, não dá para gravar. */
  isFresh: boolean;
  isLoading: boolean;
  hasLoadError: boolean;
  fetchEmployees: () => Promise<void>;
  addEmployee: (employee: Employee) => void;
  /** Aplica só as colunas gravadas. */
  patchEmployee: (id: string, changes: Partial<Employee>) => void;
  clearEmployees: () => void;
}

// Muda a cada gravação e a cada busca: só vale a resposta mais recente
let revision = 0;

export const useEmployeeStore = create<EmployeeState>()(
  persist(
    (set) => ({
      employees: [],
      isFresh: false,
      isLoading: false,
      hasLoadError: false,
      fetchEmployees: async () => {
        const account = getAccountVersion();
        const startedAt = ++revision;
        set({ isLoading: true, hasLoadError: false });
        try {
          const employees = await employeeService.fetchEmployees();
          if (account !== getAccountVersion() || startedAt !== revision) return;
          set({ employees, isFresh: true, isLoading: false });
        } catch {
          if (account !== getAccountVersion() || startedAt !== revision) return;
          set({ isLoading: false, isFresh: false, hasLoadError: true });
        }
      },
      addEmployee: (employee) => {
        revision += 1;
        set((state) => ({ employees: [...state.employees, employee], isLoading: false }));
      },
      patchEmployee: (id, changes) => {
        revision += 1;
        set((state) => ({
          employees: state.employees.map((employee) => (employee.id === id ? { ...employee, ...changes } : employee)),
          isLoading: false,
        }));
      },
      clearEmployees: () => set({ employees: [], isFresh: false, isLoading: false, hasLoadError: false }),
    }),
    {
      name: 'employee-storage',
      storage: createJSONStorage(() => mmkvStorage),
      // A versão 0 guardava cadastros que só existiam no aparelho, em outro formato
      version: 1,
      migrate: () => ({ employees: [] }),
      partialize: ({ employees }) => ({ employees }),
    }
  )
);
