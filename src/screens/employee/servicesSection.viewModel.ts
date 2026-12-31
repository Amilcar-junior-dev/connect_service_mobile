import { useCallback, useEffect, useMemo, useState } from 'react';

import { Employee } from '~/models/employee.model';
import { employeeService } from '~/services/employeeService';
import { getAccountVersion } from '~/store/accountVersion';
import { loadServices } from '~/store/loadServices';
import { useEmployeeStore } from '~/store/useEmployeeStore';
import { useServiceStore } from '~/store/useServiceStore';
import { toast } from '~/store/useToastStore';

import { useEmployeeSave } from './useEmployeeSave';

class NoServicesError extends Error {}

interface Choice {
  all: boolean;
  ids: string[];
}

const isSame = (a: Choice, b: Choice): boolean =>
  a.all === b.all && (a.all || (a.ids.length === b.ids.length && a.ids.every((id) => b.ids.includes(id))));

interface MergeOptions {
  employeeId: string;
  allIds: string[];
  /** O que estava marcado na tela no primeiro toque. */
  before: Choice;
  after: Choice;
}

/** Aplica só o que foi marcado e desmarcado aqui sobre o que está no banco, que pode ter mudado em outro aparelho. */
async function mergeWithSavedServices({ employeeId, allIds, before, after }: MergeOptions): Promise<Choice> {
  if (after.all) return { all: true, ids: [] };
  const account = getAccountVersion();
  const current = (await employeeService.fetchEmployees()).find(({ id }) => id === employeeId);
  if (!current || account !== getAccountVersion()) throw new Error('Dados indisponíveis');

  const removed = before.ids.filter((id) => !after.ids.includes(id));
  // Aqui só houve inclusões, e outro aparelho passou a marcar todos: continua fazendo todos
  if (current.all_services && !before.all && removed.length === 0) return { all: true, ids: [] };
  const base = current.all_services ? allIds : current.service_ids;
  const ids = [...new Set([...base, ...after.ids.filter((id) => !before.ids.includes(id))])].filter((id) => !removed.includes(id));
  if (ids.length === 0) throw new NoServicesError();
  return { all: false, ids };
}

export function useEmployeeServicesViewModel(employee: Employee) {
  const { save, isSaving, canSave } = useEmployeeSave(employee.id);
  const services = useServiceStore((state) => state.services);
  const [status, setStatus] = useState<'loading' | 'error' | 'ready'>('loading');
  const [draft, setDraft] = useState<{ before: Choice; after: Choice } | null>(null);

  const load = useCallback(async () => {
    const account = getAccountVersion();
    setStatus('loading');
    try {
      await loadServices();
      if (account === getAccountVersion()) setStatus('ready');
    } catch {
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const allIds = useMemo(() => services.map(({ id }) => id), [services]);
  // Um serviço excluído depois não conta mais
  const existing = (choice: Choice): Choice => ({ ...choice, ids: choice.ids.filter((id) => allIds.includes(id)) });
  const saved = existing({ all: employee.all_services, ids: employee.service_ids });
  const choice = existing(draft?.after ?? saved);
  const isDirty = status === 'ready' && draft !== null && !isSame(choice, existing(draft.before));
  const selected = choice.all ? allIds : choice.ids;

  // A partida fica guardada: a busca da equipe pode terminar depois do primeiro toque
  const change = (after: Choice) =>
    setDraft((current) => ({ before: current?.before ?? { all: saved.all, ids: selected }, after }));

  const toggleService = (id: string) => {
    if (!selected.includes(id)) {
      change({ all: false, ids: [...selected, id] });
      return;
    }
    if (selected.length === 1) {
      toast.error('Deixe pelo menos um serviço marcado.');
      return;
    }
    change({ all: false, ids: selected.filter((current) => current !== id) });
  };

  const onSave = () =>
    save({
      request: async () => {
        if (!isDirty || !draft) return null;
        const merged = await mergeWithSavedServices({ employeeId: employee.id, allIds, before: draft.before, after: choice });
        await employeeService.setServices({ id: employee.id, all: merged.all, serviceIds: merged.ids });
        return { all_services: merged.all, service_ids: merged.ids };
      },
      success: 'Serviços salvos!',
      onSaved: () => setDraft(null),
      onError: (error) => {
        if (!(error instanceof NoServicesError)) return false;
        toast.error('A lista mudou em outro aparelho e ficaria vazia. Confira os serviços e salve de novo.');
        setDraft(null);
        useEmployeeStore.getState().fetchEmployees();
        return true;
      },
    });

  return {
    status,
    load,
    services: services.map(({ id, service_name }) => ({ id, name: service_name, isSelected: selected.includes(id) })),
    doesAll: choice.all,
    hasNone: status === 'ready' && services.length > 0 && selected.length === 0,
    // Ao desligar, a lista começa com tudo marcado
    toggleAll: () => change({ all: !choice.all, ids: allIds }),
    toggleService,
    onSave,
    isSaving,
    canSave: canSave && status === 'ready' && selected.length > 0,
    isDirty,
  };
}
