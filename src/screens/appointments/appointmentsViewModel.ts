import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Keyboard } from 'react-native';

import { router } from 'expo-router';

import { CustomSelectOption } from '~/components/inputs/selectInput/customSelectDropdown.scheme';
import { useAppForm } from '~/hooks/useAppForm';
import { useUnsavedGuard } from '~/hooks/useUnsavedGuard';
import { Appointment, AppointmentInput } from '~/models/appointment.model';
import { Client } from '~/models/client.model';
import { Employee } from '~/models/employee.model';
import { APPOINTMENT_ERROR, appointmentService, getBusyDate, hasErrorCode } from '~/services/appointmentService';
import { getAccountVersion } from '~/store/accountVersion';
import { discardDraft } from '~/store/draftReminder';
import { loadDaySchedule } from '~/store/loadDaySchedule';
import { loadServices } from '~/store/loadServices';
import { askForReminders } from '~/store/syncReminders';
import { useAgendaStore } from '~/store/useAgendaStore';
import { useAppointmentStore } from '~/store/useAppointmentStore';
import { useClientStore } from '~/store/useClientStore';
import { useCompanyStore } from '~/store/useCompanyStore';
import { useEmployeeStore } from '~/store/useEmployeeStore';
import { useModalStore } from '~/store/useModalStore';
import { useServiceStore } from '~/store/useServiceStore';
import { toast } from '~/store/useToastStore';
import { formatMoney } from '~/utils/agenda';
import { checkSlot, findClientOverlap, fromMinutes, toMinutes } from '~/utils/availability';
import { askChoice, askConfirmation, showNotice } from '~/utils/confirm';
import { toBrDate, todayIso, toIsoDate } from '~/utils/localDate';
import { formatCurrency, parseCurrency } from '~/utils/masks';
import { newId } from '~/utils/newId';
import { addDays, daysBetween, addMonths, getLastRepeatDate, getRepeatDates, RepeatEvery } from '~/utils/repeat';

import { AppointmentFormValues, AppointmentSchema } from './appointmentScreen.scheme';
import { resolveSeries, SeriesTarget } from './resolveSeries';
import { useAppointmentDraft, useSavedDraft } from './useAppointmentDraft';

export interface AppointmentFormOptions {
  /** Agendamento em edição. */
  appointment?: Appointment;
  /** Dia sugerido por quem abriu a tela. */
  initialDate?: string;
  /** Muda a cada pedido, para o mesmo dia poder ser sugerido de novo. */
  requestId?: string;
}

/** Fim da repetição sugerido ao escolher repetir. */
const SUGGESTED_MONTHS = 3;

const EMPTY: AppointmentFormValues = {
  client: null,
  services: [],
  employee: null,
  date: null,
  time: null,
  total: null,
  repeat: null,
  repeatUntil: '',
  notes: '',
};

const idOf = (option: CustomSelectOption | null): string => String(option?.id ?? '');
const minutesOf = (services: CustomSelectOption[]): number =>
  services.reduce((sum, { duration }) => sum + (duration?.hours ?? 0) * 60 + (duration?.minutes ?? 0), 0);
/** Em centavos: 19,90 + 89,90 em decimal dá 109,80000000000001. */
const priceOf = (services: CustomSelectOption[]): number =>
  services.reduce((sum, { price }) => sum + Math.round((price ?? 0) * 100), 0) / 100;

/** Serviços do agendamento com o preço e a duração do dia da marcação. */
const snapshotOf = (appointment?: Appointment): CustomSelectOption[] =>
  (appointment?.services ?? []).flatMap(({ service_id, name, price, duration_minutes }) =>
    service_id
      ? [
          {
            id: service_id,
            label: name,
            price,
            duration: { hours: Math.floor(duration_minutes / 60), minutes: duration_minutes % 60 },
          },
        ]
      : []
  );

const toForm = (appointment?: Appointment): AppointmentFormValues =>
  appointment
    ? {
        ...EMPTY,
        client: appointment.client_id ? { id: appointment.client_id, label: appointment.client_name } : null,
        services: snapshotOf(appointment),
        employee: appointment.employee_id ? { id: appointment.employee_id, label: appointment.employee_name } : null,
        date: appointment.appointment_date,
        time: appointment.start_time,
        total:
          appointment.total_price === appointment.original_price ? null : formatCurrency(appointment.total_price),
        notes: appointment.notes ?? '',
      }
    : EMPTY;

const toEmployeeOption = ({ id, name, avatar_url }: Employee): CustomSelectOption => ({
  id,
  label: name,
  img: avatar_url ?? undefined,
});

export function useAppointmentViewModel({ appointment, initialDate, requestId }: AppointmentFormOptions = {}) {
  const restored = useSavedDraft(!appointment);
  const methods = useAppForm({
    schema: AppointmentSchema, mode: 'onSubmit', defaultValues: restored?.form ?? toForm(appointment),
  });
  const { watch, setValue, getValues, reset } = methods;
  const [client, services, employee, date, time, total, repeat, repeatUntil] = watch([
    'client', 'services', 'employee', 'date', 'time', 'total', 'repeat', 'repeatUntil',
  ]);
  const clients = useClientStore((state) => state.clients);
  const storeServices = useServiceStore((state) => state.services);
  const employees = useEmployeeStore((state) => state.employees);
  const isTeamFresh = useEmployeeStore((state) => state.isFresh);
  const isCompanyFresh = useCompanyStore((state) => state.isFresh);
  const hasTeamError = useEmployeeStore((state) => state.hasLoadError);
  const hasCompanyError = useCompanyStore((state) => state.hasLoadError);
  const openModal = useModalStore((state) => state.openModal);
  const [isSaving, setIsSaving] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const isBusy = useRef(false);
  // Avisos que o dono já confirmou para o horário escolhido
  const accepted = useRef<string[]>([]);
  // O mesmo em novas tentativas: se só a resposta se perdeu, o banco não duplica
  const draftId = useRef(appointment?.id ?? restored?.mainId ?? newId());
  // Uma repetição nova e o id de cada agendamento depois do primeiro, pelo mesmo motivo
  const draftSeries = useRef<{ id: string; others: string[]; mayBeSaved: boolean }>(
    restored?.series ?? { id: newId(), others: [], mayBeSaved: false }
  );
  // Falso quando foi o app que escolheu, por só haver um
  const isEmployeeChosen = useRef(restored?.isEmployeeChosen ?? false);
  const renewDraft = () => {
    draftId.current = newId();
    draftSeries.current = { id: newId(), others: [], mayBeSaved: false };
  };
  const { hasDraft, persist, dropMissing, askToClear } = useAppointmentDraft({
    isNew: !appointment,
    wasRestored: restored !== null,
    methods,
    getExtras: () => ({
      isEmployeeChosen: isEmployeeChosen.current, mainId: draftId.current, series: { ...draftSeries.current },
    }),
    onDiscard: () => {
      accepted.current = [];
      isEmployeeChosen.current = false;
      renewDraft();
      reset(EMPTY);
    },
  });
  useUnsavedGuard(Boolean(appointment) && methods.formState.isDirty && !isDone);

  // O cache pode estar vazio: ele é limpo ao sair ou trocar de conta
  const load = useCallback(async () => {
    const loaded = await Promise.all([
      useClientStore.getState().fetchClients(),
      loadServices().then(() => true, () => false),
      useEmployeeStore.getState().fetchEmployees(),
      useCompanyStore.getState().isFresh ? undefined : useCompanyStore.getState().fetchCompany(),
    ]);
    if (loaded.includes(false)) toast.error('Não foi possível atualizar clientes e serviços');
    dropMissing({ clients: loaded[0], services: loaded[1] });
  }, [dropMissing]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!initialDate || appointment || getValues('date') === initialDate) return;
    // Hora e avisos confirmados valiam para o outro dia
    accepted.current = [];
    setValue('time', null);
    setValue('date', initialDate, { shouldDirty: true });
  }, [initialDate, requestId, appointment, setValue, getValues]);

  // Só volta depois de a tela saber que salvou: antes, pediria para descartar as mudanças
  useEffect(() => {
    if (isDone) router.back();
  }, [isDone]);

  const saved = useMemo(() => snapshotOf(appointment), [appointment]);
  const serviceOptions = useMemo<CustomSelectOption[]>(() => {
    const kept = new Set(saved.map(({ id }) => id));
    const current = storeServices.map(({ id, service_name, service_value, time_hours, time_minuts }) => ({
      id,
      label: service_name,
      price: service_value,
      duration: { hours: time_hours, minutes: time_minuts },
    }));
    return [...saved, ...current.filter(({ id }) => !kept.has(id))];
  }, [storeServices, saved]);

  // Serviço escolhido e depois alterado em Serviços: a tela mostra o que será gravado
  useEffect(() => {
    const current = getValues('services');
    const updated = current.map((item) => serviceOptions.find(({ id }) => id === item.id) ?? item);
    const hasChanged = updated.some(
      (item, index) =>
        item.label !== current[index].label ||
        item.price !== current[index].price ||
        minutesOf([item]) !== minutesOf([current[index]])
    );
    if (!hasChanged) return;
    setValue('services', updated, { shouldDirty: true });
    toast.info('Um serviço escolhido foi alterado. Confira o valor e o horário.');
  }, [serviceOptions, getValues, setValue]);

  const eligible = useMemo(() => {
    const needed = services.map(({ id }) => String(id));
    const kept = saved.map(({ id }) => String(id));
    return employees.filter((item) => {
      if (item.id === appointment?.employee_id) {
        return item.all_services || needed.every((id) => kept.includes(id) || item.service_ids.includes(id));
      }
      return item.active && (item.all_services || needed.every((id) => item.service_ids.includes(id)));
    });
  }, [employees, services, saved, appointment]);
  const employeeId = idOf(employee);

  // Com um só profissional apto, ele entra sozinho; quem deixou de ser apto sai
  useEffect(() => {
    if (!isTeamFresh || eligible.some(({ id }) => id === employeeId)) return;
    const next = eligible.length === 1 ? toEmployeeOption(eligible[0]) : null;
    if (!next && !employeeId) return;
    accepted.current = [];
    isEmployeeChosen.current = false;
    setValue('employee', next, { shouldDirty: true });
  }, [eligible, employeeId, isTeamFresh, setValue]);

  const duration = minutesOf(services);
  const sum = priceOf(services);

  const onChangeServices = async (chosen: CustomSelectOption | CustomSelectOption[] | null) => {
    const next = Array.isArray(chosen) ? chosen : [];
    setValue('services', next, { shouldDirty: true, shouldValidate: true });
    const adjusted = getValues('total');
    if (adjusted === null || priceOf(next) === sum) return;
    const account = getAccountVersion();
    const recalculate = await askConfirmation({
      title: 'Recalcular o valor?',
      message: `O valor foi ajustado para ${adjusted}. A soma dos serviços agora é ${formatMoney(priceOf(next))}.`,
      confirm: 'Usar a soma',
      cancel: 'Manter o ajuste',
    });
    if (recalculate && account === getAccountVersion()) setValue('total', null, { shouldDirty: true });
  };

  const openDateTime = () => {
    if (!services.length || !employee) {
      toast.info('Escolha os serviços e o profissional antes da data.');
      return;
    }
    if (duration === 0) {
      toast.error('Os serviços escolhidos não têm duração. Ajuste em Serviços.');
      return;
    }
    openModal('SELECT_DATE_TIME', {
      employeeId,
      employeeName: employee.label,
      duration,
      date,
      time,
      ignoreId: appointment?.id,
      onSelect: (choice: { date: string; time: string; warnings: string[] }) => {
        accepted.current = choice.warnings;
        setValue('date', choice.date, { shouldDirty: true });
        setValue('time', choice.time, { shouldDirty: true, shouldValidate: methods.formState.isSubmitted });
      },
    });
  };

  const isSameSlot =
    Boolean(appointment) &&
    employeeId === appointment?.employee_id &&
    date === appointment?.appointment_date &&
    time === appointment?.start_time &&
    duration === minutesOf(saved);

  /** Confere o horário com os dados de agora. Falso quando não dá para seguir. */
  const confirmSlot = async (slot: { date: string; time: string; clientId: string; clientName: string }): Promise<boolean> => {
    if (isSameSlot) return true;
    const ignoreId = draftId.current;
    const schedule = await loadDaySchedule({ date: slot.date, employeeId, ignoreId });
    const start = toMinutes(slot.time);
    const { blocker, warnings } = checkSlot({ date: slot.date, start, duration, schedule, today: todayIso() });
    if (blocker) {
      showNotice('Horário indisponível', blocker);
      return false;
    }
    const other = findClientOverlap({
      appointments: schedule.appointments.filter((item) => item.employee_id !== employeeId),
      clientId: slot.clientId, start, duration, ignoreId,
    });
    const pending = [
      ...warnings.filter((warning) => !accepted.current.includes(warning)),
      ...(other
        ? [`${slot.clientName} já tem atendimento com ${other.employee_name}, das ${other.start_time} às ${other.end_time}.`]
        : []),
    ];
    if (pending.length > 0) {
      return askConfirmation({ title: 'Marcar mesmo assim?', message: pending.join('\n'), confirm: 'Marcar' });
    }
    return true;
  };

  const explainError = (error: unknown) => {
    if (hasErrorCode(error, APPOINTMENT_ERROR.busy)) {
      const busyDate = getBusyDate(error);
      showNotice(
        'Horário ocupado',
        `Já há outro agendamento neste horário${busyDate ? ` em ${toBrDate(busyDate)}` : ''}. Escolha outro, ou remarque ou cancele o que está nele.`
      );
    } else if (hasErrorCode(error, APPOINTMENT_ERROR.employee)) {
      toast.error('Este profissional não está mais disponível para os serviços escolhidos.');
      useEmployeeStore.getState().fetchEmployees();
    } else if (hasErrorCode(error, APPOINTMENT_ERROR.client)) {
      toast.error('Este cliente foi excluído. Escolha outro.');
      useClientStore.getState().fetchClients();
    } else if (hasErrorCode(error, APPOINTMENT_ERROR.service)) {
      toast.error('Um dos serviços foi excluído. Confira a lista.');
      loadServices().catch(() => undefined);
    } else if (hasErrorCode(error, APPOINTMENT_ERROR.serviceChanged)) {
      toast.error('O preço ou a duração de um serviço mudou. Confira e salve de novo.');
      loadServices().catch(() => undefined);
    } else if (hasErrorCode(error, APPOINTMENT_ERROR.alreadySaved)) {
      // Só a resposta da tentativa anterior se perdeu. O formulário atual é outro agendamento
      renewDraft();
      persist();
      useAppointmentStore.getState().refresh();
      toast.error('A tentativa anterior já tinha sido salva. Confira na agenda antes de salvar este.');
    } else if (hasErrorCode(error, APPOINTMENT_ERROR.changed)) {
      toast.error('Este agendamento já foi alterado. Volte e confira.');
    } else {
      toast.error('Não foi possível salvar. Tente novamente.');
    }
  };

  /** Datas de uma repetição nova. */
  const getNewTargets = (start: string, every: RepeatEvery, until: string): SeriesTarget[] =>
    getRepeatDates({ start, every, until }).map((day, index) => {
      const { others } = draftSeries.current;
      if (index > 0) others[index - 1] ??= newId();
      const id = index === 0 ? draftId.current : others[index - 1];
      return { id, date: day, updatedAt: null, duration, isSameSlot: false };
    });

  /** Serviços mantidos usam a duração guardada em cada agendamento, como no banco. */
  const durationOf = (item: Appointment): number =>
    item.id === appointment?.id
      ? duration
      : services.reduce((minutes, service) => {
          const kept = item.services.find(({ service_id }) => service_id === String(service.id));
          const current = storeServices.find(({ id }) => id === service.id);
          if (kept) return minutes + kept.duration_minutes;
          return minutes + (current ? current.time_hours * 60 + current.time_minuts : minutesOf([service]));
        }, 0);

  /** O agendamento em edição e os próximos, que andam os mesmos dias. */
  const getFollowingTargets = (current: Appointment, following: Appointment[], slot: { date: string; time: string }) => {
    const days = daysBetween(current.appointment_date, slot.date);
    const targets = [current, ...following].map((item): SeriesTarget => ({
      id: item.id,
      duration: durationOf(item),
      date: addDays(item.appointment_date, days),
      updatedAt: item.updated_at,
      isSameSlot:
        days === 0 && item.employee_id === employeeId && item.start_time === slot.time &&
        item.end_time === fromMinutes(toMinutes(slot.time) + durationOf(item)),
    }));
    // Ao adiar, o último sai primeiro: um pode ir para o lugar do outro
    return days > 0 ? targets.reverse() : targets;
  };

  /** Um agendamento só, a repetição nova ou este e os próximos. Nulo quando o dono desiste. */
  const chooseTargets = async (form: AppointmentFormValues, slot: { date: string; time: string }) => {
    if (!appointment) {
      const until = toIsoDate(form.repeatUntil);
      if (form.repeat && until) return { series: getNewTargets(slot.date, form.repeat, until) };
      // Uma repetição pode ter sido gravada sem resposta. Só o envio em conjunto percebe as datas a mais
      const { mayBeSaved } = draftSeries.current;
      const single = { id: draftId.current, date: slot.date, updatedAt: null, duration, isSameSlot: false };
      return { series: mayBeSaved ? [single] : [] };
    }
    const following = await appointmentService.fetchFollowing(appointment);
    if (following.length === 0) return { series: [] };
    const days = daysBetween(appointment.appointment_date, slot.date);
    const moved = Math.abs(days) === 1 ? '1 dia' : `${Math.abs(days)} dias`;
    const shift = days === 0 ? '' : ` A data de cada um ${days > 0 ? 'avança' : 'volta'} ${moved}.`;
    const scope = await askChoice({
      title: 'Mudar só este?',
      message: `Esta repetição tem mais ${following.length} à frente. Se mudar todos, eles ficam com o mesmo cliente, horário, profissional, serviços, valor e nota.${shift}`,
      options: [
        { value: 'one', label: 'Só este' },
        { value: 'all', label: 'Este e os próximos' },
      ],
    });
    if (!scope) return null;
    return { series: scope === 'all' ? getFollowingTargets(appointment, following, slot) : [] };
  };

  /** Datas gravadas. Vazio quando o dono desiste. */
  const saveSeries = async (
    targets: SeriesTarget[],
    slot: { date: string; time: string; clientId: string; clientName: string },
    values: Omit<AppointmentInput, 'id' | 'updatedAt' | 'date'>
  ): Promise<string[]> => {
    const account = getAccountVersion();
    const chosen = await resolveSeries({
      targets,
      mainId: appointment?.id ?? null,
      employeeId,
      clientId: slot.clientId,
      clientName: slot.clientName,
      startTime: slot.time,
      accepted: { date: slot.date, warnings: accepted.current },
    });
    if (!chosen || account !== getAccountVersion()) return [];
    const { mayBeSaved } = draftSeries.current;
    // Gravado antes do envio: o app pode fechar enquanto espera a resposta
    draftSeries.current.mayBeSaved = true;
    persist();
    try {
      await appointmentService.saveSeries({
        ...values,
        seriesId: appointment?.series_id ?? draftSeries.current.id,
        mainId: appointment?.id ?? null,
        items: chosen.map(({ id, date: day, updatedAt }) => ({ id, date: day, updatedAt })),
      });
    } catch (error) {
      // Recusa do banco garante que nada foi gravado. Sem resposta, não dá para saber
      const isRefused = Object.values(APPOINTMENT_ERROR).some((code) => hasErrorCode(error, code));
      if (isRefused) draftSeries.current.mayBeSaved = mayBeSaved;
      if (isRefused && account === getAccountVersion()) persist();
      throw error;
    }
    return chosen.map(({ date: day }) => day).sort();
  };

  const save = async (form: AppointmentFormValues): Promise<void> => {
    if (!form.date || !form.time || !form.client) return;
    const account = getAccountVersion();
    const isSameAccount = () => account === getAccountVersion();
    const slot = { date: form.date, time: form.time, clientId: idOf(form.client), clientName: form.client.label };
    const adjusted = form.total === null ? null : parseCurrency(form.total);
    const values = {
      clientId: slot.clientId,
      employeeId,
      startTime: slot.time,
      serviceIds: form.services.map(({ id }) => String(id)),
      price: sum,
      minutes: duration,
      total: adjusted === sum ? null : adjusted,
      notes: form.notes || null,
    };
    try {
      const targets = await chooseTargets(form, slot);
      if (!targets || !isSameAccount()) return;
      let dates = [slot.date];
      if (targets.series.length > 0) {
        dates = await saveSeries(targets.series, slot, values);
        if (dates.length === 0) return;
      } else {
        const isConfirmed = await confirmSlot(slot);
        if (!isConfirmed || !isSameAccount()) return;
        await appointmentService.save({
          ...values, id: draftId.current, updatedAt: appointment?.updated_at ?? null, date: slot.date,
        });
      }
      if (!isSameAccount()) return;
      useAgendaStore.getState().selectDate(dates[0]);
      useAppointmentStore.getState().refresh();
      askForReminders({ isManual: false });
      const action = appointment ? 'atualizado' : 'salvo';
      toast.success(dates.length > 1 ? `${dates.length} agendamentos ${action}s!` : `Agendamento ${action}!`);
      if (appointment) setIsDone(true);
      else {
        discardDraft();
        router.navigate('/(private)/(tabs)/home');
      }
    } catch (error) {
      if (isSameAccount()) explainError(error);
    }
  };

  const onSubmit = async () => {
    if (isBusy.current) return;
    isBusy.current = true;
    setIsSaving(true);
    Keyboard.dismiss();
    try {
      await methods.handleSubmit(save, () => toast.error('Preencha os campos obrigatórios.'))();
    } finally {
      isBusy.current = false;
      setIsSaving(false);
    }
  };

  const handleNewClient = () => {
    openModal('CLIENT', {
      onClientCreated: (created: Client) =>
        setValue(
          'client',
          { id: created.id, label: created.name, img: created.avatar_url ?? undefined },
          { shouldValidate: true, shouldDirty: true }
        ),
    });
  };

  const until = toIsoDate(repeatUntil);
  const repeatDates =
    repeat && date && until && until <= getLastRepeatDate(date) ? getRepeatDates({ start: date, every: repeat, until }) : [];

  return {
    methods,
    client,
    services,
    employee,
    date,
    time,
    isEditing: Boolean(appointment),
    clientOptions: useMemo<CustomSelectOption[]>(
      () => clients.map(({ id, name, avatar_url }) => ({ id, label: name, img: avatar_url ?? undefined })),
      [clients]
    ),
    serviceOptions,
    employeeOptions: useMemo(() => eligible.map(toEmployeeOption), [eligible]),
    hasNoEmployee: isTeamFresh && services.length > 0 && eligible.length === 0,
    onSelectEmployee: (chosen: CustomSelectOption | CustomSelectOption[] | null) => {
      accepted.current = [];
      isEmployeeChosen.current = true;
      setValue('employee', Array.isArray(chosen) ? null : chosen, { shouldDirty: true, shouldValidate: true });
    },
    onChangeServices,
    removeService: (id: CustomSelectOption['id']) => onChangeServices(services.filter((item) => item.id !== id)),
    duration,
    sum,
    totalText: total ?? formatCurrency(sum),
    isTotalAdjusted: total !== null && (parseCurrency(total) ?? sum) !== sum,
    setTotal: (text: string) => setValue('total', text, { shouldDirty: true }),
    useSum: () => setValue('total', null, { shouldDirty: true }),
    openDateTime,
    repeat,
    repeatSummary:
      repeatDates.length > 1
        ? `${repeatDates.length} atendimentos, o último em ${toBrDate(repeatDates[repeatDates.length - 1])}`
        : null,
    setRepeat: (every: RepeatEvery | null) => {
      setValue('repeat', every, { shouldDirty: true });
      if (every && !getValues('repeatUntil')) {
        setValue('repeatUntil', toBrDate(addMonths(date ?? todayIso(), SUGGESTED_MONTHS)), { shouldDirty: true });
      }
    },
    handleNewClient,
    openNewService: () => openModal('SERVICE'),
    hasLoadError: hasTeamError || hasCompanyError,
    load,
    canSave: isTeamFresh && isCompanyFresh,
    isSaving,
    hasDraft,
    askToClear,
    onSubmit,
    goBack: () => router.back(),
  };
}
