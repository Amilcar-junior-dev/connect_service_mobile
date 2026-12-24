import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Modalize } from 'react-native-modalize';

import { getAccountVersion } from '~/store/accountVersion';
import { loadDaySchedule } from '~/store/loadDaySchedule';
import { useModalStore } from '~/store/useModalStore';
import { checkSlot, DaySchedule, getDaySlots, toMinutes } from '~/utils/availability';
import { askConfirmation, showNotice } from '~/utils/confirm';
import { todayIso } from '~/utils/localDate';
import { formatTime, Time } from '~/utils/workingHours';

export interface ModalSelectDateTimeData {
  employeeId: string;
  employeeName: string;
  /** Minutos. */
  duration: number;
  date: string | null;
  time: string | null;
  /** Agendamento em edição. */
  ignoreId?: string;
  /** warnings: avisos que o dono confirmou. */
  onSelect: (choice: { date: string; time: string; warnings: string[] }) => void;
}

export function useModalSelectDateTimeViewModel(data: ModalSelectDateTimeData) {
  const { employeeId, duration, ignoreId, onSelect } = data;
  const modalRef = useRef<Modalize>(null);
  const closeModal = useModalStore((state) => state.closeModal);
  const today = todayIso();
  const [selectedDate, setSelectedDate] = useState(data.date && data.date >= today ? data.date : today);
  const [choice, setChoice] = useState<{ time: string; warnings: string[] } | null>(
    data.time && data.date === selectedDate ? { time: data.time, warnings: [] } : null
  );
  const [loaded, setLoaded] = useState<{ date: string; schedule: DaySchedule } | null>(null);
  const [hasLoadError, setHasLoadError] = useState(false);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const lastLoad = useRef(0);

  useEffect(() => {
    modalRef.current?.open();
  }, []);

  const load = useCallback(async () => {
    const account = getAccountVersion();
    const current = ++lastLoad.current;
    const isCurrent = () => current === lastLoad.current && account === getAccountVersion();
    setHasLoadError(false);
    try {
      const schedule = await loadDaySchedule({ date: selectedDate, employeeId, ignoreId });
      if (isCurrent()) setLoaded({ date: selectedDate, schedule });
    } catch {
      if (isCurrent()) setHasLoadError(true);
    }
  }, [selectedDate, employeeId, ignoreId]);

  useEffect(() => {
    load();
    return () => {
      lastLoad.current += 1;
    };
  }, [load]);

  // Enquanto o dia novo carrega, os horários do anterior não podem aparecer
  const schedule = loaded?.date === selectedDate ? loaded.schedule : null;
  const slots = useMemo(
    () => (schedule ? getDaySlots({ date: selectedDate, duration, schedule, today }) : []),
    [schedule, selectedDate, duration, today]
  );

  const pick = async (time: string) => {
    if (!schedule) return;
    const { blocker, warnings } = checkSlot({ date: selectedDate, start: toMinutes(time), duration, schedule, today });
    if (blocker) {
      showNotice('Horário indisponível', blocker);
      return;
    }
    if (warnings.length > 0) {
      const isAccepted = await askConfirmation({
        title: `Marcar às ${time}?`,
        message: warnings.join('\n'),
        confirm: 'Marcar mesmo assim',
      });
      if (!isAccepted) return;
    }
    setChoice({ time, warnings });
  };

  const [hours, minutes] = (choice?.time ?? slots[0]?.time ?? '09:00').split(':').map(Number);

  return {
    modalRef,
    today,
    selectedDate,
    selectedTime: choice?.time ?? null,
    slots,
    isLoading: !schedule && !hasLoadError,
    hasLoadError: hasLoadError && !schedule,
    isClosedDay: schedule !== null && !schedule.hours.active,
    load,
    // Dia que já passou não pode ser marcado
    handleDayPress: (date: string) => {
      if (date < today || date === selectedDate) return;
      setSelectedDate(date);
      setChoice(null);
    },
    pick,
    isPickerOpen,
    openPicker: () => setIsPickerOpen(true),
    closePicker: () => setIsPickerOpen(false),
    pickerTime: { hours, minutes },
    pickOther: (time: Time) => {
      // Dois avisos seguidos: espera a janela da hora fechar, senão o iPhone engole o alerta
      setTimeout(() => pick(formatTime(time.hours, time.minutes)), 400);
    },
    canConfirm: Boolean(choice && schedule),
    handleConfirm: () => {
      if (!choice || !schedule) return;
      // A hora que já veio escolhida pode ter ficado ocupada, ou os serviços podem durar mais agora
      const { blocker } = checkSlot({ date: selectedDate, start: toMinutes(choice.time), duration, schedule, today });
      if (blocker) {
        showNotice('Horário indisponível', blocker);
        setChoice(null);
        return;
      }
      onSelect({ date: selectedDate, ...choice });
      modalRef.current?.close();
    },
    handleClose: () => modalRef.current?.close(),
    closeModal,
  };
}
