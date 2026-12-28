import React, { useEffect } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';

import Clock from '~/assets/svg/Clock.svg';
import { FutureAppointments } from '~/components/futureAppointments/FutureAppointments.view';
import { MoreDropdown } from '~/components/moreDropdown/MoreDropdown.view';
import { SaveButton } from '~/components/saveButton/SaveButton.view';
import { useActiveTheme } from '~/hooks/colorScheme';
import { Company } from '~/models/company.model';
import { WeekEditor } from '~/screens/more/hours/WeekEditor.view';

import { EmployeeSectionProps } from './employeeSection.types';
import { useEmployeeHoursViewModel } from './hoursSection.viewModel';

interface HoursSectionProps extends EmployeeSectionProps {
  company: Company;
}

export function EmployeeHoursSection({ employee, company, isOpen, onToggle, onDirtyChange }: HoursSectionProps) {
  const { colors } = useActiveTheme();
  const vm = useEmployeeHoursViewModel(employee, company);

  useEffect(() => {
    onDirtyChange(vm.isDirty);
  }, [vm.isDirty, onDirtyChange]);

  const renderLink = (label: string, onPress: () => void, canPress = vm.canSave) => (
    <TouchableOpacity
      onPress={onPress}
      disabled={!canPress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !canPress }}
      className={`self-start py-3 ${canPress ? '' : 'opacity-50'}`}
    >
      <Text className={`text-action text-sm font-robotoMedium`}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <MoreDropdown
      title="Horário"
      icon={<Clock color={colors.ink} width={22} height={22} />}
      isOpen={isOpen}
      onPress={onToggle}
      badge={vm.isDirty ? 'Não salvo' : undefined}
    >
      {vm.hasOwn ? (
        <View pointerEvents={vm.isSaving ? 'none' : 'auto'}>
          {renderLink('Voltar a seguir a empresa', vm.onFollowCompany)}
          {vm.reducedDays.length > 0 && (
            <View className={`p-3 rounded-lg border border-danger/40 bg-danger/5 mb-2`}>
              <Text className={`text-ink text-sm font-robotoMedium`}>
                O horário da empresa mudou. Nestes dias, vale só a parte que cabe:
              </Text>
              {vm.reducedDays.map((day) => (
                <Text key={day} className={`text-ink text-sm font-robotoRegular mt-1`}>
                  {day}
                </Text>
              ))}
            </View>
          )}
          <WeekEditor editor={vm.editor} lockedDays={vm.lockedDays} />
          <SaveButton label="Salvar horário" onPress={vm.onSave} isSaving={vm.isSaving} disabled={!vm.canSave} />
        </View>
      ) : (
        <View>
          <Text className={`text-ink text-sm font-robotoMedium mb-1`}>Segue o horário da empresa</Text>
          {vm.companyDays.map((day) => (
            <Text key={day} className={`text-muted text-sm font-robotoRegular mt-1`}>
              {day}
            </Text>
          ))}
          {renderLink('Definir horário próprio', vm.startOwn, vm.canStartOwn)}
        </View>
      )}
      <FutureAppointments
        list={vm.affected}
        message="Estes agendamentos ficaram fora do horário novo e continuam marcados. Toque em cada um para remarcar ou cancelar:"
        doneMessage="Nenhum agendamento ficou fora do horário novo."
      />
    </MoreDropdown>
  );
}
