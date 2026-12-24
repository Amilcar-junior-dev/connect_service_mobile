import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';

import Clock from '~/assets/svg/Clock.svg';
import Copy from '~/assets/svg/Copy.svg';
import { CustomToggle } from '~/components/inputs/toggle/CustomToggle.view';
import { TimePickerModal } from '~/components/modals/timePicker/TimePickerModal.view';
import { MoreDropdown } from '~/components/moreDropdown/MoreDropdown.view';
import { useActiveTheme } from '~/hooks/colorScheme';
import { formatTime, getTime, TimeField, WEEK_DAYS } from '~/utils/workingHours';

import { SaveButton } from '../SaveButton.view';
import { SectionProps } from '../section.types';
import { TimeButton } from '../TimeButton.view';
import { useHoursSectionViewModel } from './hoursSection.viewModel';

export function HoursSection({ company, isOpen, onToggle }: SectionProps) {
  const { colors } = useActiveTheme();
  const vm = useHoursSectionViewModel(company);

  const renderTime = (options: { dayKey: string; dayLabel: string; field: TimeField; name: string }) => {
    const { dayKey, dayLabel, field, name } = options;
    const { hours, minutes } = getTime(vm.week[dayKey], field);
    return (
      <TimeButton
        label={`${dayLabel}, ${name}`}
        value={formatTime(hours, minutes)}
        isActive={vm.target?.dayKey === dayKey && vm.target.field === field}
        onPress={() => vm.openPicker(dayKey, field)}
      />
    );
  };

  return (
    <>
      <MoreDropdown
        title="Horários de atendimento"
        icon={<Clock color={colors.ink} width={22} height={22} />}
        isOpen={isOpen}
        onPress={onToggle}
        badge={vm.isDirty ? 'Não salvo' : undefined}
      >
        <View pointerEvents={vm.isSaving ? 'none' : 'auto'}>
          {vm.copyFromLabel && (
            <TouchableOpacity
              onPress={vm.copyToOthers}
              activeOpacity={0.7}
              accessibilityRole="button"
              className={`flex-row items-center self-start bg-accent px-3 py-2 rounded-full mb-2`}
            >
              <Copy color={colors.onAccent} width={16} height={16} />
              <Text className={`text-onAccent text-xs font-robotoMedium ml-1.5`}>
                Copiar {vm.copyFromLabel} para os outros dias
              </Text>
            </TouchableOpacity>
          )}

          {WEEK_DAYS.map(({ key, label }) => {
            const day = vm.week[key];
            return (
              <View key={key} className={`py-3 border-b border-divider`}>
                <View className={`flex-row items-center justify-between`}>
                  <Text className={`text-ink text-sm font-robotoMedium flex-1`}>{label}</Text>
                  {!day.active && <Text className={`text-muted text-sm font-robotoRegular mr-3`}>Fechado</Text>}
                  <CustomToggle accessibilityLabel={`${label}, aberto`} value={day.active} onValueChange={() => vm.toggleDay(key)} />
                </View>

                {day.active && (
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
                        onPress={() => vm.toggleBreak(key)}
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
                {vm.errors[key] && <Text className={`text-xs text-danger mt-2`}>{vm.errors[key]}</Text>}
              </View>
            );
          })}

          {vm.isAllClosed && (
            <Text className={`text-sm text-muted font-robotoRegular mt-3`}>
              Todos os dias estão fechados: ninguém vai conseguir agendar.
            </Text>
          )}
          <SaveButton label="Salvar horários" onPress={vm.onSave} isSaving={vm.isSaving} disabled={!vm.canSave} />
        </View>
      </MoreDropdown>

      {vm.targetTime && (
        <TimePickerModal
          visible
          onClose={vm.closePicker}
          hours={vm.targetTime.hours}
          minutes={vm.targetTime.minutes}
          onTimeChange={vm.pickTime}
          minuteInterval={15}
        />
      )}
    </>
  );
}
