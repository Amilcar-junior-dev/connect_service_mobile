import { Linking } from 'react-native';

import { toast } from '~/store/useToastStore';

import { normalizePhone } from './phone';

async function openOrWarn(url: string, message: string): Promise<void> {
  try {
    await Linking.openURL(url);
  } catch {
    toast.error(message);
  }
}

export function openWhatsApp(phone: string): Promise<void> {
  return openOrWarn(`whatsapp://send?phone=55${normalizePhone(phone)}`, 'Não foi possível abrir o WhatsApp');
}

export function openPhoneCall(phone: string): Promise<void> {
  return openOrWarn(`tel:${normalizePhone(phone)}`, 'Não foi possível iniciar a ligação');
}
