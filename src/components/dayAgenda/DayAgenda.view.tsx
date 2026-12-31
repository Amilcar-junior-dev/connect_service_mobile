import React from 'react';

import { Text, TouchableOpacity, View } from 'react-native';

import ArrowDown from '~/assets/svg/ArrowDown.svg';
import Plus from '~/assets/svg/Plus.svg';
import { AppointmentCard } from '~/components/appointmentCard/Appointment.view';
import { Collapse } from '~/components/collapse/Collapse.view';
import { useActiveTheme } from '~/hooks/colorScheme';
import { Appointment } from '~/models/appointment.model';

interface DayAgendaProps {
  title: string;
  summary: string;
  isOpen: boolean;
  appointments: Appointment[];
  emptyMessage: string;
  showEmployee: boolean;
  isValueHidden: boolean;
  onToggle: () => void;
  onAdd: () => void;
}

/** Um dia da agenda da Home, que abre para mostrar os agendamentos dele. */
export function DayAgenda(props: DayAgendaProps) {
  const { title, summary, isOpen, appointments, emptyMessage, showEmployee, isValueHidden, onToggle, onAdd } = props;
  const { colors } = useActiveTheme();

  return (
    <View className={`mt-2`}>
      <View className={`flex-row items-center bg-surface rounded-lg border border-stone overflow-hidden pr-2.5`}>
        <View className={`w-1.5 self-stretch bg-ink`} />
        <TouchableOpacity
          onPress={onToggle}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={`${title}, ${summary}`}
          accessibilityState={{ expanded: isOpen }}
          className={`flex-1 flex-row items-center min-h-[56px] px-2.5`}
        >
          <View className={`flex-1`}>
            <Text className={`text-ink text-base font-robotoBold`} numberOfLines={1}>{title}</Text>
            <Text className={`text-muted text-sm font-robotoRegular`}>{summary}</Text>
          </View>
          {/* Em style: ligar uma classe de rotação com a tela aberta quebra o NativeWind */}
          <View className={`mx-2.5`} style={{ transform: [{ rotate: isOpen ? '180deg' : '0deg' }] }}>
            <ArrowDown height={7} width={13} color={colors.ink} />
          </View>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={onAdd}
          accessibilityRole="button"
          accessibilityLabel={`Novo agendamento: ${title}`}
          hitSlop={6}
          className={`w-9 h-9 rounded-full bg-action items-center justify-center`}
        >
          <Plus height={14} width={14} color={colors.onAction} />
        </TouchableOpacity>
      </View>
      <Collapse isOpen={isOpen}>
        <View className={`pl-2.5`}>
          {appointments.length === 0 && (
            <Text className={`text-ink text-sm font-robotoRegular text-center py-4`}>{emptyMessage}</Text>
          )}
          {appointments.map((item) => (
            <AppointmentCard key={item.id} appointment={item} showEmployee={showEmployee} isValueHidden={isValueHidden} />
          ))}
        </View>
      </Collapse>
    </View>
  );
}
