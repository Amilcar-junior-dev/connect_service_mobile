import { router } from 'expo-router';

/**
 * Abre "Mais" na seção "Agendamento pelo link", a partir de uma tela acima das abas.
 * dismissTo volta às abas que já existem; navigate empilharia outra cópia delas.
 */
export function openBookingSettings(): void {
  router.dismissTo({ pathname: '/(private)/(tabs)/more', params: { section: 'link', request: String(Date.now()) } });
}
