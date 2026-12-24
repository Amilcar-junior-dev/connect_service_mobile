import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';

dayjs.extend(customParseFormat);

const ISO = 'YYYY-MM-DD';
const BR = 'DD/MM/YYYY';

/** De DD/MM/AAAA para AAAA-MM-DD. Devolve null se a data não existir. */
export function toIsoDate(value: string): string | null {
  const date = dayjs(value, BR, true);
  return date.isValid() ? date.format(ISO) : null;
}

export const toBrDate = (iso: string): string => dayjs(iso, ISO).format(BR);

export const todayIso = (): string => dayjs().format(ISO);
