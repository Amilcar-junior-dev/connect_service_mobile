import { useEffect } from 'react';
import { Alert } from 'react-native';

import { useNavigation } from 'expo-router';

import { useAuthStore } from '~/store/useAuthStore';

/** Pede confirmação antes de sair da tela com mudanças não salvas, por qualquer caminho. */
export function useUnsavedGuard(isDirty: boolean) {
  const navigation = useNavigation();

  useEffect(() => {
    // O gesto de voltar do iPhone não passa pelo aviso abaixo
    navigation.setOptions({ gestureEnabled: !isDirty });
    if (!isDirty) return undefined;
    return navigation.addListener('beforeRemove', (event) => {
      // Sessão encerrada: a tela precisa sair sem perguntar
      if (!useAuthStore.getState().token) return;
      event.preventDefault();
      Alert.alert('Descartar mudanças?', 'O que você mudou e não salvou será perdido.', [
        { text: 'Continuar editando', style: 'cancel' },
        { text: 'Descartar', style: 'destructive', onPress: () => navigation.dispatch(event.data.action) },
      ]);
    });
  }, [isDirty, navigation]);
}
