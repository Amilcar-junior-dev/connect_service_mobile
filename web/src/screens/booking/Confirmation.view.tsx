import { useEffect, useRef } from 'react';

import { DoneIcon } from '~/components/Icons';
import { StepTitle } from '~/components/StepTitle';
import { Summary } from '~/components/Summary';

import type { Confirmed } from './bookingFlow.viewModel';
import { useConfirmationViewModel } from './confirmation.viewModel';

interface ConfirmationProps {
  confirmed: Confirmed;
  onOpenManage: () => void;
}

export function Confirmation({ confirmed, onOpenManage }: ConfirmationProps) {
  const vm = useConfirmationViewModel(confirmed);
  const link = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (vm.copyState === 'manual') link.current?.select();
  }, [vm.copyState]);

  return (
    <>
      <div className={`done`}>
        <DoneIcon />
        <StepTitle isMain takesFocus>
          {vm.title}
        </StepTitle>
        <p>{vm.when}</p>
        {vm.hasOtherTimeZone && <p>Horário de Brasília</p>}
      </div>
      <div className={`body`}>
        <div>
          {vm.notice && (
            <p className={`notice`} role="alert">
              {vm.notice}
            </p>
          )}
          <div className={`card`}>
            <Summary {...vm.summary} />
          </div>
        </div>
        <div className={`stack`}>
          <p className={`note`}>Guarde o link: é por ele que você vê ou cancela o agendamento.</p>
          <input
            ref={link}
            className={`link`}
            readOnly
            aria-label="Link do agendamento"
            value={vm.url}
            onFocus={(event) => event.target.select()}
          />
          <button type="button" className={`button`} onClick={onOpenManage}>
            Ver meu agendamento
          </button>
          <button type="button" className={`button secondary`} onClick={() => void vm.copyLink()}>
            {vm.copyState === 'copied' ? 'Link copiado' : 'Copiar link'}
          </button>
          <p className={vm.copyState === 'manual' ? `note` : `visually-hidden`} role="status">
            {vm.copyState === 'copied' && 'Link copiado'}
            {vm.copyState === 'manual' && 'O navegador não deixou copiar. O link está selecionado: copie por ele.'}
          </p>
          <button type="button" className={`button secondary`} aria-expanded={vm.isCalendarOpen} onClick={vm.toggleCalendar}>
            Adicionar ao calendário
          </button>
          {vm.isCalendarOpen && (
            <div className={`calendar-options`}>
              <a className={`button secondary`} href={vm.googleUrl} target="_blank" rel="noopener noreferrer">
                Google Agenda
              </a>
              <button type="button" className={`button secondary`} onClick={vm.downloadCalendar}>
                Outro calendário
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
