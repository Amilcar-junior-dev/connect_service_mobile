import React from 'react';
import { Text, View } from 'react-native';

import Clock from '~/assets/svg/Clock.svg';
import { FutureAppointments } from '~/components/futureAppointments/FutureAppointments.view';
import { MoreDropdown } from '~/components/moreDropdown/MoreDropdown.view';
import { SaveButton } from '~/components/saveButton/SaveButton.view';
import { useActiveTheme } from '~/hooks/colorScheme';

import { SectionProps } from '../section.types';
import { useHoursSectionViewModel } from './hoursSection.viewModel';
import { WeekEditor } from './WeekEditor.view';

export function HoursSection({ company, isOpen, onToggle }: SectionProps) {
  const { colors } = useActiveTheme();
  const vm = useHoursSectionViewModel(company);

  return (
    <MoreDropdown
      title="Horários de atendimento"
      icon={<Clock color={colors.ink} width={22} height={22} />}
      isOpen={isOpen}
      onPress={onToggle}
      badge={vm.isDirty ? 'Não salvo' : undefined}
    >
      <View pointerEvents={vm.isSaving ? 'none' : 'auto'}>
        <WeekEditor editor={vm.editor} />

        {vm.editor.isAllClosed && (
          <Text className={`text-sm text-muted font-robotoRegular mt-3`}>
            Todos os dias estão fechados: ninguém vai conseguir agendar.
          </Text>
        )}
        <SaveButton label="Salvar horários" onPress={vm.onSave} isSaving={vm.isSaving} disabled={!vm.canSave} />
        <FutureAppointments
          list={vm.affected}
          message="Estes agendamentos ficaram fora do horário novo e continuam marcados. Toque em cada um para remarcar ou cancelar:"
          doneMessage="Nenhum agendamento ficou fora do horário novo."
          showEmployee
        />
      </View>
    </MoreDropdown>
  );
}
