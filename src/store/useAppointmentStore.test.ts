import { Appointment } from '~/models/appointment.model';
import { appointmentService } from '~/services/appointmentService';

import { bumpAccountVersion } from './accountVersion';
import { useAppointmentStore } from './useAppointmentStore';

jest.mock('~/services/appointmentService', () => ({ appointmentService: { fetchAppointments: jest.fn() } }));

const fetchMock = jest.mocked(appointmentService.fetchAppointments);
const item = (id: string) => ({ id }) as Appointment;
const store = () => useAppointmentStore.getState();
const answer = (month: Appointment[], open: Appointment[] = []) =>
  fetchMock.mockImplementation(async ({ onlyOpen }) => (onlyOpen ? open : month));

beforeEach(() => store().clearAppointments());

it('[TDD-19] guarda o mês, com as semanas das pontas, e os atendimentos em aberto', async () => {
  answer([item('a')], [item('b')]);
  await store().fetchMonths(['2027-01']);
  expect(fetchMock).toHaveBeenCalledWith({ from: '2026-12-28', to: '2027-01-31' });
  expect(store()).toMatchObject({ months: { '2027-01': [item('a')] }, openUntilToday: [item('b')], hasLoadError: false, isLoading: false });
});

it('[TDD-19] falha mantém a última agenda e avisa', async () => {
  answer([item('a')]);
  await store().fetchMonths(['2027-01']);
  fetchMock.mockRejectedValue(new Error('sem rede'));
  await store().fetchMonths(['2027-01']);
  expect(store()).toMatchObject({ months: { '2027-01': [item('a')] }, hasLoadError: true, isLoading: false });
});

it('[TDD-08] resposta de outra conta é ignorada', async () => {
  let finish: (value: Appointment[]) => void = () => undefined;
  fetchMock.mockReturnValue(new Promise((resolve) => (finish = resolve)));
  const loading = store().fetchMonths(['2027-01']);
  bumpAccountVersion();
  store().clearAppointments();
  finish([item('da outra conta')]);
  await loading;
  expect(store()).toMatchObject({ months: {}, openUntilToday: [] });
});

it('[TDD-21] só vale a busca mais recente', async () => {
  let finish: (value: Appointment[]) => void = () => undefined;
  fetchMock.mockReturnValue(new Promise((resolve) => (finish = resolve)));
  const old = store().fetchMonths(['2027-01']);
  answer([item('nova')]);
  await store().fetchMonths(['2027-01']);
  finish([item('antiga')]);
  await old;
  expect(store().months['2027-01']).toEqual([item('nova')]);
});

it('[TDD-21] gravar busca de novo o mês em exibição e descarta os outros', async () => {
  answer([item('a')]);
  await store().fetchMonths(['2027-01']);
  await store().fetchMonths(['2027-02']);
  const { changes } = store();
  answer([item('b')]);
  await store().refresh();
  expect(store().changes).toBe(changes + 1);
  expect(store().months).toEqual({ '2027-02': [item('b')] });
});

it('[TDD-19] guarda no máximo três meses', async () => {
  answer([]);
  for (const month of ['2027-01', '2027-02', '2027-03', '2027-04']) await store().fetchMonths([month]);
  expect(Object.keys(store().months)).toEqual(['2027-02', '2027-03', '2027-04']);
});

it('[TDD-19] descarta agendamentos antigos que só existiam no aparelho', () => {
  const { migrate } = useAppointmentStore.persist.getOptions();
  expect(migrate?.({ appointments: [{ id: '1' }] }, 0)).toEqual({ months: {}, openUntilToday: [] });
});

it('[TDD-34] gravar busca de novo todos os meses da lista', async () => {
  answer([item('a')]);
  await store().fetchMonths(['2027-01', '2027-02']);
  answer([item('b')]);
  await store().refresh();
  expect(store().months).toEqual({ '2027-01': [item('b')], '2027-02': [item('b')] });
});

it('[TDD-35] um mês que falha não apaga o outro, e a falha é avisada', async () => {
  fetchMock.mockImplementation(async ({ from, onlyOpen }) => {
    if (onlyOpen) return [];
    if (from === '2027-02-01') throw new Error('sem rede');
    return [item('a')];
  });
  await store().fetchMonths(['2027-01', '2027-02']);
  expect(store()).toMatchObject({ months: { '2027-01': [item('a')] }, hasLoadError: true, isLoading: false });
});
