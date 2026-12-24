import { useCallback, useRef, useState } from 'react';

import { Company } from '~/models/company.model';
import { getAccountVersion } from '~/store/accountVersion';
import { useCompanyStore } from '~/store/useCompanyStore';
import { toast } from '~/store/useToastStore';

interface SaveOptions<Changes extends Partial<Company>> {
  /** Só as colunas que mudaram. As outras podem estar mais novas no banco. */
  changes: () => Changes | Promise<Changes>;
  request: (changes: Changes) => Promise<Company>;
  success: string;
  onSaved?: (company: Company) => void;
  /** Devolve true quando já mostrou o erro. */
  onError?: (error: unknown) => boolean;
}

/** Aplica só o que a seção gravou: a resposta de outra seção pode chegar fora de ordem. */
function mergeSaved(saved: Company, changes: Partial<Company>): Company {
  const { company } = useCompanyStore.getState();
  if (!company) return saved;
  const columns = Object.keys(changes) as (keyof Company)[];
  return { ...company, ...Object.fromEntries(columns.map((column) => [column, saved[column]])) };
}

/** Gravação de uma seção: uma por vez, só da conta que a iniciou, e sucesso só depois da resposta do banco. */
export function useSectionSave() {
  const canSave = useCompanyStore((state) => state.isFresh);
  const [isSaving, setIsSaving] = useState(false);
  const isBusy = useRef(false);

  const save = useCallback(async <Changes extends Partial<Company>>({ changes, request, success, onSaved, onError }: SaveOptions<Changes>): Promise<void> => {
    if (isBusy.current) return;
    if (!useCompanyStore.getState().isFresh) {
      toast.error('Sem os dados atuais da empresa. Toque em "Tentar novamente" antes de salvar.');
      return;
    }
    const account = getAccountVersion();
    isBusy.current = true;
    setIsSaving(true);
    try {
      const values = await changes();
      if (account !== getAccountVersion()) return;
      if (Object.keys(values).length === 0) {
        toast.info('Nenhuma mudança para salvar.');
        return;
      }
      const saved = await request(values);
      if (account !== getAccountVersion()) return;
      const company = mergeSaved(saved, values);
      useCompanyStore.getState().setCompany(company);
      onSaved?.(company);
      toast.success(success);
    } catch (error) {
      if (account !== getAccountVersion() || onError?.(error)) return;
      toast.error('Não foi possível salvar. Tente novamente.');
    } finally {
      isBusy.current = false;
      setIsSaving(false);
    }
  }, []);

  return { save, isSaving, canSave };
}
