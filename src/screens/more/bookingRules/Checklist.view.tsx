import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';

import { Company } from '~/models/company.model';

import { SectionKey } from '../moreScreen.viewModel';
import { useChecklistViewModel } from './checklist.viewModel';

interface ChecklistProps {
  company: Company;
  isOpen: boolean;
  onOpenSection: (section: SectionKey) => void;
}

export function Checklist(props: ChecklistProps) {
  const items = useChecklistViewModel(props);
  if (items.length === 0) return null;

  const renderLink = ({ label, accessibilityLabel = label, onPress }: { label: string; accessibilityLabel?: string; onPress: () => void }) => (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      className={`py-2 mr-6`}
    >
      <Text className={`text-action text-sm font-robotoMedium`}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <View className={`p-3 rounded-lg border border-warning bg-surface`}>
      <Text className={`text-ink text-sm font-robotoBold mb-1`}>Antes de divulgar</Text>
      {items.map(({ text, shortcut, onOpen, onReviewed }) => (
        <View key={text} className={`mt-1`}>
          <Text className={`text-ink text-sm font-robotoRegular`}>{text}</Text>
          <View className={`flex-row flex-wrap`}>
            {renderLink({ label: shortcut, onPress: onOpen })}
            {onReviewed && renderLink({ label: 'Já conferi', accessibilityLabel: `Já conferi: ${text}`, onPress: onReviewed })}
          </View>
        </View>
      ))}
    </View>
  );
}
