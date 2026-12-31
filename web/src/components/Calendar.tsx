import { ArrowIcon } from './Icons';

interface CalendarDay {
  date: string;
  number: number;
  label: string;
  isFree: boolean;
  isToday: boolean;
  isSelected: boolean;
}

interface CalendarProps {
  title: string;
  blanks: number;
  days: CalendarDay[];
  canGoBack: boolean;
  canGoForward: boolean;
  onBack: () => void;
  onForward: () => void;
  onChoose: (date: string) => void;
}

const WEEKDAYS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

export const Calendar = ({ title, blanks, days, canGoBack, canGoForward, onBack, onForward, onChoose }: CalendarProps) => (
  <div>
    <div className={`month`}>
      <button type="button" aria-label="Mês anterior" disabled={!canGoBack} onClick={onBack}>
        <ArrowIcon to="left" />
      </button>
      <p aria-live="polite">{title}</p>
      <button type="button" aria-label="Próximo mês" disabled={!canGoForward} onClick={onForward}>
        <ArrowIcon to="right" />
      </button>
    </div>
    <div className={`calendar`} role="group" aria-label="Dias">
      {WEEKDAYS.map((name) => (
        <span key={name} aria-hidden="true">
          {name}
        </span>
      ))}
      {Array.from({ length: blanks }, (_, index) => (
        <i key={index} />
      ))}
      {days.map((day) => (
        <button
          key={day.date}
          type="button"
          className={day.isToday ? `is-today` : undefined}
          disabled={!day.isFree}
          aria-pressed={day.isSelected}
          aria-label={day.label}
          onClick={() => onChoose(day.date)}
        >
          {day.number}
        </button>
      ))}
    </div>
  </div>
);
