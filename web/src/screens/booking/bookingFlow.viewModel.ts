import { useCallback, useEffect, useRef, useState } from 'react';

import type { Booking, BookResult, DaySlots, FieldName, Page } from '~/models/page.model';
import { scrollToTop, setPageTitle } from '~/platform/device';
import { pendingCode } from '~/platform/pendingCode';
import { history, manageUrl, onHistoryChange, readRoute } from '~/platform/route';
import { pageService } from '~/services/page.service';
import { newBookingCode } from '~/utils/bookingCode';
import { asksEmployee, totalsOf, type Totals } from '~/utils/catalog';
import { shortDate } from '~/utils/date';
import { errorsFor, FIELD_ORDER, validateDetails, type Details, type FieldErrors } from '~/utils/fields';
import { countOf, formatDuration, formatPrice } from '~/utils/format';
import { companyLinks, headerOf } from '~/utils/links';
import { themeFrom } from '~/utils/theme';

import {
  canServe, cannotServeText, changedText, initialChoices, isSameBooking, lastStepFor, reconcile, STEP, summaryOf, type Choices,
} from './bookingRules';

export interface Notice {
  text: string;
  withContact?: boolean;
}

export interface Confirmed {
  booking: Booking;
  url: string;
  /** Nome digitado. Vazio quando a confirmação foi recuperada ao reabrir a página. */
  name: string;
  notice: string;
}

type Status = 'loading' | 'failed' | 'notFound' | 'ready';
type Refusal = Exclude<BookResult, { ok: true }>;

const NO_ANSWER = 'Sem resposta. Verifique a internet e tente de novo. Você não será marcado duas vezes.';
const ALREADY_BOOKED = 'Este agendamento já estava confirmado com o que você enviou antes. Para trocar, cancele e marque de novo.';
const ALREADY_CANCELED = 'Seu envio anterior tinha sido gravado, mas foi cancelado. Se ainda quiser este horário, confirme de novo.';
const SERVICE_GONE = 'Um dos serviços não está mais disponível. Confira sua escolha.';
const EMPLOYEE_GONE = 'Esse profissional não está mais disponível. Escolha outro.';
const EMPLOYEE_AGAIN = 'Depois, escolha de novo o profissional.';
const CHOICE_GONE = 'O estabelecimento passou a escolher o profissional. Confira o horário.';
const SLOT_TAKEN = 'Esse horário acabou de ser ocupado. Escolha outro.';

export interface BookingParams {
  slug: string;
  serviceId: string | null;
}

export function useBookingFlowViewModel({ slug, serviceId }: BookingParams) {
  const [status, setStatus] = useState<Status>('loading');
  const [page, setPage] = useState<Page | null>(null);
  const [choices, setChoices] = useState<Choices | null>(null);
  const [step, setStep] = useState<number>(STEP.services);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [errorFocus, setErrorFocus] = useState<{ field: FieldName } | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [confirmed, setConfirmed] = useState<Confirmed | null>(null);
  const [newTotals, setNewTotals] = useState<Totals | null>(null);
  const [hasNavigated, setHasNavigated] = useState(false);
  /** Muda quando a etapa do horário precisa recomeçar do zero. */
  const [scheduleKey, setScheduleKey] = useState(0);
  const [slotsCache] = useState(() => new Map<string, { days: DaySlots[]; at: number }>());
  const loadId = useRef(0);
  const sending = useRef(false);
  /** Dados dos envios já feitos com o código atual. Só na memória. */
  const earlier = useRef<string[]>([]);
  const latest = useRef({ choices, confirmed, step });
  latest.current = { choices, confirmed, step };

  const confirm = useCallback((result: Omit<Confirmed, 'url'> & { code: string }) => {
    const { code, ...rest } = result;
    const url = manageUrl(result.booking.company.slug ?? slug, code);
    pendingCode.clear(slug);
    earlier.current = [];
    history.replaceUrl(url);
    setPageTitle(`Agendamento confirmado - ${result.booking.company.name}`);
    setNotice(null);
    setConfirmed({ ...rest, url });
    scrollToTop();
  }, [slug]);

  const load = useCallback(async () => {
    const id = ++loadId.current;
    setStatus('loading');
    scrollToTop();
    await history.toFirstStep();
    if (id !== loadId.current) return;
    // Um envio anterior pode ter gravado sem que a resposta chegasse
    const code = pendingCode.read(slug);
    try {
      const [result, saved] = await Promise.all([pageService.company(slug), code ? pageService.booking(code) : null]);
      if (id !== loadId.current) return;
      if (code && saved?.ok && saved.booking.status === 'active') {
        confirm({ booking: saved.booking, code, name: '', notice: '' });
        return;
      }
      if (saved?.ok) pendingCode.clear(slug);
      // Envio de antes de recarregar: não dá para saber o que foi digitado nele
      earlier.current = code && !saved?.ok ? ['desconhecido'] : [];
      if (!result.ok) {
        setStatus('notFound');
        return;
      }
      setPageTitle(result.company.name);
      setPage(result);
      setChoices(initialChoices(result, serviceId));
      setStatus('ready');
    } catch {
      if (id === loadId.current) setStatus('failed');
    }
  }, [confirm, serviceId, slug]);

  useEffect(() => {
    void load();
    return () => {
      loadId.current += 1;
    };
  }, [load]);

  useEffect(() => history.keepScroll(), []);

  const showStep = (next: number) => {
    latest.current.step = next;
    setErrorFocus(null);
    setStep(next);
    setHasNavigated(true);
    scrollToTop();
  };

  useEffect(
    () =>
      onHistoryChange(() => {
        if (readRoute().screen !== 'booking') return;
        if (sending.current) {
          // Voltar durante o envio esconderia a resposta
          history.pushStep(STEP.details);
          return;
        }
        if (latest.current.confirmed) {
          setConfirmed(null);
          setStep(STEP.services);
          setErrors({});
          setNewTotals(null);
          slotsCache.clear();
          void load();
          return;
        }
        const asked = history.currentStep();
        const allowed = Math.min(asked, latest.current.choices ? lastStepFor(latest.current.choices) : STEP.services);
        if (allowed !== asked) history.replaceStep(allowed);
        // Já está nela quando a própria página voltou a etapa: o aviso dessa volta continua
        if (allowed === latest.current.step) return;
        setNotice(null);
        showStep(allowed);
      }),
    [load, slotsCache],
  );

  const backTo = (target: number) => {
    const from = latest.current.step;
    if (target >= from) return;
    history.back(from - target);
    showStep(target);
  };

  /** Ajuste feito pela página, que mantém o aviso à mostra. */
  const adjust = (changes: Partial<Choices>) => setChoices((current) => current && { ...current, ...changes });
  /** Escolha do cliente. Durante o envio nada muda: a resposta vale para o que está na tela. */
  const update = (changes: Partial<Choices>) => {
    if (sending.current) return;
    adjust(changes);
    setNotice(null);
  };
  /** Parte sempre do valor mais novo: o preenchimento automático muda vários campos de uma vez. */
  const updateDetails = (changes: Partial<Details>) => {
    if (sending.current) return;
    setChoices((current) => current && { ...current, details: { ...current.details, ...changes } });
    setNotice(null);
  };

  interface Refreshed {
    page: Page;
    hasLostService: boolean;
    hasLostEmployee: boolean;
  }

  /** Busca de novo a empresa e ajusta as escolhas. Sem internet, segue com o que já estava na tela. */
  const refreshPage = async (): Promise<Refreshed | null> => {
    slotsCache.clear();
    const id = loadId.current;
    try {
      const result = await pageService.company(slug);
      const current = latest.current.choices;
      if (id !== loadId.current || !current) return null;
      if (!result.ok) {
        setStatus('notFound');
        return null;
      }
      const next = reconcile(current, result);
      setPage(result);
      setChoices(next);
      setNewTotals(null);
      return {
        page: result,
        hasLostService: next.serviceIds.length !== current.serviceIds.length,
        hasLostEmployee: next.employeeId !== current.employeeId,
      };
    } catch {
      return null;
    }
  };

  /** Volta para a etapa em que o cliente precisa escolher de novo. */
  const askAgain = (target: number, text: string) => {
    adjust({ time: null });
    setNotice({ text });
    setScheduleKey((current) => current + 1);
    backTo(target);
  };

  /** Nunca troca o profissional nem tira um serviço sem dizer. */
  const askLostChoice = (fresh: Refreshed | null, before = ''): boolean => {
    if (fresh?.hasLostService) {
      const alsoEmployee = fresh.hasLostEmployee && asksEmployee(fresh.page) ? ` ${EMPLOYEE_AGAIN}` : '';
      askAgain(STEP.services, `${before}${SERVICE_GONE}${alsoEmployee}`);
    } else if (fresh?.hasLostEmployee) askAgain(STEP.schedule, `${before}${asksEmployee(fresh.page) ? EMPLOYEE_GONE : CHOICE_GONE}`);
    else return false;
    return true;
  };

  /** Serviço ou profissional que saiu do ar enquanto o cliente escolhia. */
  const recover = async (reason: 'service_unavailable' | 'employee_unavailable') => {
    const refused = latest.current.choices?.employeeId;
    if (askLostChoice(await refreshPage())) return;
    // Enquanto a empresa carregava, o cliente já escolheu outra pessoa
    if (reason === 'employee_unavailable' && latest.current.choices?.employeeId !== refused) return;
    if (reason === 'employee_unavailable' && refused) {
      adjust({ employeeId: null });
      askAgain(STEP.schedule, EMPLOYEE_GONE);
    } else askAgain(STEP.services, SERVICE_GONE);
  };

  const showErrors = (found: FieldErrors) => {
    setErrors(found);
    const field = FIELD_ORDER.find((name) => found[name]);
    if (field) setErrorFocus({ field });
  };

  const refuse = async (refusal: Refusal, sent: Totals) => {
    switch (refusal.reason) {
      case 'slot_taken':
        slotsCache.clear();
        askAgain(STEP.schedule, SLOT_TAKEN);
        break;
      case 'service_unavailable':
      case 'employee_unavailable':
        await recover(refusal.reason);
        break;
      case 'changed': {
        const fresh = await refreshPage();
        const after = { price: refusal.price, minutes: refusal.minutes };
        if (askLostChoice(fresh, `${changedText(sent, after)} `)) break;
        setNewTotals(fresh ? null : after);
        setNotice({ text: `${changedText(sent, after)} Confirme de novo.` });
        break;
      }
      case 'fields':
        if (askLostChoice(await refreshPage())) break;
        showErrors(errorsFor(refusal.fields));
        setNotice({ text: 'Confira os campos marcados.' });
        break;
      case 'limit':
        setNotice({ text: 'Não foi possível marcar por aqui. Fale com o estabelecimento.', withContact: true });
        break;
      case 'retry':
        setNotice({ text: 'Algo mudou neste instante. Tente de novo.' });
        break;
      case 'not_found':
        setStatus('notFound');
        break;
      case 'invalid':
        renewCode();
        setNotice({ text: 'Não foi possível marcar. Tente de novo.' });
        break;
    }
  };

  /** O próximo envio é outro agendamento. */
  const renewCode = () => {
    pendingCode.clear(slug);
    earlier.current = [];
  };

  /** Um envio anterior já tinha gravado, e depois o agendamento foi cancelado ou passou. */
  const refuseClosed = (booking: Booking) => {
    renewCode();
    slotsCache.clear();
    if (booking.status === 'canceled') setNotice({ text: ALREADY_CANCELED });
    else askAgain(STEP.schedule, 'Esse horário já passou. Escolha outro.');
  };

  const totals: Totals = newTotals ?? (page && choices ? totalsOf(page, choices.serviceIds) : { price: null, minutes: 0 });

  const submit = async () => {
    if (!page || !choices?.date || !choices.time || sending.current) return;
    const found = validateDetails(choices.details, page.rules, page.today);
    setNotice(null);
    showErrors(found);
    if (Object.keys(found).length) return;

    // O mesmo código até confirmar: repetir o envio nunca marca duas vezes
    const code = pendingCode.read(slug) ?? newBookingCode();
    pendingCode.save(slug, code);
    sending.current = true;
    setIsSending(true);
    const { details, serviceIds, employeeId, date, time } = choices;
    // O banco não devolve os dados pessoais: só o site sabe se eles mudaram desde um envio anterior
    const typed = JSON.stringify(details);
    const hasChangedDetails = earlier.current.some((sent) => sent !== typed);
    earlier.current.push(typed);
    try {
      const result = await pageService.book({ slug, code, serviceIds, employeeId, date, time, ...details, ...totals });
      if (!result.ok) {
        // Recusado não gravou: não conta como envio anterior
        earlier.current.pop();
        await refuse(result, totals);
      } else if (result.booking.status !== 'active') refuseClosed(result.booking);
      else {
        const isOther = result.already && (hasChangedDetails || !isSameBooking(result.booking, choices, page));
        confirm({ booking: result.booking, code, name: details.name, notice: isOther ? ALREADY_BOOKED : '' });
      }
    } catch {
      setNotice({ text: NO_ANSWER });
    } finally {
      sending.current = false;
      setIsSending(false);
    }
  };

  const advance = () => {
    if (!page || !choices) return;
    if (step === STEP.details) {
      void submit();
      return;
    }
    const next = step + 1;
    if (next > lastStepFor(choices)) return;
    setNotice(null);
    if (choices.employeeId && !canServe(page, choices.employeeId, choices.serviceIds)) {
      setNotice({ text: `${cannotServeText(page, choices.employeeId, choices.serviceIds)} Escolha de novo com quem.` });
      adjust({ employeeId: null });
    }
    history.pushStep(next);
    showStep(next);
  };

  const toggleService = (id: string) => {
    if (!choices) return;
    const isChosen = choices.serviceIds.includes(id);
    // Outra duração muda os horários livres
    update({
      serviceIds: isChosen ? choices.serviceIds.filter((item) => item !== id) : [...choices.serviceIds, id],
      date: null,
      time: null,
    });
    setNewTotals(null);
  };

  const hasEmployeeQuestion = page !== null && asksEmployee(page);
  const steps = [
    'Serviços',
    hasEmployeeQuestion ? 'Profissional e horário' : 'Data e hora',
    page?.rules.payment_methods.length ? 'Dados e pagamento' : 'Seus dados',
  ];
  const company = confirmed?.booking.company ?? page?.company ?? null;
  const chosen = choices?.serviceIds.length ?? 0;
  const isTimeShown = step > STEP.services && choices?.date && choices.time;

  return {
    status,
    company,
    header: company ? headerOf(company) : null,
    isSending,
    theme: themeFrom(company?.primary_color),
    links: company ? companyLinks(company) : null,
    page,
    choices,
    step,
    steps,
    hasNavigated,
    notice,
    errors,
    errorFocus,
    confirmed,
    slug,
    slotsCache,
    scheduleKey,
    summary: page && choices ? summaryOf({ page, choices, totals, step }) : null,
    bar: {
      main: totals.price === null ? formatDuration(totals.minutes) : formatPrice(totals.price),
      detail: isTimeShown ? `${shortDate(choices.date ?? '')} às ${choices.time}` : countOf(chosen, 'serviço', 'serviços'),
      action: isSending ? 'Confirmando...' : ['Escolher horário', 'Continuar', 'Confirmar'][step],
      isBusy: isSending,
      isDisabled: !choices || lastStepFor(choices) < Math.min(step + 1, STEP.details),
    },
    retry: () => void load(),
    advance,
    goBackTo: (target: number) => {
      if (sending.current) return;
      setNotice(null);
      backTo(target);
    },
    toggleService,
    update,
    updateDetails,
    adjust,
    setErrors,
    setNotice,
    recoverFrom: (reason: 'service_unavailable' | 'employee_unavailable') => void recover(reason),
    markNotFound: () => setStatus('notFound'),
  };
}

export type BookingFlow = ReturnType<typeof useBookingFlowViewModel>;
/** O que as etapas recebem: aqui a empresa já carregou. */
export type ReadyFlow = BookingFlow & { page: Page; choices: Choices; header: NonNullable<BookingFlow['header']> };
export const isReady = (flow: BookingFlow): flow is ReadyFlow => flow.status === 'ready' && flow.page !== null && flow.choices !== null;
