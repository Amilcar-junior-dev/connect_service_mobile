import React from 'react';
import { Text, View } from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '~/components/buttons/ActionButton.view';
import { useActiveTheme } from '~/hooks/colorScheme';

import { useAccountDeletionViewModel } from './accountDeletion.viewModel';

/** Única tela de quem entra nos 30 dias depois de pedir a exclusão. */
export function AccountDeletionScreen() {
  const { vars } = useActiveTheme();
  const vm = useAccountDeletionViewModel();

  return (
    <View style={[vars]} className={`flex-1 bg-surface px-6`}>
      <SafeAreaView className={`flex-1 justify-center`}>
        <Text className={`text-ink text-xl font-robotoBold`}>Sua conta será excluída em {vm.purgeDate}</Text>
        <Text className={`text-muted text-sm font-robotoRegular mt-2 mb-6 leading-5`}>
          Se desistir agora, clientes, equipe, serviços e página voltam como estavam. Os atendimentos cancelados não voltam.
        </Text>
        <View className={`gap-y-3`}>
          <ActionButton label="Cancelar exclusão" onPress={vm.onRecover} isLoading={vm.isSending} />
          <ActionButton label="Sair" variant="outline" onPress={vm.onLeave} disabled={vm.isSending} />
        </View>
      </SafeAreaView>
    </View>
  );
}
