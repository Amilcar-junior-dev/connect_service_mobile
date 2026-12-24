import React, { useState, useEffect } from 'react';
import { Keyboard, View, Text, TouchableOpacity } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
  cancelAnimation,
} from 'react-native-reanimated';
import { useActiveTheme } from '~/hooks/colorScheme';
import { cn } from '~/utils/cx';

export interface MoreDropdownProps {
  title: string;
  icon: React.ReactNode;
  isOpen: boolean;
  onPress: () => void;
  /** Aviso curto ao lado do título, visível também com a seção fechada. */
  badge?: string;
  children?: React.ReactNode;
}

export function MoreDropdown({
  title,
  icon,
  isOpen,
  onPress,
  badge,
  children,
}: MoreDropdownProps) {
  const { colors } = useActiveTheme();
  const [measuredHeight, setMeasuredHeight] = useState(0);
  const animation = useSharedValue(0);

  useEffect(() => {
    animation.value = withTiming(isOpen ? 1 : 0, {
      duration: 300,
      easing: Easing.out(Easing.quad),
    });
  }, [isOpen]);

  useEffect(() => {
    return () => {
      cancelAnimation(animation);
    };
  }, []);

  const animatedContentStyle = useAnimatedStyle(() => {
    return {
      height: animation.value * measuredHeight,
      opacity: animation.value,
      overflow: 'hidden',
    };
  }, [measuredHeight]);

  return (
    <View className={`w-full`}>
      <TouchableOpacity
        onPress={() => {
          // Sem isto, o teclado continuaria aberto em um campo escondido
          Keyboard.dismiss();
          onPress();
        }}
        accessibilityRole="button"
        accessibilityState={{ expanded: isOpen }}
        activeOpacity={0.7}
        className={cn(
          `w-full flex-row items-center py-2 px-3 rounded-lg border-b border-transparent transition-all duration-200`,
          isOpen ? `bg-stone/30` : ``
        )}
      >
        <View className={`mr-3 w-6 items-center justify-center`}>
          {icon}
        </View>
        <Text className={`text-ink text-base font-normal font-robotoRegular flex-1`}>
          {title}
        </Text>
        {badge && <Text className={`text-xs text-ink font-robotoMedium ml-2`}>{badge}</Text>}
      </TouchableOpacity>

      {!isOpen && (
        <View className={`w-full`}>
          <View className={`border-b border-stone/50`} />
        </View>
      )}

      {children && (
        <Animated.View
          style={animatedContentStyle}
          pointerEvents={isOpen ? 'auto' : 'none'}
          accessibilityElementsHidden={!isOpen}
          importantForAccessibility={isOpen ? 'auto' : 'no-hide-descendants'}
        >
          {/* Solto do pai para medir a altura real mesmo com a seção fechada */}
          <View
            className={`absolute top-0 left-0 right-0`}
            onLayout={(e) => setMeasuredHeight(e.nativeEvent.layout.height)}
          >
            <View className={`px-4 py-3 bg-stone/5 rounded-b-lg`}>{children}</View>
          </View>
        </Animated.View>
      )}
    </View>
  );
}
