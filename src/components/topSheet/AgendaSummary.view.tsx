import React from 'react';

import { Text, TouchableOpacity, View } from 'react-native';

import CloseEye from '~/assets/svg/CloseEye.svg';
import Eye from '~/assets/svg/Eye.svg';
import { useActiveTheme } from '~/hooks/colorScheme';
import { cn } from '~/utils/cx';

import { useAgendaSummaryViewModel } from './agendaSummary.viewModel';

export function AgendaSummary() {
  const { colors } = useActiveTheme();
  const vm = useAgendaSummaryViewModel();

  return (
    <View className={`w-full`}>
      <View className={`flex-row items-center gap-2`}>
        {vm.periods.map(({ key, label }) => {
          const isSelected = vm.period === key;
          return (
            <TouchableOpacity
              key={key}
              onPress={() => vm.setPeriod(key)}
              accessibilityRole="button"
              accessibilityLabel={`Resumo: ${label}`}
              accessibilityState={{ selected: isSelected }}
              className={cn(`px-3 py-1 rounded-full border`, isSelected ? `bg-action border-action` : `border-stone`)}
            >
              <Text className={cn(`text-xs font-robotoMedium`, isSelected ? `text-onAction` : `text-ink`)}>{label}</Text>
            </TouchableOpacity>
          );
        })}
        <Text className={`flex-1 text-right text-xs text-muted font-robotoRegular`} numberOfLines={1}>
          {vm.rangeLabel}
        </Text>
      </View>
      {vm.count === null ? (
        <Text className={`text-sm text-muted font-robotoRegular mt-2`}>{vm.emptyMessage}</Text>
      ) : (
        <View className={`flex-row items-center mt-2`}>
          <View className={`flex-1`}>
            <Text className={`text-xs text-muted font-robotoRegular`}>Atendimentos</Text>
            <Text className={`text-lg text-ink font-robotoBold`}>{vm.count}</Text>
          </View>
          <View className={`flex-1`}>
            <Text className={`text-xs text-muted font-robotoRegular`}>Valor previsto</Text>
            <Text className={`text-lg text-ink font-robotoBold`}>{vm.value}</Text>
          </View>
          <TouchableOpacity
            onPress={vm.toggleValue}
            accessibilityRole="button"
            accessibilityLabel={vm.isValueHidden ? 'Mostrar valores' : 'Esconder valores'}
            hitSlop={12}
          >
            {vm.isValueHidden ? (
              <CloseEye color={colors.ink} width={22} height={22} />
            ) : (
              <Eye color={colors.ink} width={22} height={22} />
            )}
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}
