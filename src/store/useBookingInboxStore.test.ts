import { bookingInboxService, InboxEntry } from '~/services/bookingInboxService';
import { booking } from '~/utils/testing/appointmentFixtures';

import { bumpAccountVersion } from './accountVersion';
import { useAuthStore } from './useAuthStore';
import { countNew, useBookingInboxStore } from './useBookingInboxStore';

jest.mock('~/services/bookingInboxService', () => ({ bookingInboxService: { fetchInbox: jest.fn(), markSeen: jest.fn() } }));

const service = jest.mocked(bookingInboxService);
const entry = (id: string, at: string): InboxEntry => ({ kind: 'created', at, appointment: { ...booking, id } });
const newer = entry('a2', '2027-01-04T09:00:00+00:00');
const older = entry('a1', '2027-01-02T09:00:00+00:00');
const state = () => useBookingInboxStore.getState();
const count = () => countNew(state());

beforeEach(() => {
  state().clearInbox();
  service.fetchInbox.mockResolvedValue({ entries: [newer, older], seenAt: '2027-01-02T09:00:00+00:00' });
  service.markSeen.mockResolvedValue(undefined);
});

it('[TDD-10] conta só o que chegou depois do último visto', async () => {
  await state().fetchInbox();
  expect(state().isFresh).toBe(true);
  expect(count()).toBe(1);
  service.fetchInbox.mockResolvedValue({ entries: [newer, older], seenAt: null });
  state().clearInbox();
  await state().fetchInbox();
  expect(count()).toBe(2);
});

it('[TDD-34] marca até o mais novo mostrado, uma vez só', async () => {
  await state().fetchInbox();
  await state().markSeen();
  await state().markSeen();
  expect(service.markSeen.mock.calls).toEqual([['2027-01-04T09:00:00+00:00']]);
  expect(count()).toBe(0);
});

it('[TDD-34] se marcar falhar, o número continua e tenta de novo depois', async () => {
  service.markSeen.mockRejectedValueOnce(new Error('sem rede'));
  await state().fetchInbox();
  await state().markSeen();
  expect(count()).toBe(1);
  await state().markSeen();
  expect(count()).toBe(0);
});

it('[TDD-34] busca que começou antes de marcar não traz o número de volta', async () => {
  await state().fetchInbox();
  let finish: (value: { entries: InboxEntry[]; seenAt: string | null }) => void = () => undefined;
  service.fetchInbox.mockReturnValue(new Promise((resolve) => (finish = resolve)));
  const fetching = state().fetchInbox();
  await state().markSeen();
  finish({ entries: [newer, older], seenAt: '2027-01-02T09:00:00+00:00' });
  await fetching;
  expect(count()).toBe(0);
});

it('[TDD-10] falha mantém os últimos avisos', async () => {
  await state().fetchInbox();
  service.fetchInbox.mockRejectedValue(new Error('sem rede'));
  await state().fetchInbox();
  expect(state()).toMatchObject({ isFresh: false, hasLoadError: true, isLoading: false, entries: [newer, older] });
});

it('[TDD-10] sair da conta apaga os avisos, e a resposta atrasada é ignorada', async () => {
  await state().fetchInbox();
  const fetching = state().fetchInbox();
  await useAuthStore.getState().logout();
  await fetching;
  expect(state()).toMatchObject({ isFresh: false, entries: [], seenAt: null, isLoading: false });
});

it('[TDD-34] marca feita na conta anterior não vale na nova', async () => {
  await state().fetchInbox();
  const marking = state().markSeen();
  bumpAccountVersion();
  state().clearInbox();
  await marking;
  expect(state().seenAt).toBeNull();
});

it('[TDD-10] só vale a resposta da busca mais recente', async () => {
  let finish: (value: { entries: InboxEntry[]; seenAt: string | null }) => void = () => undefined;
  service.fetchInbox.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
  const slow = state().fetchInbox();
  await state().fetchInbox();
  finish({ entries: [], seenAt: null });
  await slow;
  expect(state().entries).toEqual([newer, older]);
});

it('[TDD-10] busca os últimos 30 dias', async () => {
  await state().fetchInbox();
  const days = (Date.now() - Date.parse(service.fetchInbox.mock.calls[0][0])) / 86_400_000;
  expect(Math.round(days)).toBe(30);
});

it('[TDD-10] os avisos ficam no aparelho para a próxima abertura sem internet', async () => {
  await state().fetchInbox();
  const { name, partialize } = useBookingInboxStore.persist.getOptions();
  expect(name).toBe('booking-inbox-storage');
  expect(partialize?.(state())).toEqual({ entries: [newer, older], seenAt: older.at });
});
