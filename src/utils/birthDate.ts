interface DateParts {
  day: number;
  month: number;
  year: number;
}

function parse(value?: string | null): DateParts | null {
  const match = (value ?? '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return null;
  const [day, month, year] = match.slice(1).map(Number);
  const date = new Date(year, month - 1, day);
  const exists = date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
  return exists && year >= 1900 ? { day, month, year } : null;
}

/** Idade em anos para uma data DD/MM/AAAA. Devolve null se a data for inválida ou futura. */
export function calculateAge(value?: string | null, today: Date = new Date()): number | null {
  const birth = parse(value);
  if (!birth) return null;
  const birthday = new Date(birth.year, birth.month - 1, birth.day);
  if (birthday > today) return null;
  const month = today.getMonth() + 1;
  const hadBirthday = month > birth.month || (month === birth.month && today.getDate() >= birth.day);
  return today.getFullYear() - birth.year - (hadBirthday ? 0 : 1);
}

export function isValidBirthDate(value?: string | null, today: Date = new Date()): boolean {
  return calculateAge(value, today) !== null;
}
