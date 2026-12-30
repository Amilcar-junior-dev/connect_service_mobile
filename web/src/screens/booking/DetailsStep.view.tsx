import { useEffect, useRef } from 'react';

import { Field } from '~/components/Field';
import { StepTitle } from '~/components/StepTitle';

import type { ReadyFlow } from './bookingFlow.viewModel';
import { useDetailsStepViewModel } from './detailsStep.viewModel';

export function DetailsStep({ flow }: { flow: ReadyFlow }) {
  const vm = useDetailsStepViewModel(flow);
  const { fields, payment, errorFocus } = vm;
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (errorFocus) form.current?.querySelector<HTMLElement>(`[name="${errorFocus.field}"]`)?.focus();
  }, [errorFocus]);

  return (
    <form ref={form} noValidate onSubmit={(event) => event.preventDefault()}>
      <StepTitle takesFocus={flow.hasNavigated && !errorFocus}>{vm.title}</StepTitle>
      <p className={`subtitle`}>Para o estabelecimento saber quem vem.</p>
      <div className={`fields`}>
        <Field {...fields.name} autoComplete="name" />
        <Field {...fields.phone} type="tel" inputMode="tel" autoComplete="tel" placeholder="(11) 95555-0142" />
        {fields.email.mode !== 'off' && <Field {...fields.email} type="email" inputMode="email" autoComplete="email" />}
        {fields.birthDate.mode !== 'off' && <Field {...fields.birthDate} inputMode="numeric" autoComplete="bday" placeholder="DD/MM/AAAA" />}
        {fields.answer.mode !== 'off' && <Field {...fields.answer} isWide />}
        {fields.notes.mode !== 'off' && <Field {...fields.notes} isLong isWide />}
      </div>
      {payment.options.length > 0 && (
        <div className={`payment ${payment.error ? 'has-error' : ''}`}>
          <h3 id="payment-title" className={`group-title`}>
            Como vai pagar no dia?
          </h3>
          <div className={`options`} role="group" aria-labelledby="payment-title" aria-describedby={payment.error ? 'payment-error' : undefined}>
            {payment.options.map((option) => (
              <button key={option.method} type="button" name="payment_method" aria-pressed={option.isChosen} onClick={() => payment.choose(option.method)}>
                {option.label}
              </button>
            ))}
          </div>
          {payment.error && (
            <p className={`error`} id="payment-error">
              {payment.error}
            </p>
          )}
        </div>
      )}
      <p className={`note`}>Seus dados vão só para este estabelecimento, para cuidar do seu agendamento.</p>
      <p className={`note`}>{vm.cancelText}</p>
    </form>
  );
}
