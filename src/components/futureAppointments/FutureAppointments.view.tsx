import React from 'react';

import { ActivityIndicator, Text, View } from 'react-native';

import { AppointmentCard } from '~/components/appointmentCard/Appointment.view';
import { RetryMessage } from '~/components/retryMessage/RetryMessage.view';
import { useActiveTheme } from '~/hooks/colorScheme';

import { useFutureAppointments } from './useFutureAppointments';

interface FutureAppointmentsProps {
  list: ReturnType<typeof useFutureAppointments>;
  /** O que fazer com cada um. */
  message: string;
  /** Quando não sobra nenhum. */
  doneMessage: string;
  showEmployee?: boolean;
  onOpen?: () => void;
}

export function FutureAppointments({ list, message, doneMessage, showEmployee, onOpen }: FutureAppointmentsProps) {
  const { colors } = useActiveTheme();
  if (list.status === 'hidden') return null;

  return (
    <View className={`w-full mt-3`}>
      {list.status === 'loading' && (
        <ActivityIndicator accessibilityLabel="Carregando agendamentos" color={colors.action} />
      )}
      {list.status === 'error' && (
        <RetryMessage message="Não foi possível listar os agendamentos futuros." onRetry={() => list.show()} />
      )}
      {list.status === 'ready' && (
        <Text className={`text-ink text-sm font-robotoMedium`}>
          {list.appointments.length > 0 ? message : doneMessage}
        </Text>
      )}
      {list.appointments.map((item) => (
        <AppointmentCard key={item.id} appointment={item} showDate showEmployee={showEmployee} onOpen={onOpen} />
      ))}
    </View>
  );
}
