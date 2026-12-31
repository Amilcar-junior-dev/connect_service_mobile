import React from 'react';

import { Text, TouchableOpacity, View } from 'react-native';

import Close from '~/assets/svg/Close.svg';
import Filter from '~/assets/svg/Filter.svg';
import { useActiveTheme } from '~/hooks/colorScheme';
import { cn } from '~/utils/cx';

import { useAgendaFilterBarViewModel } from './agendaFilterBar.viewModel';

export function AgendaFilterBar() {
  const { colors } = useActiveTheme();
  const vm = useAgendaFilterBarViewModel();
  const isActive = vm.tags.length > 0;

  return (
    <View className={`mt-4`}>
      <View className={`flex-row items-center pr-2.5`}>
        <Text className={`flex-1 text-ink text-base font-robotoBold`}>Agenda</Text>
        <TouchableOpacity
          onPress={vm.openFilters}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={vm.label}
          hitSlop={6}
          className={cn(
            `w-9 h-9 rounded-full border items-center justify-center`,
            isActive ? `bg-action border-action` : `bg-surface border-stone`
          )}
        >
          <Filter width={16} height={16} color={isActive ? colors.onAction : colors.ink} />
          {isActive && (
            <View
              className={`absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full items-center justify-center bg-danger`}
            >
              <Text className={`text-surface text-[11px] font-robotoBold`}>{vm.tags.length}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>
      {isActive && (
        <View className={`flex-row flex-wrap gap-2 mt-2`}>
          {vm.tags.map(({ label, remove }) => (
            <TouchableOpacity
              key={label}
              onPress={remove}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={`Remover filtro ${label}`}
              hitSlop={4}
              className={`flex-row items-center min-h-[36px] px-3 rounded-full bg-tintBlue border border-stone`}
            >
              <Text className={`text-ink text-sm font-robotoMedium mr-1.5`}>{label}</Text>
              <Close width={16} height={16} color={colors.ink} />
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}
