import { useCallback, useEffect, useRef, useState } from 'react';

import type { Booking } from '~/models/page.model';
import { hideFromSearch, scrollToTop, setPageTitle } from '~/platform/device';
import { pageService } from '~/services/page.service';
import { isBookingCode } from '~/utils/bookingCode';
import { savedSummary } from '~/utils/bookingSummary';
import { isOutsideBrasilia, longMoment } from '~/utils/date';
import { companyLinks, safeImage } from '~/utils/links';
import { themeFrom } from '~/utils/theme';

type Status = 'loading' | 'failed' | 'notFound' | 'ready';
type Situation = 'open' | 'late' | 'canceled' | 'past';

const situationOf = (booking: Booking): Situation => {
  if (booking.status !== 'active') return booking.status;
  return booking.can_cancel ? 'open' : 'late';
};

const TITLES: Record<Situation, string> = {
  open: 'Seu agendamento',
  late: 'Seu agendamento',
  canceled: 'Agendamento cancelado',
  past: 'Este agendamento já passou',
};

export function useManageViewModel(code: string) {
  const [status, setStatus] = useState<Status>('loading');
  const [booking, setBooking] = useState<Booking | null>(null);
  const [isAsking, setIsAsking] = useState(false);
  const [isCanceling, setIsCanceling] = useState(false);
  const [error, setError] = useState<{ text: string } | null>(null);
  const [hasKept, setHasKept] = useState(false);
  const [hasChanged, setHasChanged] = useState(false);
  const loadId = useRef(0);
  const canceling = useRef(false);

  const load = useCallback(async () => {
    const id = ++loadId.current;
    if (!isBookingCode(code)) {
      setStatus('notFound');
      return;
    }
    setStatus('loading');
    try {
      const result = await pageService.booking(code);
      if (id !== loadId.current) return;
      if (!result.ok) {
        setStatus('notFound');
        return;
      }
      setPageTitle(`Agendamento - ${result.booking.company.name}`);
      setBooking(result.booking);
      setStatus('ready');
    } catch {
      if (id === loadId.current) setStatus('failed');
    }
  }, [code]);

  useEffect(() => {
    void load();
    return () => {
      loadId.current += 1;
    };
  }, [load]);

  useEffect(() => hideFromSearch(), []);

  const cancel = async () => {
    if (canceling.current) return;
    canceling.current = true;
    setIsCanceling(true);
    setError(null);
    try {
      const result = await pageService.cancel(code);
      if (!result.ok && result.reason === 'not_found') {
        setStatus('notFound');
        return;
      }
      // Fora do prazo ou já passou: a recusa traz a situação atual
      setBooking(result.booking);
      setIsAsking(false);
      setHasChanged(true);
      scrollToTop();
    } catch {
      setError({ text: 'Sem resposta. Verifique a internet e tente de novo.' });
    } finally {
      canceling.current = false;
      setIsCanceling(false);
    }
  };

  const situation = booking ? situationOf(booking) : null;
  const slug = booking?.company.slug;

  return {
    status,
    company: booking?.company ?? null,
    cover: safeImage(booking?.company.cover_url),
    theme: themeFrom(booking?.company.primary_color),
    links: booking ? companyLinks(booking.company) : null,
    situation,
    title: situation ? TITLES[situation] : '',
    subtitle: booking && situation && ['open', 'late'].includes(situation) ? `Confirmado em ${booking.company.name}.` : booking?.company.name ?? '',
    summary: booking ? savedSummary(booking) : null,
    hasOtherTimeZone: isOutsideBrasilia(),
    cancelText: booking ? `Dá para cancelar até ${longMoment(booking.cancel_until)}.` : '',
    /** Página ainda ligada: dá para marcar de novo. */
    newBookingUrl: slug && (situation === 'canceled' || situation === 'past') ? `/${encodeURIComponent(slug)}` : null,
    isAsking,
    isCanceling,
    error,
    hasChanged,
    askCancel: () => setIsAsking(true),
    hasKept,
    keep: () => {
      if (canceling.current) return;
      setHasKept(true);
      setIsAsking(false);
      setError(null);
    },
    cancel: () => void cancel(),
    retry: () => void load(),
  };
}
