import { Contact } from '~/components/Contact';
import { Cover } from '~/components/Cover';
import { Loading, Message } from '~/components/Message';
import { Notice } from '~/components/Notice';
import { PageShell } from '~/components/PageShell';
import { StepTitle } from '~/components/StepTitle';
import { Summary } from '~/components/Summary';

import { useManageViewModel } from './manage.viewModel';

export function ManageScreen({ code }: { code: string }) {
  const vm = useManageViewModel(code);

  if (vm.status === 'loading') return <Loading />;
  if (vm.status === 'notFound') return <Message title="Agendamento não encontrado" text="Confira o link." />;
  if (vm.status === 'failed' || !vm.company || !vm.summary) {
    return (
      <Message title="Não foi possível abrir o agendamento.">
        <button type="button" className={`button`} onClick={vm.retry}>
          Tentar novamente
        </button>
      </Message>
    );
  }

  return (
    <PageShell theme={vm.theme}>
      <Cover image={vm.cover} isSmall />
      <div className={`body`}>
        <div>
          <StepTitle key={vm.title} isMain takesFocus={vm.hasChanged}>
            {vm.title}
          </StepTitle>
          <p className={`subtitle`}>
            {vm.subtitle}
            {vm.hasOtherTimeZone && ' Horário de Brasília.'}
          </p>
          <div className={`card`}>
            <Summary {...vm.summary} />
          </div>
        </div>
        <div className={`stack`}>
          <Notice notice={vm.error} />
          {vm.situation === 'open' && !vm.isAsking && (
            <>
              <p className={`note`}>{vm.cancelText}</p>
              <button type="button" className={`button secondary`} autoFocus={vm.hasKept} onClick={vm.askCancel}>
                Cancelar agendamento
              </button>
            </>
          )}
          {vm.situation === 'open' && vm.isAsking && (
            <>
              <StepTitle takesFocus>Cancelar este agendamento?</StepTitle>
              <button type="button" className={`button`} aria-disabled={vm.isCanceling || undefined} onClick={vm.cancel}>
                {vm.isCanceling ? 'Cancelando...' : 'Sim, cancelar'}
              </button>
              <button type="button" className={`button secondary`} aria-disabled={vm.isCanceling || undefined} onClick={vm.keep}>
                Manter
              </button>
            </>
          )}
          {vm.situation === 'late' && (
            <div role="status" className={`stack`}>
              <p>
                <b>O prazo para cancelar pela página terminou.</b>
              </p>
              <Contact links={vm.links} />
            </div>
          )}
          {vm.newBookingUrl && (
            <a className={`button`} href={vm.newBookingUrl}>
              Marcar outro horário
            </a>
          )}
        </div>
      </div>
    </PageShell>
  );
}
