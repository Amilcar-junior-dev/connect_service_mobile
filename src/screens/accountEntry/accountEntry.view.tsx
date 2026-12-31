import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { Redirect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '~/components/buttons/ActionButton.view';
import { useActiveTheme } from '~/hooks/colorScheme';

import { useAccountEntryViewModel } from './accountEntry.viewModel';

/** Primeira tela do app: decide para onde ir. */
export function AccountEntryScreen() {
  const { colors, vars } = useActiveTheme();
  const vm = useAccountEntryViewModel();

  if (!vm.isLogged) return <Redirect href="/login" />;

  return (
    <View style={[vars]} className={`flex-1 bg-surface px-6`}>
      <SafeAreaView className={`flex-1 justify-center`}>
        {vm.hasError ? (
          <View className={`gap-y-3`}>
            <Text className={`text-ink text-xl font-robotoBold text-center`}>Não foi possível carregar sua conta</Text>
            <Text className={`text-muted text-sm font-robotoRegular text-center mb-3`}>
              Confira a internet e tente de novo.
            </Text>
            <ActionButton label="Tentar novamente" onPress={vm.onRetry} />
            <ActionButton label="Sair" variant="outline" onPress={vm.onLeave} />
          </View>
        ) : (
          <ActivityIndicator accessibilityLabel="Carregando sua conta" size="large" color={colors.action} />
        )}
      </SafeAreaView>
    </View>
  );
}
