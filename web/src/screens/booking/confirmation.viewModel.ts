import { useState } from 'react';

import { copyText, downloadFile } from '~/platform/device';
import { savedSummary } from '~/utils/bookingSummary';
import { calendarFile, googleCalendarUrl } from '~/utils/calendarEvent';
import { capitalize, isOutsideBrasilia, longDate } from '~/utils/date';

import type { Confirmed } from './bookingFlow.viewModel';

export function useConfirmationViewModel({ booking, url, name, notice }: Confirmed) {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'manual'>('idle');
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const firstName = name.trim().split(/\s+/)[0];

  return {
    title: firstName ? `Tudo certo, ${firstName}!` : 'Tudo certo!',
    when: `${capitalize(longDate(booking.date))}, às ${booking.start}`,
    hasOtherTimeZone: isOutsideBrasilia(),
    notice,
    summary: savedSummary(booking),
    url,
    copyState,
    copyLink: async () => setCopyState((await copyText(url)) ? 'copied' : 'manual'),
    isCalendarOpen,
    toggleCalendar: () => setIsCalendarOpen((current) => !current),
    googleUrl: googleCalendarUrl(booking),
    downloadCalendar: () =>
      downloadFile({ name: 'agendamento.ics', type: 'text/calendar;charset=utf-8', content: calendarFile(booking) }),
  };
}
