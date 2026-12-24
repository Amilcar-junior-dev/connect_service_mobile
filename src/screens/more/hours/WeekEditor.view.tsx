import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';

import Copy from '~/assets/svg/Copy.svg';
import { CustomToggle } from '~/components/inputs/toggle/CustomToggle.view';
import { TimePickerModal } from '~/components/modals/timePicker/TimePickerModal.view';
import { useActiveTheme } from '~/hooks/colorScheme';
import { formatTime, getTime, TimeField, WEEK_DAYS } from '~/utils/workingHours';

import { TimeButton } from '../TimeButton.view';
import { WeekDraft } from './useWeekDraft';

interface WeekEditorProps {
  editor: WeekDraft;
  /** Dias em que a empresa não abre: não dá para abrir, só fechar o que já estava aberto. */
  lockedDays?: string[];
}

/** Dias da semana com expediente e intervalo. Usado pela empresa e por cada profissional. */
export function WeekEditor({ editor, lockedDays = [] }: WeekEditorProps) {
  const { colors } = useActiveTheme();

  const renderTime = (options: { dayKey: string; dayLabel: string; field: TimeField; name: string }) => {
    const { dayKey, dayLabel, field, name } = options;
    const { hours, minutes } = getTime(editor.week[dayKey], field);
    return (
      <TimeButton
        label={`${dayLabel}, ${name}`}
        value={formatTime(hours, minutes)}
        isActive={editor.target?.dayKey === dayKey && editor.target.field === field}
        onPress={() => editor.openPicker(dayKey, field)}
      />
    );
  };

  return (
    <>
      {editor.copyFromLabel && (
        <TouchableOpacity
          onPress={editor.copyToOthers}
          activeOpacity={0.7}
          accessibilityRole="button"
          className={`flex-row items-center self-start bg-accent px-3 py-2 rounded-full mb-2`}
        >
          <Copy color={colors.onAccent} width={16} height={16} />
          <Text className={`text-onAccent text-xs font-robotoMedium ml-1.5`}>
            Copiar {editor.copyFromLabel} para os outros dias
          </Text>
        </TouchableOpacity>
      )}

      {WEEK_DAYS.map(({ key, label }) => {
        const day = editor.week[key];
        const isLocked = lockedDays.includes(key);
        return (
          <View key={key} className={`py-3 border-b border-divider`}>
            <View className={`flex-row items-center justify-between`}>
              <Text className={`text-ink text-sm font-robotoMedium flex-1`}>{label}</Text>
              {!day.active && <Text className={`text-muted text-sm font-robotoRegular mr-3`}>{isLocked ? 'A empresa não abre' : 'Fechado'}</Text>}
              {(day.active || !isLocked) && (
                <CustomToggle accessibilityLabel={`${label}, aberto`} value={day.active} onValueChange={() => editor.toggleDay(key)} />
              )}
            </View>

            {day.active && !isLocked && (
              <View className={`mt-2 gap-y-2`}>
                <View className={`flex-row items-center gap-x-2`}>
                  <Text className={`text-muted text-sm font-robotoRegular w-20`}>Expediente</Text>
                  {renderTime({ dayKey: key, dayLabel: label, field: 'start', name: 'início' })}
                  <Text className={`text-muted text-sm`}>às</Text>
                  {renderTime({ dayKey: key, dayLabel: label, field: 'end', name: 'fim' })}
                </View>
                <View className={`flex-row items-center gap-x-2`}>
                  {day.break && (
                    <>
                      <Text className={`text-muted text-sm font-robotoRegular w-20`}>Intervalo</Text>
                      {renderTime({ dayKey: key, dayLabel: label, field: 'breakStart', name: 'início do intervalo' })}
                      <Text className={`text-muted text-sm`}>às</Text>
                      {renderTime({ dayKey: key, dayLabel: label, field: 'breakEnd', name: 'fim do intervalo' })}
                    </>
                  )}
                  <TouchableOpacity
                    onPress={() => editor.toggleBreak(key)}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel={`${label}, ${day.break ? 'remover' : 'adicionar'} intervalo`}
                    className={`py-2`}
                  >
                    <Text className={`text-sm font-robotoMedium ${day.break ? 'text-danger' : 'text-action'}`}>
                      {day.break ? 'Remover' : '+ Adicionar intervalo'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
            {editor.errors[key] && <Text className={`text-xs text-danger mt-2`}>{editor.errors[key]}</Text>}
          </View>
        );
      })}

      {editor.targetTime && (
        <TimePickerModal
          visible
          onClose={editor.closePicker}
          hours={editor.targetTime.hours}
          minutes={editor.targetTime.minutes}
          onTimeChange={editor.pickTime}
          minuteInterval={15}
        />
      )}
    </>
  );
}
