import React from 'react';
import { ActivityIndicator, Text, TouchableOpacity } from 'react-native';

import { useActiveTheme } from '~/hooks/colorScheme';

type Variant = 'primary' | 'outline' | 'danger';

interface ActionButtonProps {
  label: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  isLoading?: boolean;
}

const BOX: Record<Variant, string> = {
  primary: `bg-action border-action`,
  outline: `border-action`,
  danger: `bg-danger border-danger`,
};
const LABEL: Record<Variant, string> = {
  primary: `text-onAction`,
  outline: `text-action`,
  danger: `text-surface`,
};

/** Botão de largura total das telas de conta. */
export function ActionButton({ label, onPress, variant = 'primary', disabled = false, isLoading = false }: ActionButtonProps) {
  const { colors } = useActiveTheme();
  const isBlocked = disabled || isLoading;

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={isBlocked}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isBlocked, busy: isLoading }}
      style={{ opacity: isBlocked ? 0.5 : 1 }}
      className={`w-full h-12 rounded-lg border items-center justify-center ${BOX[variant]}`}
    >
      {isLoading ? (
        <ActivityIndicator color={variant === 'outline' ? colors.action : variant === 'primary' ? colors.onAction : colors.surface} />
      ) : (
        <Text className={`text-base font-robotoBold ${LABEL[variant]}`}>{label}</Text>
      )}
    </TouchableOpacity>
  );
}
