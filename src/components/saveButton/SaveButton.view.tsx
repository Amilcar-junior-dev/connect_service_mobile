import React from 'react';
import { ActivityIndicator, Text, TouchableOpacity } from 'react-native';

import { useActiveTheme } from '~/hooks/colorScheme';
import { cn } from '~/utils/cx';

interface SaveButtonProps {
  label: string;
  onPress: () => void;
  isSaving: boolean;
  disabled?: boolean;
}

export function SaveButton({ label, onPress, isSaving, disabled = false }: SaveButtonProps) {
  const { colors } = useActiveTheme();
  const isDisabled = disabled || isSaving;

  return (
    <TouchableOpacity
      onPress={() => {
        onPress();
      }}
      disabled={isDisabled}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: isSaving }}
      className={cn(`bg-action py-3 rounded-lg items-center justify-center mt-4`, disabled && `opacity-50`)}
    >
      {isSaving ? (
        <ActivityIndicator color={colors.onAction} />
      ) : (
        <Text className={`text-onAction text-sm font-robotoMedium`}>{label}</Text>
      )}
    </TouchableOpacity>
  );
}
