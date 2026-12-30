import { Cover } from '~/components/Cover';
import { ArrowIcon } from '~/components/Icons';
import { Loading, Message, NotFound } from '~/components/Message';
import { Notice } from '~/components/Notice';
import { PageShell } from '~/components/PageShell';
import { Summary } from '~/components/Summary';

import { isReady, useBookingFlowViewModel, type BookingParams, type ReadyFlow } from './bookingFlow.viewModel';
import { CompanyHeader } from './CompanyHeader.view';
import { Confirmation } from './Confirmation.view';
import { DetailsStep } from './DetailsStep.view';
import { ScheduleStep } from './ScheduleStep.view';
import { ServicesStep } from './ServicesStep.view';

const StepList = ({ flow }: { flow: ReadyFlow }) => (
  <ol className={`steps`} aria-label="Etapas">
    {flow.steps.map((name, index) => (
      <li key={name} className={index <= flow.step ? `is-reached` : undefined} aria-current={index === flow.step ? 'step' : undefined}>
        {index < flow.step ? (
          <button type="button" onClick={() => flow.goBackTo(index)}>
            <u>{index + 1}. </u>
            {name}
          </button>
        ) : (
          <span>
            <u>{index + 1}. </u>
            {name}
          </span>
        )}
      </li>
    ))}
  </ol>
);

const Action = ({ flow }: { flow: ReadyFlow }) => (
  <button type="button" className={`button`} disabled={flow.bar.isDisabled} aria-disabled={flow.bar.isBusy || undefined} onClick={flow.advance}>
    {flow.bar.action}
  </button>
);

interface BookingProps extends BookingParams {
  onOpenManage: () => void;
}

export function BookingScreen({ onOpenManage, ...params }: BookingProps) {
  const flow = useBookingFlowViewModel(params);

  if (flow.confirmed) {
    return (
      <PageShell theme={flow.theme}>
        <Confirmation confirmed={flow.confirmed} onOpenManage={onOpenManage} />
      </PageShell>
    );
  }
  if (flow.status === 'loading') return <Loading />;
  if (flow.status === 'notFound') return <NotFound />;
  if (!isReady(flow)) {
    return (
      <Message title="Não foi possível abrir a página.">
        <button type="button" className={`button`} onClick={flow.retry}>
          Tentar novamente
        </button>
      </Message>
    );
  }

  const { page, step, notice, links, header } = flow;
  const hasServices = page.services.length > 0;
  return (
    <PageShell theme={flow.theme}>
      {step === 0 ? <CompanyHeader company={page.company} header={header} links={links} /> : <Cover image={header.cover} isSmall />}
      <div className={`body`}>
        <div>
          {hasServices && <StepList flow={flow} />}
          <Notice notice={notice} links={links} />
          {step === 0 && <ServicesStep flow={flow} />}
          {step === 1 && <ScheduleStep key={flow.scheduleKey} flow={flow} />}
          {step === 2 && <DetailsStep flow={flow} />}
          {step > 0 && (
            <button type="button" className={`back`} onClick={() => flow.goBackTo(step - 1)}>
              <ArrowIcon to="left" />
              Voltar
            </button>
          )}
        </div>
        {hasServices && flow.summary && (
          <aside className={`side card`} aria-label="Resumo">
            <Summary {...flow.summary} />
            <Action flow={flow} />
          </aside>
        )}
      </div>
      <p className={`credit`}>Agendamento por Connect Service</p>
      {hasServices && (
        <div className={`bar`}>
          <p>
            <b>{flow.bar.main}</b> <small>{flow.bar.detail}</small>
          </p>
          <Action flow={flow} />
        </div>
      )}
    </PageShell>
  );
}
