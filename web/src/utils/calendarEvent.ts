import type { Booking } from '~/models/page.model';

import { brasiliaInstant } from './date';
import { joinNames } from './format';
import { fullAddress } from './links';

const stamp = (date: Date): string => date.toISOString().replace(/[-:]|\.\d{3}/g, '');
const escapeText = (text: string): string => text.replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');

/** O formato pede linhas de até 75 bytes; a continuação começa com espaço. */
const fold = (line: string): string => {
  const encoder = new TextEncoder();
  const lines = [''];
  let size = 0;
  Array.from(line).forEach((char) => {
    const bytes = encoder.encode(char).length;
    if (size + bytes > 74) {
      lines.push(' ');
      size = 1;
    }
    lines[lines.length - 1] += char;
    size += bytes;
  });
  return lines.join('\r\n');
};

/** Sem o link do agendamento: agendas são compartilhadas, e quem tem o link pode cancelar. */
const eventOf = (booking: Booking) => ({
  title: `${joinNames(booking.services.map((service) => service.name))} - ${booking.company.name}`,
  location: fullAddress(booking.company),
  start: stamp(brasiliaInstant(booking.date, booking.start)),
  end: stamp(brasiliaInstant(booking.date, booking.end)),
});

export function googleCalendarUrl(booking: Booking): string {
  const event = eventOf(booking);
  const params = new URLSearchParams({ action: 'TEMPLATE', text: event.title, dates: `${event.start}/${event.end}` });
  if (event.location) params.set('location', event.location);
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function calendarFile(booking: Booking, now: Date = new Date()): string {
  const event = eventOf(booking);
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Connect Service//Agendamento//PT-BR',
    'BEGIN:VEVENT',
    `UID:${event.start}-${encodeURIComponent(booking.company.name)}@connect-service`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${event.start}`,
    `DTEND:${event.end}`,
    `SUMMARY:${escapeText(event.title)}`,
    ...(event.location ? [`LOCATION:${escapeText(event.location)}`] : []),
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].map(fold).join('\r\n');
}
