import { Contact } from '~/components/Contact';
import { ArrowIcon, CheckIcon } from '~/components/Icons';
import { Picture } from '~/components/Picture';
import { StepTitle } from '~/components/StepTitle';

import type { ReadyFlow } from './bookingFlow.viewModel';
import { useServicesStepViewModel } from './servicesStep.viewModel';

export function ServicesStep({ flow }: { flow: ReadyFlow }) {
  const vm = useServicesStepViewModel(flow);
  if (vm.isEmpty) {
    return (
      <>
        <StepTitle takesFocus={flow.hasNavigated}>Ainda não há serviços para marcar por aqui.</StepTitle>
        <Contact links={flow.links} />
      </>
    );
  }
  return (
    <>
      <StepTitle takesFocus={flow.hasNavigated}>Escolha os serviços</StepTitle>
      <p className={`subtitle`}>Você pode escolher mais de um.</p>
      <div className={`categories`}>
        {vm.categories.map((category) => (
          <section key={category.name}>
            <h3>
              <button type="button" className={`category`} aria-expanded={category.isOpen} onClick={() => vm.toggleCategory(category.name)}>
                <span>{category.name}</span> <small className={category.hasChosen ? `has-chosen` : undefined}>{category.countText}</small>
                <ArrowIcon to="right" />
              </button>
            </h3>
            {category.isOpen && (
              <div className={`services`}>
                {category.services.map((service) => (
                  <button
                    key={service.id}
                    type="button"
                    className={`service`}
                    disabled={service.isBlocked}
                    aria-pressed={service.isChosen}
                    onClick={() => vm.toggleService(service.id)}
                  >
                    <span className={`box`}>{service.isChosen && <CheckIcon />}</span>
                    <Picture src={service.image} className={`thumb`} />
                    <span className={`service-text`}>
                      <b>{service.name}</b> {service.description && <small className={`description`}>{service.description}</small>}{' '}
                      <small>{service.detail}</small>
                    </span>{' '}
                    {service.price && <em>{service.price}</em>}
                  </button>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>
    </>
  );
}
