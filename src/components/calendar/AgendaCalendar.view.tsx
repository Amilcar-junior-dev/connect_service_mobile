import React, { memo } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';

import { ExpandableCalendar, LocaleConfig } from 'react-native-calendars';

import { useActiveTheme } from '~/hooks/colorScheme';
import { cn } from '~/utils/cx';

import { DayState, ExactDayProps } from './expandableCalendar.scheme';

LocaleConfig.locales['pt-br'] = {
  monthNames: ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'],
  monthNamesShort: ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'],
  dayNames: ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'],
  dayNamesShort: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
  today: 'Hoje'
};
LocaleConfig.defaultLocale = 'pt-br';

function renderDay(props: ExactDayProps) {
  const { date, state, marking, onPress } = props;

  const isSelected = state == DayState.SELECTED; 
  const isToday = state == DayState.TODAY;
  const isDisabled = state == DayState.DISABLED;

  let bgClass = `bg-transparent`; 
  let textClass = `text-ink`; 
  let borderClass = `border border-ink`;

  if (isSelected) {
    bgClass = `bg-ink`; 
    textClass = `text-surface`; 
    borderClass = `border border-ink`;
  } else if (isToday) {
    bgClass = `bg-accent`; 
    textClass = `text-onAccent`; 
    borderClass = `border border-accent`;
  } else if (!isDisabled && !isToday) {
    bgClass = `bg-tintBlue`;
  } else if (isDisabled) {
    textClass = `text-muted`;
    borderClass = `border border-stone`;
    bgClass = `bg-divider`;
  }

  return (
    <TouchableOpacity
      onPress={() => onPress?.(date)} 
      activeOpacity={0.7}
      className={`w-9 h-9 items-center justify-center rounded-lg shadow-sm ${bgClass} ${borderClass}`}
    >
      <Text className={`${textClass} text-sm font-robotoMedium`}>
        {date?.day}
      </Text>
      {marking?.marked && (
        <View
          testID={`marca-${date?.dateString}`}
          className={cn(`absolute bottom-0.5 w-1.5 h-1.5 rounded-full`, isSelected ? `bg-surface` : `bg-danger`)}
        />
      )}
    </TouchableOpacity>
  );
}

interface AgendaCalendarProps {
  /** Precisa manter a mesma referência enquanto os dias marcados não mudarem. */
  markedDates: Record<string, { marked: boolean }>;
}

/**
 * Em memo de propósito: a biblioteca mede o cabeçalho só na primeira renderização. Se a tela
 * atualizar antes da medida, como ao começar a busca da agenda, o calendário fica invisível.
 */
export const AgendaCalendar = memo(function AgendaCalendar({ markedDates }: AgendaCalendarProps) {
  const { colors } = useActiveTheme();
  return (
    <ExpandableCalendar
      firstDay={1} 
      style={{borderRadius:12,}}
      dayComponent={renderDay}
      disableWeekScroll
      markedDates={markedDates}
      theme={{
          dayTextColor: colors.ink,
          calendarBackground: colors.surface,
          textSectionTitleColor: colors.muted,
          textDisabledColor: colors.muted,
          todayTextColor: colors.onAccent, 
          todayBackgroundColor: colors.accent,
          selectedDayBackgroundColor: colors.ink,
          selectedDayTextColor: colors.surface,
          textDayFontFamily: 'Roboto_400Regular',
          textMonthFontFamily: 'Roboto_700Bold',
          textDayHeaderFontFamily: 'Roboto_700Bold',
          monthTextColor: colors.ink,
          arrowColor: colors.ink,
      }}
      disablePan={false} 
    />
  );
});
