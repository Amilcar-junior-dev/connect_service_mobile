import { useRef } from 'react';

import { useBookingLink } from '~/hooks/useBookingLink';
import { Company } from '~/models/company.model';
import { companyService } from '~/services/companyService';
import { getAccountVersion } from '~/store/accountVersion';
import { askConfirmation } from '~/utils/confirm';

import { useSectionSave } from '../useSectionSave';

/** Ligar e desligar a página, e o link dela. Grava na hora, separado das configurações. */
export function useBookingPageViewModel(company: Company, hasUnsavedRules: boolean) {
  const { save, isSaving, canSave } = useSectionSave();
  const { url, problem, copy, share, open } = useBookingLink();
  const isAsking = useRef(false);
  const isOnline = company.booking_page_enabled === true;

  const setOnline = (booking_page_enabled: boolean) =>
    save({
      changes: () => ({ booking_page_enabled }),
      request: companyService.updateBookingRules,
      success: booking_page_enabled ? 'Página no ar!' : 'Página desligada!',
    });

  const turnOff = async () => {
    if (isAsking.current) return;
    const account = getAccountVersion();
    isAsking.current = true;
    const isAccepted = await askConfirmation({
      title: 'Desligar a página?',
      message: 'Ninguém consegue marcar pelo link. Quem já marcou continua podendo ver e cancelar.',
      confirm: 'Desligar',
      cancel: 'Voltar',
      isDestructive: true,
    });
    isAsking.current = false;
    if (isAccepted && account === getAccountVersion()) await setOnline(false);
  };

  // Ligar com mudanças pendentes publicaria regras diferentes das que estão na tela
  const isWaitingSave = !isOnline && hasUnsavedRules;

  return {
    isOnline,
    toggle: () => {
      if (isOnline) turnOff();
      else setOnline(true);
    },
    canToggle: canSave && !isWaitingSave,
    isWaitingSave,
    isSaving,
    url,
    linkProblem: isOnline ? problem : 'Ligue a página para compartilhar o link.',
    copy: () => copy(),
    share: () => share(),
    open,
  };
}
