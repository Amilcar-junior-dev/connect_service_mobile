import { useEffect, useRef, useState } from 'react';

import type { DaySlots, SlotsResult } from '~/models/page.model';
import { onReturnToTab } from '~/platform/device';
import { pageService } from '~/services/page.service';
import { calendarView, lastViewIndex, splitPeriods, viewDates, viewIndexOf } from '~/utils/calendar';
import { asksEmployee, doesAll } from '~/utils/catalog';
import { capitalize, dayOfMonth, isOutsideBrasilia, longDate } from '~/utils/date';
import { countOf, initialsOf } from '~/utils/format';
import { safeImage } from '~/utils/links';

import type { ReadyFlow } from './bookingFlow.viewModel';
import { cannotServeText, employeeNameOf } from './bookingRules';

const CACHE_MS = 60_000;

/** `settling`: escolhendo o dia; `loading`: só trocou o mês. */
type Status = 'settling' | 'loading' | 'ready' | 'failed' | 'empty';

export function useScheduleStepViewModel(flow: ReadyFlow) {
  const { page, choices, slotsCache, slug } = flow;
  const { today, rules } = page;
  const last = lastViewIndex({ today, windowDays: rules.window_days });
  const [status, setStatus] = useState<Status>('settling');
  const [index, setIndex] = useState(() => (choices.date ? viewIndexOf(today, choices.date) : 0));
  /** Cada busca nova cancela a anterior: resposta atrasada é descartada. */
  const run = useRef(0);
  const retry = useRef<() => void>(() => undefined);
  /** Hora escolhida antes de trocar de profissional, até saber se continua livre. */
  const heldTime = useRef<string | null>(null);
  const latest = useRef(flow);
  latest.current = flow;
  const latestIndex = useRef(index);
  latestIndex.current = index;

  const keyOf = (view: number, employeeId: string | null) => [choices.serviceIds.join(), employeeId, view].join('|');
  const cached = (view: number, employeeId = choices.employeeId): DaySlots[] | undefined =>
    slotsCache.get(keyOf(view, employeeId))?.days;
  const isFresh = (view: number): boolean => Date.now() - (slotsCache.get(keyOf(view, choices.employeeId))?.at ?? 0) < CACHE_MS;

  /** Dias livres do mês pedido, ou nada se a resposta não serve mais ou foi recusada. */
  const fetchView = async (view: number, employeeId: string | null, id: number): Promise<DaySlots[] | null> => {
    const saved = slotsCache.get(keyOf(view, employeeId));
    if (saved && Date.now() - saved.at < CACHE_MS) return saved.days;
    const { first, days } = calendarView(today, view);
    let result: SlotsResult;
    try {
      result = await pageService.slots({ slug, serviceIds: choices.serviceIds, employeeId, from: first, days });
    } catch {
      if (id === run.current) setStatus('failed');
      return null;
    }
    if (id !== run.current) return null;
    if (result.ok) {
      slotsCache.set(keyOf(view, employeeId), { days: result.days, at: Date.now() });
      return result.days;
    }
    if (result.reason === 'not_found') latest.current.markNotFound();
    else if (result.reason === 'invalid') setStatus('failed');
    else latest.current.recoverFrom(result.reason);
    return null;
  };

  interface SettleParams {
    employeeId: string | null;
    lostText: (time: string) => string;
  }

  /** Mantém o dia e a hora se ainda estiverem livres; senão, abre no primeiro dia livre. */
  const settle = async ({ employeeId, lostText }: SettleParams) => {
    const id = ++run.current;
    retry.current = () => {
      setStatus('settling');
      void settle({ employeeId, lostText });
    };
    const askedDate = latest.current.choices.date;
    let view = askedDate ? viewIndexOf(today, askedDate) : 0;
    let days = await fetchView(view, employeeId, id);
    if (!days || id !== run.current) return;
    // O cliente pode ter tocado em outro dia enquanto a resposta vinha
    const { date, time } = latest.current.choices;
    let day = date ? days.find((item) => item.date === date) : undefined;
    if (!day && date !== askedDate) return setStatus('ready');
    for (view = day ? view : 0; !day && view <= last; view += 1) {
      days = await fetchView(view, employeeId, id);
      if (!days || id !== run.current) return;
      [day] = days;
      if (day) break;
    }
    const wanted = time ?? heldTime.current;
    heldTime.current = null;
    if (!day) {
      if (date || time) latest.current.adjust({ date: null, time: null });
      setIndex(0);
      return setStatus('empty');
    }
    const kept = wanted && day.date === date && day.times.includes(wanted) ? wanted : null;
    if (day.date !== date || kept !== time) latest.current.adjust({ date: day.date, time: kept });
    if (wanted && !kept) latest.current.setNotice({ text: lostText(wanted) });
    if (day.date !== date) setIndex(view);
    setStatus('ready');
  };

  const takenText = () => 'Esse horário acabou de ser ocupado. Escolha outro.';

  useEffect(() => {
    void settle({ employeeId: latest.current.choices.employeeId, lostText: takenText });
    return () => {
      run.current += 1;
    };
    // Só ao abrir a etapa: as trocas seguintes chamam `settle` direto
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(
    () =>
      onReturnToTab(() => {
        if (status !== 'ready' || isFresh(latestIndex.current)) return;
        const { employeeId, date } = latest.current.choices;
        if (date && viewIndexOf(today, date) !== latestIndex.current) void showView(latestIndex.current);
        else void settle({ employeeId, lostText: takenText });
      }),
  );

  const showView = async (next: number) => {
    const id = ++run.current;
    retry.current = () => void showView(next);
    setIndex(next);
    if (isFresh(next)) return setStatus('ready');
    setStatus('loading');
    if (await fetchView(next, choices.employeeId, id)) setStatus('ready');
  };

  const chooseEmployee = (employeeId: string | null) => {
    if (employeeId === choices.employeeId) return;
    heldTime.current = choices.time ?? heldTime.current;
    const name = employeeNameOf(page, employeeId);
    flow.update({ employeeId, time: null });
    setStatus('settling');
    void settle({ employeeId, lostText: (time) => `${time} não está livre${name ? ` com ${name}` : ''}. Escolha outro horário.` });
  };

  const view = calendarView(today, index);
  const isCalendarReady = status === 'ready';
  const visible = isCalendarReady ? (cached(index) ?? []) : [];
  const free = new Set(visible.map((day) => day.date));
  const selected = choices.date
    ? [...visible, ...(cached(viewIndexOf(today, choices.date)) ?? [])].find((day) => day.date === choices.date)
    : undefined;
  const hasQuestion = asksEmployee(page);
  const windowText = `Sem horários livres nos próximos ${countOf(rules.window_days, 'dia', 'dias')}.`;

  return {
    title: hasQuestion ? 'Com quem e quando?' : 'Quando fica bom?',
    status,
    hasQuestion,
    employees: hasQuestion
      ? [
          { id: null, name: 'Sem preferência', initials: '?', image: null, isChosen: choices.employeeId === null },
          ...page.employees
            .filter((employee) => doesAll(employee, choices.serviceIds))
            .map((employee) => ({
              id: employee.id ?? null,
              name: employee.name ?? '',
              initials: initialsOf(employee.name ?? ''),
              image: safeImage(employee.image_url),
              isChosen: employee.id === choices.employeeId,
            })),
        ]
      : [],
    unable: hasQuestion
      ? page.employees
          .filter((employee) => !doesAll(employee, choices.serviceIds))
          .map((employee) => cannotServeText(page, employee.id ?? '', choices.serviceIds))
      : [],
    calendar: {
      title: view.title,
      blanks: view.blanks,
      canGoBack: index > 0 && status !== 'settling',
      canGoForward: index < last && status !== 'settling',
      days: viewDates(view).map((date) => ({
        date,
        number: dayOfMonth(date),
        label: `${longDate(date)}${free.has(date) || !isCalendarReady ? '' : ', sem horários'}`,
        isFree: free.has(date),
        isToday: date === today,
        isSelected: date === choices.date && isCalendarReady,
      })),
    },
    selectedDay: selected && status !== 'settling' ? { title: capitalize(longDate(selected.date)), periods: splitPeriods(selected.times) } : null,
    time: choices.time,
    hasOtherTimeZone: isOutsideBrasilia(),
    empty: {
      text: windowText,
      suggestsSeparate: choices.serviceIds.length > 1,
      canAskAnyone: choices.employeeId !== null,
    },
    chooseEmployee,
    chooseDate: (date: string) => {
      heldTime.current = null;
      if (date !== choices.date) flow.update({ date, time: null });
    },
    chooseTime: (time: string) => flow.update({ time }),
    previousMonth: () => void showView(index - 1),
    nextMonth: () => void showView(index + 1),
    retry: () => retry.current(),
  };
}
