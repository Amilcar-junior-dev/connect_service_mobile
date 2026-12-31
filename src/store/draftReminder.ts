import { AppState } from 'react-native';

import { router } from 'expo-router';

import { reminderService } from '~/services/reminderService';
import { AppointmentDraft, describeDraft, DraftContent, isExpired } from '~/utils/appointmentDraft';

import { useDraftStore } from './useDraftStore';
import { useModalStore } from './useModalStore';
import { useReminderStore } from './useReminderStore';
import { toast } from './useToastStore';

export const REMIND_AFTER_MS = 10 * 60_000;
const TOAST_MS = 8000;

let isOnForm = false;
let timer: ReturnType<typeof setTimeout> | undefined;
/** Desde quando o app está aberto na frente. Antes disso, quem avisava era o celular. */
let activeSince = Date.now();
let wasInBackground = false;
let queue: Promise<void> = Promise.resolve();

/** Deixa o aviso do celular igual ao rascunho de agora, seja qual for a ordem em que as mudanças chegaram. */
async function matchNotification(): Promise<void> {
  const { draft, setReminder } = useDraftStore.getState();
  const remindAt = draft?.remindAt ?? null;
  if (remindAt === null || draft?.hasReminded) {
    await reminderService.cancelDraft();
    return;
  }
  if (remindAt <= Date.now()) return;
  const canNotify = useReminderStore.getState().isEnabled && (await reminderService.getPermission()) === 'granted';
  if (!canNotify) return;
  await reminderService.scheduleDraft(new Date(remindAt));
  // Voltou ou saiu de novo enquanto o celular marcava: o próximo da fila corrige
  if (useDraftStore.getState().draft?.remindAt === remindAt) setReminder({ hasNotification: true });
}

function updateNotification(): void {
  // Se o celular recusar, o alerta do próprio app continua valendo
  queue = queue.then(matchNotification).catch(() => undefined);
}

/** Grava o que está no formulário. Nulo quando não há mais nada preenchido: o aviso também sai. */
export function saveDraft(content: DraftContent | null): void {
  const { draft, saveContent } = useDraftStore.getState();
  if (!draft && !content) return;
  saveContent(content);
  if (content) return;
  clearTimeout(timer);
  updateNotification();
}

/** Avisos religados com o prazo correndo: marca de novo o que foi desmarcado. */
export function restoreNotification(): void {
  const { draft } = useDraftStore.getState();
  if (draft?.remindAt && !draft.hasNotification) updateNotification();
}

/** Apaga o rascunho, o aviso dele e o que estiver no formulário. */
export function discardDraft(): void {
  clearTimeout(timer);
  useDraftStore.getState().clearDraft();
  updateNotification();
}

/** O rascunho de agora. Vencido, é apagado. */
export function readDraft(): AppointmentDraft | null {
  const { draft } = useDraftStore.getState();
  if (!draft || !isExpired(draft, Date.now())) return draft;
  discardDraft();
  return null;
}

/** Abre o formulário sem sugerir data: vale o que já está preenchido nele. */
export function openDraft(): void {
  // Uma janela aberta ficaria por cima do formulário
  useModalStore.getState().closeModal();
  router.navigate({ pathname: '/(private)/(tabs)/appointment', params: {} });
}

function showAlert(draft: AppointmentDraft): void {
  useDraftStore.getState().setReminder({ hasReminded: true });
  updateNotification();
  const summary = describeDraft(draft);
  toast.warning(`${summary && `${summary}. `}O horário ainda não está reservado. Toque para continuar.`, {
    title: 'Agendamento não salvo',
    duration: TOAST_MS,
    onPress: openDraft,
  });
}

/** O prazo passou com o app fechado: o celular já avisou, a não ser que a permissão tenha sido retirada. */
async function confirmNotified(remindAt: number): Promise<void> {
  const permission = await reminderService.getPermission().catch(() => 'granted');
  const { draft, setReminder } = useDraftStore.getState();
  const isSame = draft?.remindAt === remindAt && !draft.hasReminded;
  if (!isSame || isOnForm || AppState.currentState !== 'active') return;
  if (permission === 'granted') setReminder({ hasReminded: true });
  else showAlert(draft);
}

/** Com o app aberto fora do formulário: avisa, espera o prazo ou não faz nada. */
function settle(): void {
  clearTimeout(timer);
  if (isOnForm || AppState.currentState !== 'active') return;
  const draft = readDraft();
  if (!draft || draft.hasReminded || draft.remindAt === null) return;
  const missing = draft.remindAt - Date.now();
  if (missing > 0) timer = setTimeout(settle, missing);
  else if (draft.hasNotification && activeSince > draft.remindAt) confirmNotified(draft.remindAt);
  else showAlert(draft);
}

function startCountdown(): void {
  const draft = readDraft();
  if (!draft || draft.hasReminded) return;
  useDraftStore.getState().setReminder({ remindAt: Date.now() + REMIND_AFTER_MS, hasNotification: false });
  updateNotification();
  settle();
}

function stopCountdown(): void {
  clearTimeout(timer);
  const draft = readDraft();
  if (!draft) {
    updateNotification();
    return;
  }
  const wasNotified = draft.hasNotification && draft.remindAt !== null && draft.remindAt <= Date.now();
  useDraftStore.getState().setReminder({
    remindAt: null, hasNotification: false, hasReminded: draft.hasReminded || wasNotified,
  });
  updateNotification();
}

export function enterForm(): void {
  isOnForm = true;
  stopCountdown();
}

export function leaveForm(): void {
  isOnForm = false;
  startCountdown();
}

/** Acompanha o rascunho enquanto a conta está aberta. Devolve como parar. */
export function watchDraft(): () => void {
  const draft = readDraft();
  // Vencido com o app fechado: a notificação ainda pode estar na tela do celular
  if (!draft) updateNotification();
  // O app fechou sem passar pela saída do formulário
  if (draft && draft.remindAt === null && !isOnForm) startCountdown();
  else settle();
  const subscription = AppState.addEventListener('change', (state) => {
    if (state === 'background') {
      wasInBackground = true;
      clearTimeout(timer);
      if (isOnForm) startCountdown();
    }
    if (state === 'active') {
      // Voltar da Central de Controle não conta: o app continuou na frente, e o celular não avisou
      if (wasInBackground) activeSince = Date.now();
      wasInBackground = false;
      if (isOnForm) stopCountdown();
      else settle();
    }
  });
  return () => {
    clearTimeout(timer);
    subscription.remove();
  };
}
