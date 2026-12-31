import { useCallback, useEffect, useState } from 'react';

import dayjs from 'dayjs';
import { router, useFocusEffect } from 'expo-router';

import { useBookingLink } from '~/hooks/useBookingLink';
import { usePullToRefresh } from '~/hooks/usePullToRefresh';
import { INBOX_LIMIT, InboxEntry } from '~/services/bookingInboxService';
import { isAfter, useBookingInboxStore } from '~/store/useBookingInboxStore';
import { useCompanyStore } from '~/store/useCompanyStore';
import { describeShortDate, STATUS_LABELS, timeAgo } from '~/utils/agenda';
import { openBookingSettings } from '~/utils/openBookingSettings';

function toCard({ kind, at, appointment }: InboxEntry) {
  const { id, client_name, employee_name, services, appointment_date, start_time, status } = appointment;
  const title = kind === 'canceled' ? 'Cancelado pelo cliente' : 'Novo agendamento';
  const day = `${describeShortDate(appointment_date)} às ${start_time}`;
  // O dono pode já ter concluído ou cancelado
  const when = kind === 'created' && status !== 'confirmed' ? `${day} · ${STATUS_LABELS[status]}` : day;
  const details = [services.map(({ name }) => name).join(', '), employee_name].filter(Boolean).join(' · ');
  const ago = timeAgo(at, dayjs());
  return {
    id,
    title,
    isCanceled: kind === 'canceled',
    clientName: client_name,
    details,
    when,
    ago,
    label: [`${title} de ${client_name}`, details, when, ago].join(', '),
    open: () => router.navigate({ pathname: '/booking/[id]', params: { id } }),
  };
}

export function useBookingInboxViewModel() {
  const { entries, seenAt, isFresh, isLoading, hasLoadError, fetchInbox } = useBookingInboxStore();
  const company = useCompanyStore((state) => state.company);
  const isCompanyCurrent = useCompanyStore((state) => state.isFresh && !state.isLoading);
  const fetchCompany = useCompanyStore((state) => state.fetchCompany);
  const { share } = useBookingLink();
  const [isFocused, setIsFocused] = useState(false);
  // O destaque vale para o que era novo ao abrir a tela, mesmo depois de marcado como visto
  const [opened, setOpened] = useState<{ seenAt: string | null } | null>(null);
  const highlightAfter = opened ? opened.seenAt : seenAt;

  // A página pode ter sido ligada ou desligada em outro celular
  const refresh = useCallback(() => Promise.all([fetchInbox(), fetchCompany()]), [fetchCompany, fetchInbox]);
  const { isRefreshing, onRefresh } = usePullToRefresh(refresh);

  // Busca também ao voltar dos detalhes, onde o agendamento pode ter mudado
  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      refresh();
      return () => setIsFocused(false);
    }, [refresh])
  );

  // Só marca o que está na frente do dono, e com dados atuais
  useEffect(() => {
    const inbox = useBookingInboxStore.getState();
    if (!isFocused || !inbox.isFresh || inbox.isLoading) return;
    setOpened((current) => current ?? { seenAt: inbox.seenAt });
    inbox.markSeen();
  }, [isFocused, isFresh, isLoading, entries]);

  const isEmpty = entries.length === 0;
  return {
    cards: entries.map((entry) => ({ ...toCard(entry), isNew: isAfter(entry.at, highlightAfter) })),
    isRefreshing,
    onRefresh,
    // Sem ter buscado nenhuma vez, não dá para dizer que não há avisos
    isFirstLoad: isEmpty && !isFresh && !hasLoadError,
    isEmpty: isEmpty && isFresh,
    errorMessage: hasLoadError
      ? isEmpty
        ? 'Não foi possível carregar os avisos.'
        : 'Não foi possível atualizar. Estes são os últimos avisos salvos.'
      : null,
    refresh,
    // Sem saber a situação atual da página, não oferece nem compartilhar nem ligar
    isPageOnline: isCompanyCurrent ? company?.booking_page_enabled === true : null,
    isFull: entries.length >= INBOX_LIMIT,
    share: () => share(),
    openSettings: openBookingSettings,
    goBack: () => router.back(),
  };
}
