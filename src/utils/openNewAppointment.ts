import { router } from 'expo-router';

import { getAccountVersion } from '~/store/accountVersion';
import { discardDraft, openDraft, readDraft } from '~/store/draftReminder';

import { describeDraft } from './appointmentDraft';
import { askChoice } from './confirm';
import { todayIso } from './localDate';

/** Abre "Novo Agendamento" com o dia preenchido. Dia que já passou não é sugerido. */
export async function openNewAppointment(date: string): Promise<void> {
  const draft = readDraft();
  if (draft) {
    const account = getAccountVersion();
    const summary = describeDraft(draft);
    const choice = await askChoice({
      title: 'Agendamento não salvo',
      message: `${summary && `${summary}. `}Quer continuar de onde parou?`,
      options: [
        { value: 'continue', label: 'Continuar' },
        { value: 'restart', label: 'Começar outro' },
      ],
    });
    if (!choice || account !== getAccountVersion()) return;
    if (choice === 'continue') {
      openDraft();
      return;
    }
    discardDraft();
  }
  router.navigate({
    pathname: '/(private)/(tabs)/appointment',
    params: { ...(date >= todayIso() && { date }), request: String(Date.now()) },
  });
}
