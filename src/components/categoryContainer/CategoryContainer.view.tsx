import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, TouchableOpacity, Modal, TextInput, Alert } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
  cancelAnimation,
} from 'react-native-reanimated';
import { useActiveTheme } from '~/hooks/colorScheme';
import Tag from '~/assets/svg/Tag.svg';
import ArrowDown from '~/assets/svg/ArrowDown.svg';
import { SERVICE_COLORS } from '~/styles/colors';

export interface CategoryContainerProps {
  title: string;
  count: number;
  children: React.ReactNode;
  onRename?: (newName: string) => void;
  onDelete?: () => void;
}

export function CategoryContainer({
  title,
  count,
  children,
  onRename,
  onDelete,
}: CategoryContainerProps) {
  const { colors } = useActiveTheme();
  const [isOpen, setIsOpen] = useState(false);
  const [measuredHeight, setMeasuredHeight] = useState(0);

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isRenameModalOpen, setIsRenameModalOpen] = useState(false);
  const [renameValue, setRenameValue] = useState(title);

  const handleDelete = () => {
    Alert.alert('Excluir Categoria', 'Tem certeza que deseja excluir esta categoria? Os serviços serão reatribuídos para "Outros".', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Excluir', style: 'destructive', onPress: () => onDelete?.() }
    ]);
  };

  const handleRename = () => {
    if (renameValue.trim() && renameValue.trim() !== title) {
      onRename?.(renameValue.trim());
    }
    setIsRenameModalOpen(false);
  };

  const animation = useSharedValue(0);

  const iconColor = useMemo(() => {
    let hash = 0;
    for (let i = 0; i < title?.length; i++) {
      hash = title?.charCodeAt(i) + ((hash << 5) - hash);
    }
    const index = Math?.abs(hash) % (SERVICE_COLORS?.length || 1);
    return SERVICE_COLORS[index] || colors?.ink;
  }, [title, colors?.ink]);

  useEffect(() => {
    if (animation) {
      animation.value = withTiming(isOpen ? 1 : 0, {
        duration: 300,
        easing: Easing?.out?.(Easing?.quad),
      });
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (animation) {
        cancelAnimation(animation);
      }
    };
  }, []);

  const animatedContentStyle = useAnimatedStyle(() => {
    const val = animation?.value ?? 0;
    return {
      height: val * measuredHeight,
      opacity: val,
      overflow: 'hidden',
    };
  }, [measuredHeight]);

  const arrowStyle = useAnimatedStyle(() => {
    return {
      transform: [
        {
          rotate: withTiming(isOpen ? '180deg' : '0deg', {
            duration: 300,
          }),
        },
      ],
    };
  });

  return (
    <View className={`w-full mb-4`}>
      <View className={`w-full flex-row items-center justify-between py-3 border-b border-stone/30`}>
        <TouchableOpacity
          onPress={() => setIsOpen((prev) => !prev)}
          activeOpacity={0.7}
          className={`flex-row items-center flex-1`}
        >
          <View className={`mr-3`}>
            <Tag color={iconColor} width={22} height={22} />
          </View>
          <Text className={`text-ink text-lg font-semibold`}>
            {title} <Text className={`text-muted font-normal`}>({count})</Text>
          </Text>
        </TouchableOpacity>

        <View className={`flex-row items-center`}>
          {onRename && onDelete && title !== 'Outros' && (
            <TouchableOpacity onPress={() => setIsMenuOpen(true)} className={`p-2 mr-2`}>
              <Text className={`text-muted font-bold text-lg`}>⋮</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity onPress={() => setIsOpen((prev) => !prev)} className={`p-2`}>
            <Animated.View style={arrowStyle}>
              <ArrowDown color={colors?.ink} width={16} height={16} />
            </Animated.View>
          </TouchableOpacity>
        </View>
      </View>

      <Modal visible={isMenuOpen} transparent animationType="fade" onRequestClose={() => setIsMenuOpen(false)}>
        <TouchableOpacity style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' }} activeOpacity={1} onPress={() => setIsMenuOpen(false)}>
          <View style={{ backgroundColor: colors.surface, padding: 20, borderRadius: 12, width: '80%' }}>
            <TouchableOpacity onPress={() => { setIsMenuOpen(false); setIsRenameModalOpen(true); }} className={`py-3 border-b border-stone/20`}>
              <Text className={`text-ink text-base text-center`}>Renomear Categoria</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => { setIsMenuOpen(false); handleDelete(); }} className={`py-3 border-b border-stone/20`}>
              <Text className={`text-danger text-base text-center font-bold`}>Excluir Categoria</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => { setIsMenuOpen(false); }} className={`py-3`}>
              <Text className={`text-muted text-base text-center font-medium`}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      <Modal visible={isRenameModalOpen} transparent animationType="fade" onRequestClose={() => setIsRenameModalOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' }}>
          <View style={{ backgroundColor: colors.surface, padding: 20, borderRadius: 12, width: '85%' }}>
            <Text className={`text-ink text-lg font-bold mb-4`}>Renomear Categoria</Text>
            <TextInput
              style={{ borderWidth: 1, borderColor: colors.muted, borderRadius: 8, padding: 10, color: colors.ink, marginBottom: 16 }}
              value={renameValue}
              onChangeText={setRenameValue}
              placeholder="Novo nome"
              placeholderTextColor={colors.muted}
            />
            <View className={`flex-row justify-end gap-4`}>
              <TouchableOpacity onPress={() => setIsRenameModalOpen(false)} className={`py-2 px-4`}>
                <Text className={`text-muted font-medium`}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleRename} className={`py-2 px-4 bg-tintBlue rounded-lg`}>
                <Text className={`text-ink font-bold`}>Salvar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <View
        style={{ position: 'absolute', opacity: 0, left: -9999, width: '100%' }}
        pointerEvents="none"
        className={`pt-4`}
        onLayout={(e) => {
          const h = e?.nativeEvent?.layout?.height;
          if (h > 0 && h !== measuredHeight) {
            setMeasuredHeight(h);
          }
        }}
      >
        {children}
      </View>

      <Animated.View style={animatedContentStyle}>
        <View className={`pt-4`}>
          {children}
        </View>
      </Animated.View>
    </View>
  );
}
