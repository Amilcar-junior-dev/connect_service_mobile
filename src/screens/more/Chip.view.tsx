import React from 'react';
import { Text, TouchableOpacity } from 'react-native';

import { cn } from '~/utils/cx';

interface ChipProps {
  label: string;
  isSelected: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
}

export function Chip({ label, isSelected, onPress, accessibilityLabel = label }: ChipProps) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: isSelected }}
      className={cn(`px-3 py-2 rounded-full border`, isSelected ? `bg-action border-action` : `bg-surface border-stone/50`)}
    >
      <Text className={cn(`text-sm font-robotoMedium`, isSelected ? `text-onAction` : `text-ink`)}>{label}</Text>
    </TouchableOpacity>
  );
}
