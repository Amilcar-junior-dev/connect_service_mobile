import React, { useEffect, useState } from "react";
import { View, Dimensions, Text, TouchableOpacity, Platform, Image } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  interpolate,
  Extrapolation,
  SharedValue,
} from "react-native-reanimated";
import {
  Gesture,
  GestureDetector,
  type GestureUpdateEvent,
  type PanGestureHandlerEventPayload,
} from "react-native-gesture-handler";

import Notification from '~/assets/svg/Notification.svg';

import { useActiveTheme } from "~/hooks/colorScheme";
import { useAuthStore } from "~/store/useAuthStore";
import { useCompanyStore } from "~/store/useCompanyStore";
import { useOnboardingStore } from "~/store/useOnboardingStore";
import { supabase } from "~/lib/supabase";
import { remoteImage } from "~/utils/remoteImage";

interface TopSheetProps {
  translateY: SharedValue<number>;
}

export function TopSheet({ translateY }: TopSheetProps) {
  const { height } = Dimensions.get("window");
  const insets = useSafeAreaInsets();
  const { colors } = useActiveTheme();

  const email = useAuthStore((state) => state.user?.email);
  const company = useCompanyStore((state) => state.company);
  const storeAvatar = useOnboardingStore((state) => state.avatarUrl);
  const storeName = useOnboardingStore((state) => state.firstName);
  const storeWorkplace = useOnboardingStore((state) => state.workplaceName);

  const [metaAvatar, setMetaAvatar] = useState('');
  const [metaName, setMetaName] = useState('');

  useEffect(() => {
    let isCurrent = true;
    const loadUserProfile = async () => {
      setMetaAvatar('');
      setMetaName('');
      const { data } = await supabase.auth.getUser();
      if (!isCurrent) return;
      setMetaAvatar(data?.user?.user_metadata?.avatar_url ?? '');
      setMetaName(data?.user?.user_metadata?.full_name ?? '');
    };
    // Sem o perfil, o topo mostra o nome padrão
    loadUserProfile().catch(() => undefined);
    return () => {
      isCurrent = false;
    };
  }, [email]);

  // Com a empresa carregada, ela manda: uma foto removida não pode voltar pelo perfil antigo
  const avatarUri = company ? remoteImage(company.avatar_url) : remoteImage(storeAvatar) || remoteImage(metaAvatar);
  const displayName = company?.company_name || storeWorkplace || storeName || metaName || 'Connect Service';

  const statusBarHeight = insets.top;
  const EXPANDED_HEIGHT = height * (Platform.OS === 'android' ? 0.27 : 0.25);
  const COLLAPSED_HEIGHT = 130;

  const MAX_TRANSLATE_Y = 0;
  const MIN_TRANSLATE_Y = -(EXPANDED_HEIGHT - COLLAPSED_HEIGHT);

  const context = useSharedValue(0);

  const summaryAnimatedStyle = useAnimatedStyle(() => {
    const opacity = interpolate(
      translateY.value,
      [MIN_TRANSLATE_Y, MAX_TRANSLATE_Y],
      [0, 1],
      Extrapolation.CLAMP
    );
    const scale = interpolate(
      translateY.value,
      [MIN_TRANSLATE_Y, MAX_TRANSLATE_Y],
      [0.85, 1],
      Extrapolation.CLAMP
    );

    const translateYItems = interpolate(
      translateY.value,
      [MIN_TRANSLATE_Y, MAX_TRANSLATE_Y],
      [-10, 0],
      Extrapolation.CLAMP
    );

    return {
      opacity,
      transform: [{ translateY: translateYItems }, { scale }],
    };
  });

  const headerAnimatedStyle = useAnimatedStyle(() => {
    const dinamicRange = height * 0.12;

    const translateYHeader = interpolate(
      translateY.value,
      [MIN_TRANSLATE_Y, MAX_TRANSLATE_Y],
      [dinamicRange, 0],
      Extrapolation.CLAMP
    );

    return {
      transform: [{ translateY: translateYHeader }],
    };
  });

  const gesture = Gesture.Pan()
    .onStart(() => {
      context.value = translateY.value;
    })
    .onUpdate((event: GestureUpdateEvent<PanGestureHandlerEventPayload>) => {
      const nextTranslateY = context.value + event.translationY;

      translateY.value = Math.max(
        MIN_TRANSLATE_Y,
        Math.min(MAX_TRANSLATE_Y, nextTranslateY)
      );
    })
    .onEnd(() => {
      const midpoint = (MIN_TRANSLATE_Y + MAX_TRANSLATE_Y) / 2;

      if (translateY.value < midpoint) {
        translateY.value = withSpring(MIN_TRANSLATE_Y);
      } else {
        translateY.value = withSpring(MAX_TRANSLATE_Y);
      }
    });

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <View
      className="absolute top-0 left-0 right-0 z-10"
      pointerEvents="box-none"
    >
      <Animated.View
        style={[animatedStyle, { height: EXPANDED_HEIGHT, paddingTop: statusBarHeight }]}
        className="absolute top-0 px-4 left-0 right-0 bg-surface rounded-b-[30px] shadow-lg"
      >
        <GestureDetector gesture={gesture}>
          <View className="items-center py-3 absolute -bottom-8 self-center">
            <View className="w-3.5 h-3.5 rounded-full bg-divider" />
          </View>
        </GestureDetector>

        <View className="w-full h-full pb-2 relative rounded-b-[15px]">
          <Animated.View className="w-full h-14 flex-row items-center" style={headerAnimatedStyle}>
            <View className="w-[20%] h-full items-center justify-center">
              <View className="w-[45px] h-[45px] rounded-full items-center justify-center bg-tintBlue overflow-hidden">
                {avatarUri ? (
                  <Image source={{ uri: avatarUri }} className="w-full h-full" resizeMode="cover" />
                ) : (
                  <Text className="text-lg font-robotoBold text-ink">
                    {displayName.charAt(0).toUpperCase()}
                  </Text>
                )}
              </View>
            </View>
            <View className="w-[60%] h-full justify-center">
              <Text className="text-xl font-robotoBold text-ink" numberOfLines={1}>
                {displayName}
              </Text>
            </View>
            <View className="w-[20%] h-full items-end justify-center">
              <TouchableOpacity onPress={() => console.log('clicou no icone de notificação')}>
                <Notification color={colors.ink} height={20} width={20} />
              </TouchableOpacity>
            </View>
          </Animated.View>

          <Animated.View className="flex-row flex-wrap mt-2" style={summaryAnimatedStyle}>
            <Text className={`text-sm text-muted font-robotoRegular`}>
              O resumo dos atendimentos aparecerá aqui em breve.
            </Text>
          </Animated.View>
        </View>
      </Animated.View>
    </View>
  );
}