import React from 'react';

import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';

import { RetryMessage } from '~/components/retryMessage/RetryMessage.view';
import { useActiveTheme } from '~/hooks/colorScheme';
import ApointmentScreen from '~/screens/appointments/appointments.view';

import { useEditBookingViewModel } from './editBooking.viewModel';

export function EditBookingScreen({ appointmentId }: { appointmentId: string }) {
  const { colors, vars } = useActiveTheme();
  const vm = useEditBookingViewModel(appointmentId);

  if (vm.editable) return <ApointmentScreen appointment={vm.editable} />;

  return (
    <View style={[vars]} className={`flex-1 bg-surface px-4`}>
      <SafeAreaView className={`flex-1 justify-center`}>
        {vm.status === 'loading' && (
          <ActivityIndicator accessibilityLabel="Carregando agendamento" color={colors.action} />
        )}
        {vm.status === 'error' && (
          <RetryMessage message="Não foi possível carregar o agendamento." onRetry={vm.load} />
        )}
        {vm.status === 'ready' && (
          <Text className={`text-ink text-base text-center`}>Este agendamento não pode mais ser editado.</Text>
        )}
        <TouchableOpacity onPress={vm.goBack} accessibilityRole="button" className={`self-center py-4`}>
          <Text className={`text-action text-sm font-robotoMedium`}>Voltar</Text>
        </TouchableOpacity>
      </SafeAreaView>
    </View>
  );
}
