import React, { useEffect } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import Services from '~/assets/svg/Services.svg';
import { CustomToggle } from '~/components/inputs/toggle/CustomToggle.view';
import { MoreDropdown } from '~/components/moreDropdown/MoreDropdown.view';
import { RetryMessage } from '~/components/retryMessage/RetryMessage.view';
import { SaveButton } from '~/components/saveButton/SaveButton.view';
import { useActiveTheme } from '~/hooks/colorScheme';

import { EmployeeSectionProps } from './employeeSection.types';
import { useEmployeeServicesViewModel } from './servicesSection.viewModel';

export function EmployeeServicesSection({ employee, isOpen, onToggle, onDirtyChange }: EmployeeSectionProps) {
  const { colors } = useActiveTheme();
  const vm = useEmployeeServicesViewModel(employee);

  useEffect(() => {
    onDirtyChange(vm.isDirty);
  }, [vm.isDirty, onDirtyChange]);

  const renderRow = (options: { name: string; label: string; value: boolean; onChange: () => void; hint?: string }) => (
    <View className={`flex-row items-center justify-between py-3 border-b border-divider`}>
      <View className={`flex-1 pr-3`}>
        <Text className={`text-ink text-sm font-robotoMedium`}>{options.name}</Text>
        {options.hint && <Text className={`text-muted text-xs font-robotoRegular`}>{options.hint}</Text>}
      </View>
      <CustomToggle accessibilityLabel={options.label} value={options.value} onValueChange={options.onChange} />
    </View>
  );

  return (
    <MoreDropdown
      title="Serviços"
      icon={<Services color={colors.ink} width={22} height={22} />}
      isOpen={isOpen}
      onPress={onToggle}
      badge={vm.isDirty ? 'Não salvo' : vm.hasNone ? 'Sem serviços' : undefined}
    >
      {vm.status === 'loading' && <ActivityIndicator accessibilityLabel="Carregando serviços" color={colors.action} />}
      {vm.status === 'error' && <RetryMessage message="Não foi possível carregar os serviços." onRetry={vm.load} />}
      {vm.status === 'ready' && vm.services.length === 0 && (
        <Text className={`text-muted text-sm font-robotoRegular`}>
          Nenhum serviço cadastrado. Os que você criar entram aqui.
        </Text>
      )}
      {vm.status === 'ready' && vm.services.length > 0 && (
        <View pointerEvents={vm.isSaving ? 'none' : 'auto'}>
          {vm.hasNone && (
            <Text className={`text-danger text-sm font-robotoRegular mb-2`}>
              Sem serviços: este profissional não vai aparecer para agendar.
            </Text>
          )}
          {renderRow({
            name: 'Todos os serviços',
            label: 'Faz todos os serviços',
            hint: 'Inclui os que você criar depois',
            value: vm.doesAll,
            onChange: vm.toggleAll,
          })}
          {vm.services.map(({ id, name, isSelected }) => (
            <React.Fragment key={id}>
              {renderRow({ name, label: `Faz ${name}`, value: isSelected, onChange: () => vm.toggleService(id) })}
            </React.Fragment>
          ))}
          <SaveButton label="Salvar serviços" onPress={vm.onSave} isSaving={vm.isSaving} disabled={!vm.canSave} />
        </View>
      )}
    </MoreDropdown>
  );
}
