import { Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import {
  Roboto_400Regular,
  Roboto_500Medium,
  Roboto_700Bold,
} from '@expo-google-fonts/roboto';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useColorScheme } from 'nativewind';
import { Theme } from '~/styles/colors';
import '~/styles/global.css';
import { View } from 'react-native';
import { GlobalModalManager } from '~/components/modals/GlobalModalManager';
import { ToastContainer } from '~/components/toast/ToastContainer.view';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '~/lib/reactQuery';
import { useAccountAccess } from '~/hooks/useAccountAccess';

export default function RouteLayout() {
  const [fontsLoaded] = useFonts({
    Roboto_400Regular,
    Roboto_500Medium,
    Roboto_700Bold,
  });

  const access = useAccountAccess();
  const { colorScheme } = useColorScheme();
  const activeTheme = colorScheme === 'dark' ? Theme.dark : Theme.light;

  if (!fontsLoaded) {
    return null;
  }

  return (
    <QueryClientProvider client={queryClient}>
      <GestureHandlerRootView style={[{ flex: 1 }]}>
        <View style={[{ flex: 1 }, activeTheme.vars]}>
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="login" />
            {/* Quando a conta muda, as telas que ela não pode mais abrir saem da pilha: não há como voltar a elas */}
            <Stack.Protected guard={access.canUseApp}>
              <Stack.Screen name="(private)" />
              <Stack.Screen name="onboarding" />
              <Stack.Screen name="delete-account" />
            </Stack.Protected>
            <Stack.Protected guard={access.isClosing}>
              <Stack.Screen name="account-deletion" />
            </Stack.Protected>
          </Stack>
          <GlobalModalManager />
          <ToastContainer />
        </View>
      </GestureHandlerRootView>
    </QueryClientProvider>
  );
}