import { SeriesItem } from '~/models/appointment.model';
import { loadSchedules } from '~/store/loadDaySchedule';
import { checkSlot, findClientOverlap, toMinutes } from '~/utils/availability';
import { askChoice, askConfirmation, showNotice } from '~/utils/confirm';
import { toBrDate, todayIso } from '~/utils/localDate';

const SHOWN = 6;

export interface SeriesTarget extends SeriesItem {
  /** Minutos: serviços mantidos usam a duração do dia em que foram marcados. */
  duration: number;
  /** Já está neste dia, hora, duração e profissional: não há o que conferir. */
  isSameSlot: boolean;
}

interface ResolveOptions {
  targets: SeriesTarget[];
  /** Agendamento aberto na tela: não pode ser pulado. */
  mainId: string | null;
  employeeId: string;
  clientId: string;
  clientName: string;
  startTime: string;
  /** Avisos que o dono já confirmou, da data escolhida. */
  accepted: { date: string; warnings: string[] };
}

interface Issue {
  target: SeriesTarget;
  text: string;
}

const describe = (issues: Issue[]): string => {
  const lines = issues.slice(0, SHOWN).map(({ target, text }) => `${toBrDate(target.date)}: ${text}`);
  return [...lines, ...(issues.length > SHOWN ? [`E mais ${issues.length - SHOWN}.`] : [])].join('\n');
};
const countDates = (count: number): string => (count === 1 ? '1 data' : `${count} datas`);

/** Mostra as datas com problema antes de gravar. Devolve as que serão gravadas, ou nulo se o dono desistir. */
export async function resolveSeries(options: ResolveOptions): Promise<SeriesTarget[] | null> {
  const { targets, mainId, employeeId, clientId, clientName, startTime, accepted } = options;
  const start = toMinutes(startTime);
  const today = todayIso();
  const scheduleOf = await loadSchedules(targets.map(({ date }) => date), employeeId);

  for (const { date, duration, isSameSlot } of targets) {
    if (isSameSlot) continue;
    // Dia que já passou ou atendimento que vira a noite: nenhuma data resolve
    const { blocker } = checkSlot({ date, start, duration, schedule: { ...scheduleOf(date), appointments: [] }, today });
    if (!blocker) continue;
    showNotice('Horário indisponível', blocker);
    return null;
  }

  let chosen = targets;
  for (;;) {
    // Quem foi pulado continua no lugar antigo, e volta a contar como ocupado
    const moving = new Set(chosen.map(({ id }) => id));
    const busy: Issue[] = [];
    const warned: Issue[] = [];
    for (const [index, target] of chosen.entries()) {
      if (target.isSameSlot) continue;
      const { duration } = target;
      // Dois da repetição no mesmo dia, depois de um deles ter mudado sozinho: só um pode ficar com o horário
      const hasTwin =
        chosen.some((other, position) =>
          other.id !== target.id && other.date === target.date &&
          (other.isSameSlot || other.id === mainId || (target.id !== mainId && position < index))
        );
      if (hasTwin) {
        busy.push({ target, text: 'Outro desta repetição já fica neste horário.' });
        continue;
      }
      const day = scheduleOf(target.date);
      const schedule = { ...day, appointments: day.appointments.filter(({ id }) => !moving.has(id)) };
      const { blocker, warnings } = checkSlot({ date: target.date, start, duration, schedule, today });
      if (blocker) {
        busy.push({ target, text: blocker.split('\n')[0] });
        continue;
      }
      const other = findClientOverlap({
        appointments: schedule.appointments.filter((item) => item.employee_id !== employeeId), clientId, start, duration,
      });
      const pending = [
        ...warnings.filter((warning) => target.date !== accepted.date || !accepted.warnings.includes(warning)),
        ...(other ? [`${clientName} já tem atendimento com ${other.employee_name}, às ${other.start_time}.`] : []),
      ];
      if (pending.length > 0) warned.push({ target, text: pending.join(' ') });
    }

    const issues = busy.length > 0 ? busy : warned;
    if (issues.length === 0) return chosen;
    const problems = new Set(issues.map(({ target }) => target.id));
    const rest = chosen.filter(({ id }) => !problems.has(id));
    const canSkip = rest.length > 0 && !(mainId && problems.has(mainId));

    if (busy.length > 0) {
      if (!canSkip) {
        showNotice('Horário ocupado', `${describe(busy)}\nEscolha outro horário.`);
        return null;
      }
      const isSkipping = await askConfirmation({
        title: `${countDates(busy.length)} com horário ocupado`,
        message: describe(busy),
        confirm: busy.length === 1 ? 'Pular essa data' : 'Pular essas datas',
        cancel: 'Trocar o horário',
      });
      if (!isSkipping) return null;
      chosen = rest;
      continue;
    }

    const answer = await askChoice({
      title: `${countDates(warned.length)} com aviso`,
      message: describe(warned),
      options: [
        { value: 'keep', label: 'Marcar mesmo assim' },
        ...(canSkip
          ? [{ value: 'skip' as const, label: warned.length === 1 ? 'Pular essa data' : 'Pular essas datas' }]
          : []),
      ],
    });
    if (!answer) return null;
    if (answer === 'keep') return chosen;
    chosen = rest;
  }
}
