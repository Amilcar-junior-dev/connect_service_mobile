import React from 'react';
import { Text, View } from 'react-native';

import PageAgendLink from '~/assets/svg/PageAgendLink.svg';
import { Chip } from '~/components/chip/Chip.view';
import { MoreDropdown } from '~/components/moreDropdown/MoreDropdown.view';
import { SaveButton } from '~/components/saveButton/SaveButton.view';
import { useActiveTheme } from '~/hooks/colorScheme';

import { SectionProps } from '../section.types';
import { RULE_FIELDS, useBookingRulesSectionViewModel } from './bookingRulesSection.viewModel';

export function BookingRulesSection({ company, isOpen, onToggle }: SectionProps) {
  const { colors } = useActiveTheme();
  const vm = useBookingRulesSectionViewModel(company);

  return (
    <MoreDropdown
      title="Agendamento pelo link"
      icon={<PageAgendLink color={colors.ink} width={22} height={22} />}
      isOpen={isOpen}
      onPress={onToggle}
      badge={vm.isDirty ? 'Não salvo' : undefined}
    >
      <View className={`gap-y-4`} pointerEvents={vm.isSaving ? 'none' : 'auto'}>
        {RULE_FIELDS.map(({ field, label, help, options }) => (
          <View key={field}>
            <Text className={`text-ink text-sm font-robotoMedium`}>{label}</Text>
            <Text className={`text-muted text-xs font-robotoRegular mb-2`}>{help}</Text>
            <View className={`flex-row flex-wrap gap-2`}>
              {options.map((option) => (
                <Chip
                  key={option.value}
                  label={option.label}
                  accessibilityLabel={`${label}: ${option.label}`}
                  isSelected={vm.rules[field] === option.value}
                  onPress={() => vm.select(field, option.value)}
                />
              ))}
            </View>
          </View>
        ))}
        <SaveButton label="Salvar regras" onPress={vm.onSave} isSaving={vm.isSaving} disabled={!vm.canSave} />
      </View>
    </MoreDropdown>
  );
}
