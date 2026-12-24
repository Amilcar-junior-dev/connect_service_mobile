import { useCallback, useRef, useState } from 'react';

import { Employee } from '~/models/employee.model';
import { getAccountVersion } from '~/store/accountVersion';
import { useEmployeeStore } from '~/store/useEmployeeStore';
import { toast } from '~/store/useToastStore';

interface SaveOptions {
  /** Grava e devolve só as colunas gravadas, ou nulo se não havia nada para mudar. */
  request: () => Promise<Partial<Employee> | null>;
  success: string;
  onSaved?: () => void;
  /** Devolve true quando já mostrou o erro. */
  onError?: (error: unknown) => boolean;
}

/** Gravação de uma seção do profissional: uma por vez, só da conta que a iniciou, e sucesso só depois do banco. */
export function useEmployeeSave(employeeId: string) {
  const canSave = useEmployeeStore((state) => state.isFresh);
  const [isSaving, setIsSaving] = useState(false);
  const isBusy = useRef(false);

  const save = useCallback(
    async ({ request, success, onSaved, onError }: SaveOptions): Promise<void> => {
      if (isBusy.current) return;
      if (!useEmployeeStore.getState().isFresh) {
        toast.error('Sem os dados atuais da equipe. Toque em "Tentar novamente" antes de salvar.');
        return;
      }
      const account = getAccountVersion();
      isBusy.current = true;
      setIsSaving(true);
      try {
        const saved = await request();
        if (account !== getAccountVersion()) return;
        if (!saved) {
          toast.info('Nenhuma mudança para salvar.');
          return;
        }
        useEmployeeStore.getState().patchEmployee(employeeId, saved);
        onSaved?.();
        toast.success(success);
      } catch (error) {
        if (account !== getAccountVersion() || onError?.(error)) return;
        toast.error('Não foi possível salvar. Tente novamente.');
      } finally {
        isBusy.current = false;
        setIsSaving(false);
      }
    },
    [employeeId]
  );

  return { save, isSaving, canSave };
}
