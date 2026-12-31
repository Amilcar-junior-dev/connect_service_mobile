import React from 'react';
import { Text, View } from 'react-native';

import { Chip } from '~/components/chip/Chip.view';

interface OptionGroupProps<Value extends string | number | boolean> {
  label: string;
  help?: string;
  options: { value: Value; label: string }[];
  /** Mais de um quando a escolha é múltipla. */
  selected: Value[];
  onPress: (value: Value) => void;
}

export function OptionGroup<Value extends string | number | boolean>({ label, help, options, selected, onPress }: OptionGroupProps<Value>) {
  return (
    <View>
      <Text className={`text-ink text-sm font-robotoMedium`}>{label}</Text>
      {help && <Text className={`text-muted text-xs font-robotoRegular`}>{help}</Text>}
      <View className={`flex-row flex-wrap gap-2 mt-2`}>
        {options.map((option) => (
          <Chip
            key={String(option.value)}
            label={option.label}
            accessibilityLabel={`${label}: ${option.label}`}
            isSelected={selected.includes(option.value)}
            onPress={() => onPress(option.value)}
          />
        ))}
      </View>
    </View>
  );
}
