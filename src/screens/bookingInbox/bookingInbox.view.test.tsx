import { Share } from 'react-native';

import { router } from 'expo-router';

import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { Appointment } from '~/models/appointment.model';
import { Company } from '~/models/company.model';
import { bookingInboxService, InboxEntry } from '~/services/bookingInboxService';
import { useBookingInboxStore } from '~/store/useBookingInboxStore';
import { useCompanyStore } from '~/store/useCompanyStore';
import { companyService } from '~/services/companyService';
import { booking } from '~/utils/testing/appointmentFixtures';
import { renderWithProviders } from '~/utils/testing/renderWithProviders';

import { BookingInboxScreen } from './bookingInbox.view';

jest.mock('~/services/bookingInboxService', () => ({ INBOX_LIMIT: 50, bookingInboxService: { fetchInbox: jest.fn(), markSeen: jest.fn() } }));

jest.mock('~/services/companyService', () => ({ companyService: { getCompanyByOwner: jest.fn() } }));

const service = jest.mocked(bookingInboxService);
const entry = (id: string, at: string, extra: Partial<Appointment> = {}, kind: InboxEntry['kind'] = 'created'): InboxEntry => ({
  kind, at, appointment: { ...booking, id, source: 'link', ...extra },
});
const ana = entry('a1', '2027-01-04T09:00:00+00:00');
const carla = entry('a2', '2027-01-03T09:00:00+00:00', { client_name: 'Carla', status: 'canceled' }, 'canceled');
const old = entry('a3', '2027-01-01T09:00:00+00:00', { client_name: 'João', status: 'completed' });
const seenAt = '2027-01-02T00:00:00+00:00';
const setCompany = (booking_page_enabled: boolean) =>
  jest.mocked(companyService.getCompanyByOwner).mockResolvedValue({ slug: 'studio-ana', booking_page_enabled } as never);
const newLabels = () => screen.queryAllByText('Novo').length;

beforeEach(() => {
  process.env.EXPO_PUBLIC_BOOKING_URL = 'https://site.teste';
  useBookingInboxStore.getState().clearInbox();
  useCompanyStore.getState().clearCompany();
  setCompany(true);
  jest.spyOn(Share, 'share').mockResolvedValue({ action: 'dismissedAction' });
  service.fetchInbox.mockResolvedValue({ entries: [ana, carla, old], seenAt });
  service.markSeen.mockResolvedValue(undefined);
});

it('[TDD-10] mostra novos e cancelados com a situação atual, e abre os detalhes', async () => {
  await renderWithProviders(<BookingInboxScreen />);
  expect(await screen.findByText('Ana')).toBeTruthy();
  expect(screen.getAllByText('Novo agendamento')).toHaveLength(2);
  expect(screen.getByText('Cancelado pelo cliente')).toBeTruthy();
  expect(screen.getAllByText('Corte · Bruno')).toHaveLength(3);
  expect(screen.getAllByText('Ter, 5 jan às 10:00')).toHaveLength(2);
  // O que mudou depois da chegada aparece junto do horário
  expect(screen.getByText('Ter, 5 jan às 10:00 · Concluído')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText(/^Novo agendamento de Ana/));
  expect(router.navigate).toHaveBeenCalledWith({ pathname: '/booking/[id]', params: { id: 'a1' } });
});

it('[TDD-34] marca até o mais novo mostrado, e o destaque continua com a tela aberta', async () => {
  await renderWithProviders(<BookingInboxScreen />);
  await waitFor(() => expect(service.markSeen).toHaveBeenCalledWith(ana.at));
  await waitFor(() => expect(useBookingInboxStore.getState().seenAt).toBe(ana.at));
  expect(newLabels()).toBe(2);
});

it('[TDD-34] sem internet, mostra os últimos e não marca', async () => {
  useBookingInboxStore.setState({ entries: [ana], seenAt });
  service.fetchInbox.mockRejectedValueOnce(new Error('sem rede'));
  await renderWithProviders(<BookingInboxScreen />);
  expect(await screen.findByText('Tentar novamente')).toBeTruthy();
  expect(screen.getByText('Ana')).toBeTruthy();
  expect(service.markSeen).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText('Tentar novamente'));
  await waitFor(() => expect(service.markSeen).toHaveBeenCalledWith(ana.at));
});

it('[TDD-34] não marca antes de a busca desta abertura terminar', async () => {
  let finish: (value: { entries: InboxEntry[]; seenAt: string }) => void = () => undefined;
  useBookingInboxStore.setState({ entries: [carla], seenAt, isFresh: true });
  service.fetchInbox.mockReturnValue(new Promise((resolve) => (finish = resolve)));
  await renderWithProviders(<BookingInboxScreen />);
  expect(service.markSeen).not.toHaveBeenCalled();
  await act(async () => finish({ entries: [ana, carla], seenAt }));
  expect(service.markSeen.mock.calls).toEqual([[ana.at]]);
});

it('[TDD-34] visto em outro celular não fica destacado aqui', async () => {
  useBookingInboxStore.setState({ entries: [ana], seenAt: null });
  service.fetchInbox.mockResolvedValue({ entries: [ana], seenAt: ana.at });
  await renderWithProviders(<BookingInboxScreen />);
  await waitFor(() => expect(useBookingInboxStore.getState().isFresh).toBe(true));
  expect(newLabels()).toBe(0);
  expect(service.markSeen).not.toHaveBeenCalled();
});

it('[TDD-10] sem avisos e com a página ligada, oferece compartilhar', async () => {
  service.fetchInbox.mockResolvedValue({ entries: [], seenAt: null });
  await renderWithProviders(<BookingInboxScreen />);
  expect(await screen.findByText('Compartilhe o link com seus clientes.')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Compartilhar o link'));
  expect(Share.share).toHaveBeenCalledWith({ message: 'https://site.teste/studio-ana' });
});

it('[TDD-10] sem avisos e com a página desligada, leva até a seção', async () => {
  setCompany(false);
  service.fetchInbox.mockResolvedValue({ entries: [], seenAt: null });
  await renderWithProviders(<BookingInboxScreen />);
  expect(await screen.findByText('Ligue a página para receber agendamentos pelo link.')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Abrir Agendamento pelo link'));
  // navigate empilharia outra cópia das abas sobre os avisos
  expect(router.navigate).not.toHaveBeenCalled();
  expect(router.dismissTo).toHaveBeenCalledWith(
    expect.objectContaining({ pathname: '/(private)/(tabs)/more', params: expect.objectContaining({ section: 'link' }) })
  );
});

it('[TDD-10] primeira falha não diz que não há avisos', async () => {
  service.fetchInbox.mockRejectedValue(new Error('sem rede'));
  await renderWithProviders(<BookingInboxScreen />);
  expect(await screen.findByText('Não foi possível carregar os avisos.')).toBeTruthy();
  expect(screen.queryByText('Nada por aqui ainda')).toBeNull();
});

it.each([
  [undefined, true, 'Compartilhe o link com seus clientes.'],
  [true, false, 'Ligue a página para receber agendamentos pelo link.'],
])('[TDD-10] página mudou em outro celular (aqui %s, no banco %s): vale o banco', async (cached, current, text) => {
  useCompanyStore.setState({ company: { slug: 'studio-ana', booking_page_enabled: cached } as Company, isFresh: true });
  setCompany(current);
  service.fetchInbox.mockResolvedValue({ entries: [], seenAt: null });
  await renderWithProviders(<BookingInboxScreen />);
  expect(await screen.findByText(text)).toBeTruthy();
});

it('[TDD-10] sem saber se a página está ligada, não oferece nada', async () => {
  useCompanyStore.setState({ company: { slug: 'studio-ana', booking_page_enabled: true } as Company, isFresh: true });
  jest.mocked(companyService.getCompanyByOwner).mockRejectedValue(new Error('sem rede'));
  service.fetchInbox.mockResolvedValue({ entries: [], seenAt: null });
  await renderWithProviders(<BookingInboxScreen />);
  expect(await screen.findByText('Nada por aqui ainda')).toBeTruthy();
  await waitFor(() => expect(useCompanyStore.getState().hasLoadError).toBe(true));
  expect(screen.queryByLabelText('Compartilhar o link')).toBeNull();
  expect(screen.queryByLabelText('Abrir Agendamento pelo link')).toBeNull();
});

it.each([['canceled', 'Cancelado'], ['no_show', 'Não compareceu']] as const)(
  '[TDD-10] novo que o dono já mudou para %s mostra a situação, também no leitor de tela', async (status, text) => {
    service.fetchInbox.mockResolvedValue({ entries: [entry('a1', ana.at, { status })], seenAt });
    await renderWithProviders(<BookingInboxScreen />);
    expect(await screen.findByText(`Ter, 5 jan às 10:00 · ${text}`)).toBeTruthy();
    expect(screen.getByLabelText(new RegExp(`^Novo agendamento de Ana, Corte · Bruno, Ter, 5 jan às 10:00 · ${text}, .+, novo$`))).toBeTruthy();
  }
);

it('[TDD-10] com a lista no limite, avisa que há mais na agenda', async () => {
  const many = Array.from({ length: 50 }, (_item, index) => entry(`n${index}`, ana.at));
  service.fetchInbox.mockResolvedValue({ entries: many, seenAt });
  await renderWithProviders(<BookingInboxScreen />);
  expect(await screen.findByText('Mostrando os 50 mais recentes. Os outros estão na agenda.')).toBeTruthy();
});

it('[TDD-34] aviso que chega com outra tela por cima só é marcado quando o dono volta', async () => {
  let blur: (() => void) | void = undefined;
  let focus: () => (() => void) | void = () => undefined;
  const useFocus = jest.spyOn(jest.requireMock('expo-router'), 'useFocusEffect').mockImplementation(((effect: typeof focus) => {
    focus = effect;
    jest.requireActual('react').useEffect(() => {
      blur = effect();
    }, [effect]);
  }) as never);
  await renderWithProviders(<BookingInboxScreen />);
  await waitFor(() => expect(service.markSeen).toHaveBeenCalledWith(ana.at));
  await act(async () => blur?.());
  const bia = entry('a9', '2027-01-05T09:00:00+00:00', { client_name: 'Bia' });
  service.fetchInbox.mockResolvedValue({ entries: [bia, ana], seenAt: ana.at });
  // O app volta do fundo com os detalhes abertos, e a Home busca
  await act(async () => useBookingInboxStore.getState().fetchInbox());
  expect(service.markSeen).not.toHaveBeenCalledWith(bia.at);
  await act(async () => {
    focus();
  });
  await waitFor(() => expect(service.markSeen).toHaveBeenCalledWith(bia.at));
  useFocus.mockRestore();
});

it('[TDD-10] "Tentar novamente" também confere se a página está ligada', async () => {
  jest.mocked(companyService.getCompanyByOwner).mockRejectedValueOnce(new Error('sem rede'));
  service.fetchInbox.mockRejectedValueOnce(new Error('sem rede'));
  await renderWithProviders(<BookingInboxScreen />);
  const retry = await screen.findByText('Tentar novamente');
  service.fetchInbox.mockResolvedValue({ entries: [], seenAt: null });
  await fireEvent.press(retry);
  expect(await screen.findByText('Compartilhe o link com seus clientes.')).toBeTruthy();
});

it('[TDD-10] voltar para a tela busca sem a rodinha de puxar, que ficaria presa no iPhone', async () => {
  const pull = () => screen.container.queryAll((node) => Boolean(node.props.refreshControl))[0].props.refreshControl.props;
  let finish: (value: { entries: InboxEntry[]; seenAt: string }) => void = () => undefined;
  useBookingInboxStore.setState({ entries: [ana], seenAt, isFresh: true });
  service.fetchInbox.mockReturnValue(new Promise((resolve) => (finish = resolve)));
  await renderWithProviders(<BookingInboxScreen />);
  expect(useBookingInboxStore.getState().isLoading).toBe(true);
  expect(pull().refreshing).toBe(false);
  await act(async () => {
    pull().onRefresh();
  });
  expect(pull().refreshing).toBe(true);
  await act(async () => finish({ entries: [ana], seenAt }));
  expect(pull().refreshing).toBe(false);
});
