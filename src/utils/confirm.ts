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

interface ChoiceOptions<Value extends string> {
  title: string;
  message: string;
  /** No máximo duas: o Android só mostra três botões. */
  options: { value: Value; label: string; isDestructive?: boolean }[];
  cancel?: string;
}

/** Pergunta com mais de um caminho. Nulo quando a pessoa desiste. */
export const askChoice = <Value extends string>({
  title,
  message,
  options,
  cancel = 'Cancelar',
}: ChoiceOptions<Value>): Promise<Value | null> =>
  new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        ...options.map(({ value, label, isDestructive }) => ({
          text: label,
          style: isDestructive ? ('destructive' as const) : ('default' as const),
          onPress: () => resolve(value),
        })),
        { text: cancel, style: 'cancel' as const, onPress: () => resolve(null) },
      ],
      { cancelable: true, onDismiss: () => resolve(null) }
    );
  });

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
