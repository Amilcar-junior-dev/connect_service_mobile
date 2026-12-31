import { Calendar } from '~/components/Calendar';
import { Contact } from '~/components/Contact';
import { Picture } from '~/components/Picture';
import { StepTitle } from '~/components/StepTitle';

import type { ReadyFlow } from './bookingFlow.viewModel';
import { useScheduleStepViewModel } from './scheduleStep.viewModel';

export function ScheduleStep({ flow }: { flow: ReadyFlow }) {
  const vm = useScheduleStepViewModel(flow);
  return (
    <>
      <StepTitle takesFocus={flow.hasNavigated}>{vm.title}</StepTitle>
      <p className={`subtitle`}>Só aparecem horários livres.{vm.hasOtherTimeZone && ' Horário de Brasília.'}</p>
      {vm.hasQuestion && (
        <div className={`employees`}>
          <h3 id="employees-title" className={`group-title`}>
            Com quem?
          </h3>
          <div className={`chips`} role="group" aria-labelledby="employees-title">
            {vm.employees.map((employee) => (
              <button key={employee.id ?? 'any'} type="button" aria-pressed={employee.isChosen} onClick={() => vm.chooseEmployee(employee.id)}>
                <Picture src={employee.image} className={`avatar`}>
                  <span className={`avatar`} aria-hidden="true">
                    {employee.initials}
                  </span>
                </Picture>
                {employee.name}
              </button>
            ))}
          </div>
          {vm.unable.map((text) => (
            <p key={text} className={`note`}>
              {text}
            </p>
          ))}
        </div>
      )}
      {vm.status === 'empty' ? (
        <div role="status">
          <h3 className={`group-title`}>{vm.empty.text}</h3>
          {vm.empty.suggestsSeparate && <p className={`note`}>Marcar os serviços separados pode ajudar.</p>}
          <div className={`stack`}>
            {vm.empty.canAskAnyone && (
              <button type="button" className={`button`} onClick={() => vm.chooseEmployee(null)}>
                Ver com qualquer profissional
              </button>
            )}
            <Contact links={flow.links} />
          </div>
        </div>
      ) : (
        <div className={`when`}>
          <Calendar
            {...vm.calendar}
            onBack={vm.previousMonth}
            onForward={vm.nextMonth}
            onChoose={vm.chooseDate}
          />
          <div className={`times`}>
            <div aria-live="polite">
              {(vm.status === 'settling' || vm.status === 'loading') && <p className={`note`}>Carregando horários...</p>}
              {vm.status === 'failed' && <p>Não foi possível ver os horários.</p>}
              {vm.status !== 'failed' && vm.selectedDay && <h3 className={`day-title`}>{vm.selectedDay.title}</h3>}
            </div>
            {vm.status === 'failed' && (
              <button type="button" className={`button secondary`} onClick={vm.retry}>
                Tentar novamente
              </button>
            )}
            {vm.status !== 'failed' &&
              vm.selectedDay?.periods.map((period) => (
                <div key={period.name} role="group" aria-label={period.name}>
                  <p className={`group-title`}>{period.name}</p>
                  <div className={`hours`}>
                    {period.times.map((time) => (
                      <button key={time} type="button" aria-pressed={vm.time === time} onClick={() => vm.chooseTime(time)}>
                        {time}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}
    </>
  );
}
