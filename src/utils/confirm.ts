import { Alert } from 'react-native';

interface ConfirmOptions {
  title: string;
  message: string;
  confirm: string;
  cancel?: string;
  isDestructive?: boolean;
}

/** Alerta que só informa: não há o que confirmar. */
export const showNotice = (title: string, message: string): void =>
  Alert.alert(title, message, [{ text: 'Entendi' }]);

/** Pergunta em um alerta e espera a resposta. Fechar sem escolher conta como não. */
export const askConfirmation = ({
  title,
  message,
  confirm,
  cancel = 'Cancelar',
  isDestructive = false,
}: ConfirmOptions): Promise<boolean> =>
  new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: cancel, style: 'cancel', onPress: () => resolve(false) },
        { text: confirm, style: isDestructive ? 'destructive' : 'default', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) }
    );
  });
