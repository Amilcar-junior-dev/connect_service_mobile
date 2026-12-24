import React from 'react';

import { Text, TouchableOpacity, View } from 'react-native';

import { Appointment } from '~/models/appointment.model';
import { cn } from '~/utils/cx';

import { useAppointmentCardViewModel } from './appointmentCard.viewModel';

interface AppointmentCardProps {
  appointment: Appointment;
  showDate?: boolean;
  showEmployee?: boolean;
  isValueHidden?: boolean;
  /** Chamado antes de abrir os detalhes, para fechar uma janela por cima. */
  onOpen?: () => void;
}

export function AppointmentCard({ appointment, showDate, showEmployee, isValueHidden, onOpen }: AppointmentCardProps) {
  const vm = useAppointmentCardViewModel(appointment, onOpen);
  const details = [vm.serviceNames, showEmployee && appointment.employee_name].filter(Boolean).join(' · ');

  return (
    <TouchableOpacity
      onPress={vm.open}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={vm.label}
      className={`w-full flex-row bg-surface rounded-lg p-3 mt-2 border border-divider`}
    >
      <View className={cn(`w-1.5 rounded-full mr-3`, vm.statusClass)} />
      <View className={`flex-1 mr-2`}>
        <Text
          className={cn(`text-base font-robotoBold text-ink`, vm.isReleased && `line-through opacity-60`)}
          numberOfLines={1}
        >
          {appointment.client_name}
        </Text>
        <Text className={`text-sm font-robotoRegular text-muted mt-0.5`} numberOfLines={1}>
          {details}
        </Text>
        <Text className={`text-xs font-robotoRegular text-muted mt-0.5`}>{vm.statusLabel}</Text>
      </View>
      <View className={`items-end`}>
        {showDate && <Text className={`text-xs font-robotoRegular text-muted`}>{vm.dateLabel}</Text>}
        <Text className={`text-sm font-robotoMedium text-ink`}>{vm.time}</Text>
        <Text className={cn(`text-sm font-robotoMedium text-ink mt-0.5`, vm.isReleased && `line-through opacity-60`)}>
          {isValueHidden ? '•••' : vm.price}
        </Text>
      </View>
    </TouchableOpacity>
  );
}
