import React from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';

import Exit from '~/assets/svg/Exit.svg';
import Trash from '~/assets/svg/Trash.svg';
import { FormScrollContainer } from '~/components/formScroll/FormScrollContainer';
import { MoreDropdown } from '~/components/moreDropdown/MoreDropdown.view';
import { RetryMessage } from '~/components/retryMessage/RetryMessage.view';
import { useActiveTheme } from '~/hooks/colorScheme';

import { BlocksSection } from './blocks/BlocksSection.view';
import { BookingRulesSection } from './bookingRules/BookingRulesSection.view';
import { HoursSection } from './hours/HoursSection.view';
import { MoreScreenProps, SectionKey, useMoreScreenViewModel } from './moreScreen.viewModel';
import { ProfileSection } from './profile/ProfileSection.view';
import { RemindersSection } from './reminders/RemindersSection.view';
import { TeamSection } from './team/TeamSection.view';

export function MoreScreen(props: MoreScreenProps) {
  const { colors, vars } = useActiveTheme();
  const vm = useMoreScreenViewModel(props);
  const section = (key: SectionKey) => ({
    isOpen: vm.openSection === key,
    onToggle: () => vm.toggleSection(key),
  });

  return (
    <View style={[vars]} className={`flex-1 bg-surface px-4`}>
      <SafeAreaView className={`flex-1`} edges={['top']}>
        <View className={`w-full flex-row items-center justify-center py-4`}>
          <Text className={`text-xl font-bold text-ink font-robotoBold`}>Configurações</Text>
        </View>

        <FormScrollContainer className={`flex-1 mt-2`}>
          {vm.hasLoadError && (
            <RetryMessage
              message={
                vm.company
                  ? 'Não foi possível atualizar. Estes são os últimos dados salvos, e não dá para alterar agora.'
                  : 'Não foi possível carregar os dados da empresa.'
              }
              onRetry={vm.fetchCompany}
            />
          )}
          <View className={`w-full gap-y-1`}>
            {vm.company ? (
              // A chave descarta tudo o que estava em edição quando outra empresa entra
              <React.Fragment key={vm.company.id}>
                <ProfileSection company={vm.company} {...section('dados')} />
                <HoursSection company={vm.company} {...section('horarios')} />
                <BlocksSection {...section('folgas')} />
                <BookingRulesSection company={vm.company} {...section('link')} onOpenSection={vm.showSection} />
              </React.Fragment>
            ) : (
              !vm.hasLoadError && (
                <ActivityIndicator accessibilityLabel="Carregando dados da empresa" color={colors.action} className={`py-8`} />
              )
            )}

            <TeamSection {...section('equipe')} />
            <RemindersSection {...section('avisos')} />

            <MoreDropdown
              title="Sair"
              icon={<Exit color={colors?.ink} width={22} height={22} />}
              isOpen={vm.openSection === 'sair'}
              onPress={() => vm.toggleSection('sair')}
            >
              <View className={`gap-2 items-center`}>
                <Text className={`text-muted text-sm text-center font-robotoRegular`}>Deseja realmente sair da sua conta?</Text>
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={vm.handleLogout}
                  className={`bg-danger py-2.5 w-full rounded-lg items-center justify-center mt-1 active:opacity-80`}
                >
                  <Text className={`text-surface font-semibold text-sm font-robotoMedium`}>Confirmar Logout</Text>
                </TouchableOpacity>
              </View>
            </MoreDropdown>

            <TouchableOpacity
              onPress={vm.openDeleteAccount}
              accessibilityRole="button"
              activeOpacity={0.7}
              className={`w-full flex-row items-center py-2 px-3`}
            >
              <View className={`mr-3 w-6 items-center justify-center`}>
                <Trash color={colors.danger} width={22} height={22} />
              </View>
              <Text className={`text-danger text-base font-robotoRegular flex-1`}>Excluir conta</Text>
            </TouchableOpacity>
          </View>

          {/* Espaço para a barra de abas */}
          <View className={`h-24`} />
        </FormScrollContainer>
      </SafeAreaView>
    </View>
  );
}
