import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Keyboard } from 'react-native';

import { useFutureAppointments } from '~/components/futureAppointments/useFutureAppointments';
import { useAppForm } from '~/hooks/useAppForm';
import { ScheduleBlock } from '~/models/company.model';
import { scheduleBlockService } from '~/services/scheduleBlockService';
import { getAccountVersion } from '~/store/accountVersion';
import { useCompanyStore } from '~/store/useCompanyStore';
import { useEmployeeStore } from '~/store/useEmployeeStore';
import { toast } from '~/store/useToastStore';
import { isInBlock } from '~/utils/affected';
import { toBrDate, todayIso, toIsoDate } from '~/utils/localDate';
import { formatTime, Time } from '~/utils/workingHours';

import { BlockForm, BlockSchema } from './blocksSection.schema';

const EMPTY: BlockForm = {
  startDate: '',
  endDate: '',
  isAllDay: true,
  startTime: '12:00',
  endTime: '14:00',
  reason: '',
};

/** Ex.: "10/01/2027 a 15/01/2027, das 09:00 às 12:00" */
export function describeBlock({ start_date, end_date, start_time, end_time }: ScheduleBlock): string {
  const days = start_date === end_date ? toBrDate(start_date) : `${toBrDate(start_date)} a ${toBrDate(end_date)}`;
  if (!start_time || !end_time) return `${days}, dia inteiro`;
  return `${days}, das ${start_time.slice(0, 5)} às ${end_time.slice(0, 5)}`;
}

const byStart = (a: ScheduleBlock, b: ScheduleBlock) => a.start_date.localeCompare(b.start_date);

/** Sem profissional, trata das folgas da empresa toda. */
export function useBlocksSectionViewModel(employeeId?: string) {
  const [blocks, setBlocks] = useState<ScheduleBlock[]>([]);
  const [status, setStatus] = useState<'loading' | 'error' | 'ready'>('loading');
  const [isBusy, setIsBusy] = useState(false);
  const [timeField, setTimeField] = useState<'startTime' | 'endTime' | null>(null);
  const busy = useRef(false);
  const methods = useAppForm({ schema: BlockSchema, mode: 'onSubmit', defaultValues: EMPTY });
  const { reset, setValue, trigger, watch } = methods;
  const { isSubmitted } = methods.formState;
  const isCompanyFresh = useCompanyStore((state) => state.isFresh);
  const isTeamFresh = useEmployeeStore((state) => state.isFresh);
  const affected = useFutureAppointments({ employeeId });
  // Folga a que a lista de afetados se refere
  const affectedBlockId = useRef<string | null>(null);
  const canSave = isCompanyFresh && (!employeeId || isTeamFresh);

  const load = useCallback(async () => {
    const account = getAccountVersion();
    setStatus('loading');
    try {
      const loaded = await scheduleBlockService.fetchBlocks(todayIso(), employeeId);
      if (account !== getAccountVersion()) return;
      setBlocks(loaded);
      setStatus('ready');
    } catch {
      if (account === getAccountVersion()) setStatus('error');
    }
  }, [employeeId]);

  useEffect(() => {
    load();
  }, [load]);

  /** Uma operação por vez. Só aplica o resultado se a conta ainda for a mesma. */
  const run = async (options: { request: () => Promise<() => void>; success: string; failure: string }) => {
    // Lido na hora: um alerta aberto pode responder depois de os dados ficarem desatualizados
    const isFresh = useCompanyStore.getState().isFresh && (!employeeId || useEmployeeStore.getState().isFresh);
    if (busy.current || !isFresh) return;
    const account = getAccountVersion();
    busy.current = true;
    setIsBusy(true);
    try {
      const apply = await options.request();
      if (account !== getAccountVersion()) return;
      apply();
      toast.success(options.success);
    } catch {
      if (account === getAccountVersion()) toast.error(options.failure);
    } finally {
      busy.current = false;
      setIsBusy(false);
    }
  };

  const onCreate = methods.handleSubmit(async (form) => {
    Keyboard.dismiss();
    const start = toIsoDate(form.startDate);
    if (!start) return;
    await run({
      request: async () => {
        const created = await scheduleBlockService.createBlock(
          {
            start_date: start,
            end_date: toIsoDate(form.endDate) ?? start,
            start_time: form.isAllDay ? null : form.startTime,
            end_time: form.isAllDay ? null : form.endTime,
            reason: form.reason || null,
          },
          employeeId
        );
        return () => {
          setBlocks((current) => [...current, created].sort(byStart));
          reset(EMPTY);
          affectedBlockId.current = created.id;
          affected.show((appointments) => appointments.filter((item) => isInBlock(item, created)));
        };
      },
      success: 'Folga adicionada!',
      failure: 'Não foi possível adicionar a folga. Tente novamente.',
    });
  });

  const onDelete = (block: ScheduleBlock) => {
    const account = getAccountVersion();
    Alert.alert('Excluir folga?', describeBlock(block), [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: () => {
          if (account !== getAccountVersion()) return undefined;
          return run({
            request: async () => {
              await scheduleBlockService.deleteBlock(block.id);
              return () => {
                setBlocks((current) => current.filter(({ id }) => id !== block.id));
                if (affectedBlockId.current === block.id) affected.hide();
              };
            },
            success: 'Folga excluída!',
            failure: 'Não foi possível excluir a folga. Tente novamente.',
          });
        },
      },
    ]);
  };

  const startDate = watch('startDate');
  const isAllDay = watch('isAllDay');
  const startTime = watch('startTime');
  const endTime = watch('endTime');

  // O erro fica no campo final, mas corrigir o inicial também precisa limpá-lo
  useEffect(() => {
    if (isSubmitted) trigger(['endDate', 'endTime']);
  }, [startDate, isAllDay, startTime, endTime, isSubmitted, trigger]);

  const [hours, minutes] = (timeField === 'endTime' ? endTime : startTime).split(':').map(Number);

  return {
    blocks,
    status,
    load,
    methods,
    isAllDay,
    startTime,
    endTime,
    timeError: methods.formState.errors.endTime?.message,
    setIsAllDay: (value: boolean) => setValue('isAllDay', value, { shouldDirty: true }),
    timeField,
    pickerTime: { hours, minutes },
    openPicker: setTimeField,
    closePicker: () => setTimeField(null),
    pickTime: (time: Time) => {
      if (timeField) setValue(timeField, formatTime(time.hours, time.minutes), { shouldDirty: true });
    },
    affected,
    onCreate,
    onDelete,
    isBusy,
    canSave,
    canCreate: canSave && status === 'ready',
    isDirty: methods.formState.isDirty,
  };
}
