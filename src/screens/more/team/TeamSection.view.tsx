import React from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';

import Peoples from '~/assets/svg/Peoples.svg';
import Plus from '~/assets/svg/Plus.svg';
import { CardUser } from '~/components/cardUser/CardUser.view';
import { MoreDropdown } from '~/components/moreDropdown/MoreDropdown.view';
import { ResearchBar } from '~/components/researchBar/ResearchBar.view';
import { RetryMessage } from '~/components/retryMessage/RetryMessage.view';
import { useActiveTheme } from '~/hooks/colorScheme';

import { SectionProps } from '../section.types';
import { useTeamSectionViewModel } from './teamSection.viewModel';

export function TeamSection({ isOpen, onToggle }: Omit<SectionProps, 'company'>) {
  const { colors } = useActiveTheme();
  const vm = useTeamSectionViewModel(isOpen);

  return (
    <MoreDropdown title="Equipe" icon={<Peoples color={colors.ink} width={22} height={22} />} isOpen={isOpen} onPress={onToggle}>
      {vm.hasLoadError && (
        <RetryMessage
          message={
            vm.hasCache
              ? 'Não foi possível atualizar. Esta é a última equipe salva, e não dá para alterar agora.'
              : 'Não foi possível carregar a equipe.'
          }
          onRetry={vm.fetchEmployees}
        />
      )}
      {vm.isLoading && <ActivityIndicator accessibilityLabel="Carregando equipe" color={colors.action} />}

      {vm.hasCache && (
        <View className={`flex-row items-center mb-1`}>
          <ResearchBar data={vm.visible} onFilter={vm.setFound} placeholder="Pesquisar profissional" filterKeys={['name', 'phone']} />
        </View>
      )}
      <TouchableOpacity
        onPress={vm.addEmployee}
        disabled={!vm.canAdd}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel="Adicionar profissional"
        accessibilityState={{ disabled: !vm.canAdd }}
        className={`flex-row items-center py-3 self-start ${vm.canAdd ? '' : 'opacity-50'}`}
      >
        <Plus color={colors.ink} width={16} height={16} />
        <Text className={`text-ink text-sm font-robotoBold ml-2`}>Adicionar profissional</Text>
      </TouchableOpacity>

      {vm.hasCache && vm.cards.length === 0 && (
        <Text className={`text-muted text-sm font-robotoRegular text-center mt-2`}>Nenhum profissional encontrado</Text>
      )}
      {vm.cards.map(({ id, name, imageUrl, badge }) => (
        <CardUser key={id} name={name} imageUrl={imageUrl} badge={badge} onPress={() => vm.openEmployee(id)} />
      ))}

      {vm.hasInactive && (
        <TouchableOpacity onPress={vm.toggleInactive} activeOpacity={0.7} accessibilityRole="button" className={`self-start py-3`}>
          <Text className={`text-action text-sm font-robotoMedium`}>
            {vm.showInactive ? 'Ocultar desativados' : 'Mostrar desativados'}
          </Text>
        </TouchableOpacity>
      )}
    </MoreDropdown>
  );
}
