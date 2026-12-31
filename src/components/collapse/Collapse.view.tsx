import React, { useEffect, useState } from 'react';

import { View } from 'react-native';

import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

const DURATION = 250;

interface CollapseProps {
  isOpen: boolean;
  children: React.ReactNode;
}

/** Abre e fecha o conteúdo no lugar, animando a altura. Fechado, o conteúdo não existe na tela. */
export function Collapse({ isOpen, children }: CollapseProps) {
  const [height, setHeight] = useState(0);
  const [isRendered, setIsRendered] = useState(isOpen);
  const progress = useSharedValue(isOpen ? 1 : 0);

  // Quem pede menos movimento no celular vê a mudança sem animação: é o padrão do withTiming
  useEffect(() => {
    progress.value = withTiming(isOpen ? 1 : 0, { duration: DURATION, easing: Easing.out(Easing.quad) });
    if (isOpen) {
      setIsRendered(true);
      return undefined;
    }
    const timer = setTimeout(() => setIsRendered(false), DURATION);
    return () => clearTimeout(timer);
  }, [isOpen, progress]);

  const style = useAnimatedStyle(
    () => ({ height: progress.value * height, opacity: progress.value, overflow: 'hidden' }),
    [height]
  );

  if (!isOpen && !isRendered) return null;
  return (
    <Animated.View
      style={style}
      pointerEvents={isOpen ? 'auto' : 'none'}
      accessibilityElementsHidden={!isOpen}
      importantForAccessibility={isOpen ? 'auto' : 'no-hide-descendants'}
    >
      {/* Solto do pai para medir a altura real durante a animação */}
      <View className={`absolute top-0 left-0 right-0`} onLayout={(event) => setHeight(event.nativeEvent.layout.height)}>
        {children}
      </View>
    </Animated.View>
  );
}
