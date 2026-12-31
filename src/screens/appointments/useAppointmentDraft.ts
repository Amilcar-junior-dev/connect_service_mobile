import { useCallback, useEffect, useRef, useState } from 'react';

import { useFocusEffect } from 'expo-router';
import { UseFormReturn } from 'react-hook-form';

import { discardDraft, enterForm, leaveForm, readDraft, saveDraft } from '~/store/draftReminder';
import { useClientStore } from '~/store/useClientStore';
import { useDraftStore } from '~/store/useDraftStore';
import { useServiceStore } from '~/store/useServiceStore';
import { toast } from '~/store/useToastStore';
import { DraftContent, hasContent } from '~/utils/appointmentDraft';
import { askConfirmation } from '~/utils/confirm';
import { todayIso } from '~/utils/localDate';

import { AppointmentFormValues } from './appointmentScreen.scheme';

/** Lê uma vez, ao montar a tela, o que ficou sem salvar. */
export const useSavedDraft = (isNew: boolean) => useState(() => (isNew ? readDraft() : null))[0];

interface AppointmentDraftOptions {
  /** Só existe rascunho ao criar. */
  isNew: boolean;
  wasRestored: boolean;
  methods: UseFormReturn<AppointmentFormValues, unknown, AppointmentFormValues>;
  /** O que não está nos campos: ids do envio e quem escolheu o profissional. */
  getExtras: () => Omit<DraftContent, 'form'>;
  /** Esvazia o formulário e troca os ids do envio. */
  onDiscard: () => void;
}

/** Mantém no aparelho o agendamento ainda não salvo e liga o aviso ao sair da tela. */
export function useAppointmentDraft(options: AppointmentDraftOptions) {
  const { isNew, wasRestored, methods } = options;
  const { getValues, setValue, watch } = methods;
  const latest = useRef(options);
  latest.current = options;
  const notices = useRef<string[]>([]);
  const discards = useDraftStore((state) => state.discards);
  const hasDraft = useDraftStore((state) => state.draft !== null);
  const lastDiscard = useRef(discards);

  const persist = useCallback(() => {
    if (!latest.current.isNew) return;
    const form = getValues();
    const extras = latest.current.getExtras();
    saveDraft(hasContent(form, extras.isEmployeeChosen) ? { form, ...extras } : null);
  }, [getValues]);

  useEffect(() => {
    if (!isNew) return undefined;
    const subscription = watch(() => persist());
    return () => subscription.unsubscribe();
  }, [isNew, watch, persist]);

  useEffect(() => {
    if (!isNew || lastDiscard.current === discards) return;
    lastDiscard.current = discards;
    latest.current.onDiscard();
  }, [isNew, discards]);

  /** Um aviso só: o segundo apagaria o primeiro. */
  const explain = useCallback((notice: string) => {
    notices.current.push(notice);
    toast.info(notices.current.join(' '));
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!isNew) return undefined;
      enterForm();
      notices.current = [];
      const { date } = getValues();
      if (useDraftStore.getState().draft && date && date < todayIso()) {
        setValue('time', null);
        setValue('date', null);
        explain('O dia escolhido já passou. Escolha a data e a hora de novo.');
      }
      return leaveForm;
    }, [isNew, getValues, setValue, explain])
  );

  /** Tira o que não existe mais. Só com a lista atual: a do aparelho pode ser antiga. */
  const dropMissing = useCallback(
    (loaded: { clients: boolean; services: boolean }) => {
      if (!wasRestored) return;
      const { client, services } = getValues();
      if (loaded.clients && client && !useClientStore.getState().clients.some(({ id }) => id === client.id)) {
        setValue('client', null);
        explain('O cliente escolhido não existe mais.');
      }
      const known = services.filter(({ id }) => useServiceStore.getState().services.some((item) => item.id === id));
      if (loaded.services && known.length < services.length) {
        setValue('services', known);
        explain('Um serviço escolhido não existe mais. Confira o valor e o horário.');
      }
    },
    [wasRestored, getValues, setValue, explain]
  );

  const askToClear = async (): Promise<void> => {
    const isSure = await askConfirmation({
      title: 'Limpar o agendamento?', message: 'O que você preencheu será apagado.', confirm: 'Limpar', isDestructive: true,
    });
    if (isSure) discardDraft();
  };

  return { hasDraft: isNew && hasDraft, persist, dropMissing, askToClear };
}
