import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';

interface RetryMessageProps {
  message: string;
  onRetry: () => void;
}

export function RetryMessage({ message, onRetry }: RetryMessageProps) {
  return (
    <View className={`p-3 rounded-lg border border-danger/40 bg-danger/5 my-2`}>
      <Text className={`text-ink text-sm font-robotoRegular`}>{message}</Text>
      <TouchableOpacity onPress={onRetry} activeOpacity={0.7} accessibilityRole="button" className={`self-start py-2`}>
        <Text className={`text-action text-sm font-robotoMedium`}>Tentar novamente</Text>
      </TouchableOpacity>
    </View>
  );
}
