import React, { useEffect } from 'react';
import { ActivityIndicator, BackHandler, Text, TextInput, TouchableOpacity, View } from 'react-native';

import { Stack } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import ArrowLeft from '~/assets/svg/ArrowLeft.svg';
import { ActionButton } from '~/components/buttons/ActionButton.view';
import { FormScrollContainer } from '~/components/formScroll/FormScrollContainer';
import { RetryMessage } from '~/components/retryMessage/RetryMessage.view';
import { useActiveTheme } from '~/hooks/colorScheme';

import { useDeleteAccountViewModel } from './deleteAccount.viewModel';

function Consequence({ title, detail }: { title: string; detail: string }) {
  return (
    <View className={`px-4 py-3 border-b border-stone/40`}>
      <Text className={`text-ink text-sm font-robotoBold`}>{title}</Text>
      <Text className={`text-muted text-sm font-robotoRegular mt-0.5`}>{detail}</Text>
    </View>
  );
}

export function DeleteAccountScreen() {
  const { colors, vars } = useActiveTheme();
  const vm = useDeleteAccountViewModel();

  const { isSending, isUncertain, onKeep } = vm;

  // Sair no meio do envio esconderia o resultado; depois de uma falha, sair precisa conferir a conta
  useEffect(() => {
    if (!isSending && !isUncertain) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!isSending) onKeep();
      return true;
    });
    return () => subscription.remove();
  }, [isSending, isUncertain, onKeep]);

  return (
    <View style={[vars]} className={`flex-1 bg-surface px-6`}>
      <Stack.Screen options={{ gestureEnabled: !isSending && !isUncertain }} />
      <SafeAreaView className={`flex-1`}>
        <TouchableOpacity
          onPress={vm.onKeep}
          disabled={vm.isSending}
          accessibilityRole="button"
          accessibilityLabel="Voltar"
          activeOpacity={0.7}
          className={`p-2 -ml-2 my-1 self-start`}
        >
          <ArrowLeft width={24} height={24} color={colors.ink} />
        </TouchableOpacity>
        <FormScrollContainer className={`flex-1`}>
          <Text className={`text-ink text-xl font-robotoBold`}>Excluir conta</Text>
          <Text className={`text-muted text-sm font-robotoRegular mt-1 mb-4 leading-5`}>
            Sua conta sai do ar agora. Os dados são apagados para sempre em{' '}
            <Text className={`text-ink font-robotoBold`}>{vm.purgeDate}</Text>. Até lá, é só entrar para desistir.
          </Text>

          {vm.hasLoadError && (
            <RetryMessage message="Não foi possível conferir seus atendimentos futuros." onRetry={vm.onRetry} />
          )}
          {vm.futureCount === null && !vm.hasLoadError && (
            <ActivityIndicator accessibilityLabel="Conferindo seus atendimentos" color={colors.action} className={`py-4`} />
          )}
          {vm.futureCount !== null && (vm.hasCompany || vm.futureCount > 0) && (
            <View className={`rounded-lg border border-stone/60 mb-5 overflow-hidden`}>
              {vm.futureCount > 0 && (
                <Consequence
                  title={
                    vm.futureCount === 1 ? '1 atendimento futuro será cancelado' : `${vm.futureCount} atendimentos futuros serão cancelados`
                  }
                  detail="Não voltam se você desistir. Avise seus clientes: o app não envia mensagem."
                />
              )}
              <Consequence title="A página de agendamento sai do ar" detail="Se estava ligada, volta se você desistir." />
              <Consequence title="Clientes, equipe, serviços e fotos" detail={`Apagados em ${vm.purgeDate}.`} />
            </View>
          )}

          <Text className={`text-ink text-sm font-robotoMedium mb-1`}>Digite EXCLUIR para confirmar</Text>
          <TextInput
            value={vm.confirmation}
            onChangeText={vm.setConfirmation}
            editable={!vm.isSending}
            autoCapitalize="characters"
            autoCorrect={false}
            accessibilityLabel="Digite EXCLUIR para confirmar"
            className={`h-12 px-4 rounded-lg border border-stone text-ink font-robotoRegular mb-6`}
          />
          <View className={`gap-y-3 pb-6`}>
            <ActionButton
              label="Excluir minha conta"
              variant="danger"
              onPress={vm.onDelete}
              disabled={!vm.canDelete}
              isLoading={vm.isSending}
            />
            <ActionButton label="Manter conta" variant="outline" onPress={vm.onKeep} disabled={vm.isSending} />
          </View>
        </FormScrollContainer>
      </SafeAreaView>
    </View>
  );
}
