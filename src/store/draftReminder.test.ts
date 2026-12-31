import { AppState } from 'react-native';

import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';

import { AppointmentDraft, DRAFT_LIFE_MS, DraftContent } from '~/utils/appointmentDraft';

import { discardDraft, enterForm, leaveForm, readDraft, REMIND_AFTER_MS, restoreNotification, saveDraft, watchDraft } from './draftReminder';
import { useAuthStore } from './useAuthStore';
import { useDraftStore } from './useDraftStore';
import { useReminderStore } from './useReminderStore';
import { useToastStore } from './useToastStore';

const content: DraftContent = {
  form: {
    client: { id: 'k1', label: 'Ana Lima' }, services: [{ id: 's1', label: 'Corte' }], employee: null,
    date: null, time: null, total: null, repeat: null, repeatUntil: '', notes: '',
  },
  isEmployeeChosen: false,
  mainId: 'a1',
  series: { id: 'r1', others: [], mayBeSaved: false },
};
const schedule = jest.mocked(Notifications.scheduleNotificationAsync);
const cancel = jest.mocked(Notifications.cancelScheduledNotificationAsync);
const START = new Date('2027-01-05T10:00:00').getTime();
const originalState = AppState.currentState;

let appListeners: ((state: string) => void)[] = [];
let stop: () => void = () => undefined;
const draft = () => useDraftStore.getState().draft;
const alertText = () => (useToastStore.getState().visible ? useToastStore.getState().title : null);
const flush = () => jest.advanceTimersByTimeAsync(0);
const setState = (state: string) => Object.defineProperty(AppState, 'currentState', { value: state, configurable: true, writable: true });
const setAppState = async (state: string) => {
  setState(state);
  appListeners.forEach((listener) => listener(state));
  await flush();
};
/** Em segundo plano o iPhone para o app: o relógio anda, mas nada é executado. */
const sleep = (ms: number) => jest.setSystemTime(Date.now() + ms);
const allow = (granted: boolean, canAskAgain = true) =>
  jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({ granted, canAskAgain } as never);

beforeEach(async () => {
  jest.useFakeTimers({ now: START });
  appListeners = [];
  setState('active');
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_type: string, listener: (state: string) => void) => {
    appListeners.push(listener);
    return { remove: () => (appListeners = appListeners.filter((item) => item !== listener)) };
  }) as never);
  useToastStore.setState({ visible: false, title: undefined });
  useReminderStore.setState({ isEnabled: true });
  allow(true);
  stop = watchDraft();
  // O relógio volta ao início a cada teste: o app também acaba de ser aberto
  await setAppState('background');
  await setAppState('active');
  enterForm();
  useDraftStore.getState().saveContent(content);
  await flush();
  jest.clearAllMocks();
});
afterEach(async () => {
  leaveForm();
  discardDraft();
  await flush();
  stop();
  jest.useRealTimers();
  setState(originalState);
});

describe('prazo', () => {
  it('sair da tela marca o aviso para dali a 10 minutos', async () => {
    leaveForm();
    await flush();
    expect(schedule).toHaveBeenCalledTimes(1);
    expect((schedule.mock.calls[0][0].trigger as { date: Date }).date.getTime()).toBe(START + REMIND_AFTER_MS);
  });

  it('ir para segundo plano com o formulário aberto também marca, e voltar cancela', async () => {
    await setAppState('background');
    expect(schedule).toHaveBeenCalledTimes(1);
    cancel.mockClear();
    await setAppState('active');
    expect(cancel).toHaveBeenCalledWith('draft');
    expect(draft()?.remindAt).toBeNull();
  });

  it('voltar cancela, e sair de novo recomeça a contagem', async () => {
    leaveForm();
    await jest.advanceTimersByTimeAsync(9 * 60_000);
    enterForm();
    await jest.advanceTimersByTimeAsync(5 * 60_000);
    expect(alertText()).toBeNull();
    leaveForm();
    await jest.advanceTimersByTimeAsync(9 * 60_000);
    expect(alertText()).toBeNull();
    await jest.advanceTimersByTimeAsync(60_000);
    expect(alertText()).toBe('Agendamento não salvo');
  });

  it('salvar ou começar outro cancela o aviso, inclusive o que já apareceu', async () => {
    leaveForm();
    await flush();
    cancel.mockClear();
    discardDraft();
    await jest.advanceTimersByTimeAsync(REMIND_AFTER_MS);
    expect(cancel).toHaveBeenCalledWith('draft');
    expect(Notifications.dismissNotificationAsync).toHaveBeenCalledWith('draft');
    // Os avisos dos atendimentos continuam marcados
    expect(Notifications.cancelAllScheduledNotificationsAsync).not.toHaveBeenCalled();
    expect(Notifications.dismissAllNotificationsAsync).not.toHaveBeenCalled();
    expect(alertText()).toBeNull();
  });

  it('esvaziar o rascunho fora do formulário cancela o aviso', async () => {
    leaveForm();
    await flush();
    cancel.mockClear();
    saveDraft(null);
    await jest.advanceTimersByTimeAsync(REMIND_AFTER_MS);
    expect(cancel).toHaveBeenCalledWith('draft');
    expect(alertText()).toBeNull();
  });

  it('avisos desligados e religados com o prazo correndo: a notificação volta', async () => {
    useReminderStore.setState({ isEnabled: false });
    leaveForm();
    await flush();
    useReminderStore.setState({ isEnabled: true });
    restoreNotification();
    await flush();
    expect(schedule).toHaveBeenCalledTimes(1);
    expect(draft()?.hasNotification).toBe(true);
    restoreNotification();
    await flush();
    expect(schedule).toHaveBeenCalledTimes(1);
  });

  it('sair e voltar antes de o celular terminar de marcar não deixa aviso', async () => {
    let finish: () => void = () => undefined;
    schedule.mockReturnValueOnce(new Promise((resolve) => (finish = () => resolve('draft'))));
    leaveForm();
    await flush();
    enterForm();
    finish();
    await flush();
    expect(cancel.mock.invocationCallOrder.at(-1)).toBeGreaterThan(schedule.mock.invocationCallOrder[0]);
    expect(draft()).toMatchObject({ remindAt: null, hasNotification: false });
  });
});

describe('aviso', () => {
  it('com o app aberto, só o alerta, uma vez, e tocar abre o formulário', async () => {
    leaveForm();
    await jest.advanceTimersByTimeAsync(REMIND_AFTER_MS);
    const { description, duration, onPress } = useToastStore.getState();
    expect(description).toBe('Ana Lima · Corte. O horário ainda não está reservado. Toque para continuar.');
    expect(duration).toBe(8000);
    onPress?.();
    expect(router.navigate).toHaveBeenCalledWith({ pathname: '/(private)/(tabs)/appointment', params: {} });

    useToastStore.getState().hideToast();
    enterForm();
    leaveForm();
    await jest.advanceTimersByTimeAsync(REMIND_AFTER_MS);
    expect(alertText()).toBeNull();
    expect(schedule).toHaveBeenCalledTimes(1);
  });

  it('a notificação do rascunho não aparece com o app aberto; a do atendimento aparece', async () => {
    let show: (identifier: string) => Promise<{ shouldShowBanner: boolean; shouldPlaySound: boolean }> = async () => {
      throw new Error('sem handler');
    };
    jest.isolateModules(() => {
      const isolated = jest.requireMock<typeof Notifications>('expo-notifications');
      jest.mocked(isolated.setNotificationHandler).mockImplementation((handler) => {
        show = (identifier) => handler?.handleNotification({ request: { identifier } } as never) as never;
      });
      jest.requireActual('~/services/reminderService');
    });
    expect(await show('draft')).toMatchObject({ shouldShowBanner: false, shouldPlaySound: false });
    expect(await show('appointment-a1')).toMatchObject({ shouldShowBanner: true, shouldPlaySound: true });
  });

  it('com o app em segundo plano, só a notificação: ao voltar, nada se repete', async () => {
    leaveForm();
    await flush();
    await setAppState('background');
    sleep(REMIND_AFTER_MS + 2000);
    await setAppState('active');
    await jest.advanceTimersByTimeAsync(REMIND_AFTER_MS);
    expect(alertText()).toBeNull();
    expect(draft()?.hasReminded).toBe(true);
  });

  it('permissão retirada com o prazo correndo: o alerta aparece ao voltar', async () => {
    leaveForm();
    await flush();
    expect(draft()?.hasNotification).toBe(true);
    await setAppState('background');
    allow(false, false);
    sleep(REMIND_AFTER_MS + 2000);
    await setAppState('active');
    expect(alertText()).toBe('Agendamento não salvo');
  });

  it('prazo vence com a Central de Controle aberta: o alerta aparece ao fechá-la', async () => {
    leaveForm();
    await jest.advanceTimersByTimeAsync(REMIND_AFTER_MS - 1000);
    await setAppState('inactive');
    await jest.advanceTimersByTimeAsync(5000);
    expect(alertText()).toBeNull();
    await setAppState('active');
    expect(alertText()).toBe('Agendamento não salvo');
  });

  it('volta antes do prazo e segue em outra tela: o alerta sai na hora certa', async () => {
    leaveForm();
    await setAppState('background');
    sleep(4 * 60_000);
    await setAppState('active');
    await jest.advanceTimersByTimeAsync(6 * 60_000 - 1);
    expect(alertText()).toBeNull();
    await jest.advanceTimersByTimeAsync(1);
    expect(alertText()).toBe('Agendamento não salvo');
  });

  it.each([
    ['avisos desligados', () => useReminderStore.setState({ isEnabled: false })],
    ['permissão negada', () => allow(false, false)],
    ['permissão nunca pedida', () => allow(false, true)],
  ])('%s: sem notificação nem pedido, e o alerta aparece ao voltar ao app', async (_name, change) => {
    change();
    leaveForm();
    await setAppState('background');
    sleep(REMIND_AFTER_MS + 2000);
    expect(alertText()).toBeNull();
    await setAppState('active');
    expect(alertText()).toBe('Agendamento não salvo');
    expect(schedule).not.toHaveBeenCalled();
    expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('o celular recusa o aviso: o alerta do app continua', async () => {
    schedule.mockRejectedValueOnce(new Error('recusado'));
    leaveForm();
    await jest.advanceTimersByTimeAsync(REMIND_AFTER_MS);
    expect(alertText()).toBe('Agendamento não salvo');
  });

  it('a notificação não traz o nome do cliente, não toca som e diz que o horário não está reservado', async () => {
    leaveForm();
    await flush();
    const [{ content: shown }] = schedule.mock.calls[0];
    expect(JSON.stringify(shown)).not.toContain('Ana');
    expect(shown).toMatchObject({ sound: false, body: expect.stringContaining('não está reservado') });
  });

  it('o app fechou no formulário, sem registrar a saída: a contagem começa ao abrir', async () => {
    stop();
    leaveForm();
    useDraftStore.getState().setReminder({ remindAt: null });
    stop = watchDraft();
    await jest.advanceTimersByTimeAsync(REMIND_AFTER_MS);
    expect(alertText()).toBe('Agendamento não salvo');
  });
});

describe('validade', () => {
  /** Fecha e abre o app: só volta o que está gravado. */
  const reopen = async (saved: unknown) => {
    const { storage } = useDraftStore.persist.getOptions();
    storage?.setItem('draft-storage', { state: saved as { draft: AppointmentDraft | null }, version: 0 });
    await useDraftStore.persist.rehydrate();
  };

  it('dura 24 horas sem mudança', async () => {
    const saved = draft();
    jest.setSystemTime(START + DRAFT_LIFE_MS - 60_000);
    await reopen({ draft: saved });
    expect(readDraft()).toEqual(saved);
    jest.setSystemTime(START + DRAFT_LIFE_MS);
    expect(readDraft()).toBeNull();
    await reopen({ draft: saved });
    expect(draft()).toBeNull();
  });

  it('vencido com o app fechado: ao abrir, a notificação sai da tela do celular', async () => {
    const saved = draft();
    stop();
    jest.setSystemTime(START + DRAFT_LIFE_MS);
    await reopen({ draft: saved });
    stop = watchDraft();
    await flush();
    expect(Notifications.dismissNotificationAsync).toHaveBeenCalledWith('draft');
  });

  it('rascunho ilegível ou de outra versão é descartado', async () => {
    const saved = draft();
    await reopen({ draft: { ...saved, form: { ...saved?.form, extra: 1 } } });
    expect(draft()).toBeNull();
    await reopen({ draft: { ...saved, form: { ...saved?.form, client: 'Ana' } } });
    expect(draft()).toBeNull();
    await reopen('texto solto');
    expect(draft()).toBeNull();
  });

  it('sair da conta apaga o rascunho e o aviso', async () => {
    leaveForm();
    await flush();
    await useAuthStore.getState().logout();
    await flush();
    expect(draft()).toBeNull();
    expect(cancel).toHaveBeenCalledWith('draft');
  });

  it('conta trocada enquanto o aviso é marcado não deixa rascunho nem aviso', async () => {
    let finish: () => void = () => undefined;
    schedule.mockReturnValueOnce(new Promise((resolve) => (finish = () => resolve('draft'))));
    leaveForm();
    await flush();
    await useAuthStore.getState().logout();
    finish();
    await flush();
    expect(draft()).toBeNull();
    expect(cancel.mock.invocationCallOrder.at(-1)).toBeGreaterThan(schedule.mock.invocationCallOrder[0]);
  });
});
