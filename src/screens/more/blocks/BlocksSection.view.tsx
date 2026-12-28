import React, { useEffect } from 'react';
import { FormProvider } from 'react-hook-form';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';

import Calendar from '~/assets/svg/Calendar.svg';
import Trash from '~/assets/svg/Trash.svg';
import { Chip } from '~/components/chip/Chip.view';
import { FutureAppointments } from '~/components/futureAppointments/FutureAppointments.view';
import { TextInputComponent } from '~/components/inputs/textInput/CustomTextInput.view';
import { TimePickerModal } from '~/components/modals/timePicker/TimePickerModal.view';
import { MoreDropdown } from '~/components/moreDropdown/MoreDropdown.view';
import { RetryMessage } from '~/components/retryMessage/RetryMessage.view';
import { SaveButton } from '~/components/saveButton/SaveButton.view';
import { useActiveTheme } from '~/hooks/colorScheme';

import { SectionProps } from '../section.types';
import { TimeButton } from '../TimeButton.view';
import { describeBlock, useBlocksSectionViewModel } from './blocksSection.viewModel';

interface BlocksSectionProps extends Omit<SectionProps, 'company'> {
  /** Sem ele, as folgas valem para a empresa toda. */
  employeeId?: string;
  title?: string;
  onDirtyChange?: (isDirty: boolean) => void;
}

export function BlocksSection({ isOpen, onToggle, employeeId, title = 'Folgas e bloqueios', onDirtyChange }: BlocksSectionProps) {
  const { colors } = useActiveTheme();
  const vm = useBlocksSectionViewModel(employeeId);

  useEffect(() => {
    onDirtyChange?.(vm.isDirty);
  }, [vm.isDirty, onDirtyChange]);

  return (
    <>
      <MoreDropdown
        title={title}
        icon={<Calendar color={colors.ink} width={22} height={22} />}
        isOpen={isOpen}
        onPress={onToggle}
        badge={vm.isDirty ? 'Não salvo' : undefined}
      >
        <View pointerEvents={vm.isBusy ? 'none' : 'auto'}>
          {vm.status === 'loading' && <ActivityIndicator color={colors.action} />}
          {vm.status === 'error' && <RetryMessage message="Não foi possível carregar as folgas." onRetry={vm.load} />}
          {vm.status === 'ready' && vm.blocks.length === 0 && (
            <Text className={`text-muted text-sm font-robotoRegular`}>Nenhuma folga programada.</Text>
          )}
          {vm.blocks.map((block) => (
            <View key={block.id} className={`flex-row items-center justify-between py-3 border-b border-divider`}>
              <View className={`flex-1 pr-3`}>
                <Text className={`text-ink text-sm font-robotoMedium`}>{describeBlock(block)}</Text>
                {block.reason && <Text className={`text-muted text-sm font-robotoRegular`}>{block.reason}</Text>}
              </View>
              <TouchableOpacity
                onPress={() => vm.onDelete(block)}
                disabled={!vm.canSave}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={`Excluir folga de ${describeBlock(block)}`}
                className={`p-3 ${vm.canSave ? '' : 'opacity-50'}`}
              >
                <Trash color={colors.danger} width={18} height={18} />
              </TouchableOpacity>
            </View>
          ))}

          <FormProvider {...vm.methods}>
            <Text className={`text-ink text-base font-robotoMedium mt-4 mb-2`}>Nova folga</Text>
            <View className={`flex-row justify-between`}>
              <TextInputComponent
                name="startDate"
                label="Início"
                placeholder="DD/MM/AAAA"
                maskType="date"
                keyboardType="numeric"
                containerClass={`w-[48%]`}
                isRequire
              />
              <TextInputComponent
                name="endDate"
                label="Fim (opcional)"
                placeholder="Mesmo dia"
                maskType="date"
                keyboardType="numeric"
                containerClass={`w-[48%]`}
              />
            </View>
            <View className={`flex-row gap-x-2 mb-3`}>
              <Chip label="Dia inteiro" isSelected={vm.isAllDay} onPress={() => vm.setIsAllDay(true)} />
              <Chip label="Só um período" isSelected={!vm.isAllDay} onPress={() => vm.setIsAllDay(false)} />
            </View>
            {!vm.isAllDay && (
              <View className={`mb-3`}>
                <View className={`flex-row items-center gap-x-2`}>
                  <TimeButton label="Início da folga" value={vm.startTime} onPress={() => vm.openPicker('startTime')} />
                  <Text className={`text-muted text-sm`}>às</Text>
                  <TimeButton label="Fim da folga" value={vm.endTime} onPress={() => vm.openPicker('endTime')} />
                </View>
                {vm.timeError && <Text className={`text-xs text-danger mt-2`}>{vm.timeError}</Text>}
              </View>
            )}
            <TextInputComponent name="reason" label="Motivo (opcional)" placeholder="Ex.: férias" maxLength={60} />
          </FormProvider>
          <SaveButton label="Adicionar folga" onPress={vm.onCreate} isSaving={vm.isBusy} disabled={!vm.canCreate} />
          <FutureAppointments
            list={vm.affected}
            message="Estes agendamentos caem na folga e continuam marcados. Toque em cada um para remarcar ou cancelar:"
            doneMessage="Nenhum agendamento cai nesta folga."
            showEmployee={!employeeId}
          />
        </View>
      </MoreDropdown>

      {vm.timeField && (
        <TimePickerModal
          visible
          onClose={vm.closePicker}
          hours={vm.pickerTime.hours}
          minutes={vm.pickerTime.minutes}
          onTimeChange={vm.pickTime}
          minuteInterval={15}
        />
      )}
    </>
  );
}
