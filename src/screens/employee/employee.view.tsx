import React from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';

import ArrowLeft from '~/assets/svg/ArrowLeft.svg';
import Peoples from '~/assets/svg/Peoples.svg';
import { FormScrollContainer } from '~/components/formScroll/FormScrollContainer';
import { FutureAppointments } from '~/components/futureAppointments/FutureAppointments.view';
import { MoreDropdown } from '~/components/moreDropdown/MoreDropdown.view';
import { RetryMessage } from '~/components/retryMessage/RetryMessage.view';
import { SaveButton } from '~/components/saveButton/SaveButton.view';
import { useActiveTheme } from '~/hooks/colorScheme';
import { BlocksSection } from '~/screens/more/blocks/BlocksSection.view';

import { EmployeeSection, useEmployeeScreenViewModel } from './employee.viewModel';
import { EmployeeHoursSection } from './HoursSection.view';
import { EmployeeProfileSection } from './ProfileSection.view';
import { EmployeeServicesSection } from './ServicesSection.view';

export function EmployeeScreen({ employeeId }: { employeeId: string }) {
  const { colors, vars } = useActiveTheme();
  const vm = useEmployeeScreenViewModel(employeeId);
  const { employee, company } = vm;
  const section = (key: EmployeeSection) => ({
    isOpen: vm.openSection === key,
    onToggle: () => vm.toggleSection(key),
  });

  return (
    <View style={[vars]} className={`flex-1 bg-surface px-4`}>
      <SafeAreaView className={`flex-1`} edges={['top']}>
        <View className={`w-full flex-row items-center py-4`}>
          <TouchableOpacity
            onPress={vm.goBack}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Voltar"
            hitSlop={12}
            className={`w-8`}
          >
            <ArrowLeft width={24} height={24} color={colors.ink} />
          </TouchableOpacity>
          <Text className={`flex-1 text-xl text-center text-ink font-robotoBold`} numberOfLines={1}>
            {employee?.name ?? 'Profissional'}
          </Text>
          <View className={`w-8`} />
        </View>

        <FormScrollContainer className={`flex-1 mt-2`}>
          {vm.hasLoadError && (
            <RetryMessage
              message={
                vm.hasStaleData
                  ? 'Não foi possível atualizar. Estes são os últimos dados salvos, e não dá para alterar agora.'
                  : 'Não foi possível carregar o profissional.'
              }
              onRetry={vm.load}
            />
          )}
          {vm.status === 'loading' && (
            <ActivityIndicator accessibilityLabel="Carregando profissional" color={colors.action} className={`py-8`} />
          )}
          {vm.status === 'empty' && !vm.hasLoadError && (
            <Text className={`text-muted text-sm text-center font-robotoRegular`}>Profissional não encontrado</Text>
          )}

          {employee && company && (
            <View className={`w-full gap-y-1`}>
              {!employee.active && (
                <Text className={`text-ink text-sm font-robotoMedium py-2`}>Desativado: não aparece para agendar.</Text>
              )}
              <EmployeeProfileSection
                employee={employee}
                ownerPhoto={company.avatar_url}
                onDirtyChange={vm.onDirtyChange.dados}
                {...section('dados')}
              />
              <EmployeeServicesSection employee={employee} onDirtyChange={vm.onDirtyChange.servicos} {...section('servicos')} />
              <EmployeeHoursSection
                employee={employee}
                company={company}
                onDirtyChange={vm.onDirtyChange.horario}
                {...section('horario')}
              />
              <BlocksSection
                title="Folgas"
                employeeId={employee.id}
                onDirtyChange={vm.onDirtyChange.folgas}
                {...section('folgas')}
              />
              <MoreDropdown
                title={employee.active ? 'Desativar' : 'Reativar'}
                icon={<Peoples color={colors.ink} width={22} height={22} />}
                isOpen={vm.openSection === 'situacao'}
                onPress={() => vm.toggleSection('situacao')}
              >
                <Text className={`text-muted text-sm font-robotoRegular`}>
                  {vm.isOnlyActive
                    ? 'É o único profissional ativo. Adicione ou reative outro antes de desativar.'
                    : employee.active
                      ? 'Some das escolhas, mas o histórico continua.'
                      : 'Volta a aparecer para agendar, com os mesmos serviços e horário.'}
                </Text>
                {!vm.isOnlyActive && (
                  <SaveButton
                    label={employee.active ? 'Desativar profissional' : 'Reativar profissional'}
                    onPress={employee.active ? vm.confirmDeactivate : vm.reactivate}
                    isSaving={vm.isSaving}
                    disabled={!vm.canSave}
                  />
                )}
                {employee.active && (
                  <FutureAppointments
                    list={vm.futureAppointments}
                    message="Toque em cada um para remarcar, trocar o profissional ou cancelar:"
                    doneMessage="Nenhum agendamento futuro. Já dá para desativar."
                  />
                )}
              </MoreDropdown>
            </View>
          )}
          <View className={`h-12`} />
        </FormScrollContainer>
      </SafeAreaView>
    </View>
  );
}
