import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { Company } from '~/models/company.model';
import { companyService } from '~/services/companyService';

import { getAccountVersion } from './accountVersion';
import { mmkvStorage } from './mmkvStorage';

interface CompanyState {
  company: Company | null;
  /** A empresa veio do banco nesta abertura. Sem isso, salvar poderia desfazer uma mudança mais nova. */
  isFresh: boolean;
  isLoading: boolean;
  hasLoadError: boolean;
  fetchCompany: () => Promise<void>;
  setCompany: (company: Company) => void;
  clearCompany: () => void;
}

// Muda a cada gravação e a cada busca: só vale a resposta mais recente
let revision = 0;

export const useCompanyStore = create<CompanyState>()(
  persist(
    (set) => ({
      company: null,
      isFresh: false,
      isLoading: false,
      hasLoadError: false,
      fetchCompany: async () => {
        const account = getAccountVersion();
        const startedAt = ++revision;
        set({ isLoading: true, hasLoadError: false });
        try {
          const company = await companyService.getCompanyByOwner();
          if (account !== getAccountVersion() || startedAt !== revision) return;
          if (!company) throw new Error('Empresa não encontrada');
          set({ company, isFresh: true, isLoading: false });
        } catch {
          if (account !== getAccountVersion() || startedAt !== revision) return;
          set({ isLoading: false, isFresh: false, hasLoadError: true });
        }
      },
      setCompany: (company) => {
        revision += 1;
        set({ company, isFresh: true, isLoading: false, hasLoadError: false });
      },
      clearCompany: () => {
        revision += 1;
        set({ company: null, isFresh: false, isLoading: false, hasLoadError: false });
      },
    }),
    {
      name: 'company-storage',
      storage: createJSONStorage(() => mmkvStorage),
      partialize: ({ company }) => ({ company }),
    }
  )
);
