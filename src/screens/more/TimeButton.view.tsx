import React from 'react';
import { Text, TouchableOpacity } from 'react-native';

import { cn } from '~/utils/cx';

interface TimeButtonProps {
  label: string;
  value: string;
  onPress: () => void;
  isActive?: boolean;
}

export function TimeButton({ label, value, onPress, isActive = false }: TimeButtonProps) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
      className={cn(`px-3 py-2 rounded-md border bg-surface`, isActive ? `border-action` : `border-stone/50`)}
    >
      <Text className={`text-ink text-sm font-robotoMedium`}>{value}</Text>
    </TouchableOpacity>
  );
}
