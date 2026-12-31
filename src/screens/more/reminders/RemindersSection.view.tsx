import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';

import NotificationIcon from '~/assets/svg/Notification.svg';
import { Chip } from '~/components/chip/Chip.view';
import { MoreDropdown } from '~/components/moreDropdown/MoreDropdown.view';
import { useActiveTheme } from '~/hooks/colorScheme';
import { REMINDER_MINUTES } from '~/utils/reminders';

import { SectionProps } from '../section.types';
import { useRemindersSectionViewModel } from './remindersSection.viewModel';

export function RemindersSection({ isOpen, onToggle }: Omit<SectionProps, 'company'>) {
  const { colors } = useActiveTheme();
  const vm = useRemindersSectionViewModel(isOpen);

  const renderLink = (label: string, onPress: () => void) => (
    <TouchableOpacity onPress={onPress} accessibilityRole="button" className={`self-start py-3`}>
      <Text className={`text-action text-sm font-robotoMedium`}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <MoreDropdown
      title="Avisos no celular"
      icon={<NotificationIcon color={colors.ink} width={22} height={22} />}
      isOpen={isOpen}
      onPress={onToggle}
    >
      <Text className={`text-muted text-sm font-robotoRegular mb-3`}>
        Este celular avisa {REMINDER_MINUTES} minutos antes de cada atendimento.
      </Text>
      <View className={`flex-row gap-2`}>
        <Chip label="Ligado" accessibilityLabel="Avisos ligados" isSelected={vm.isEnabled} onPress={vm.turnOn} />
        <Chip label="Desligado" accessibilityLabel="Avisos desligados" isSelected={!vm.isEnabled} onPress={vm.turnOff} />
      </View>
      {vm.isEnabled && vm.permission === 'denied' && (
        <View className={`mt-3`}>
          <Text className={`text-ink text-sm font-robotoRegular`}>
            As notificações estão bloqueadas neste celular. Libere nos ajustes para receber os avisos.
          </Text>
          {renderLink('Abrir ajustes do celular', vm.openSettings)}
        </View>
      )}
      {vm.isEnabled && vm.permission === 'undetermined' && (
        <View className={`mt-3`}>
          <Text className={`text-ink text-sm font-robotoRegular`}>Falta permitir as notificações.</Text>
          {renderLink('Permitir avisos', vm.turnOn)}
        </View>
      )}
    </MoreDropdown>
  );
}
