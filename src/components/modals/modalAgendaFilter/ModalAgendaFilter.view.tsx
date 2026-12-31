import React from 'react';

import { Image, KeyboardAvoidingView, Pressable, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';

import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import ArrowDown from '~/assets/svg/ArrowDown.svg';
import Check from '~/assets/svg/Check.svg';
import Close from '~/assets/svg/Close.svg';
import Search from '~/assets/svg/Search.svg';
import { Chip } from '~/components/chip/Chip.view';
import { Collapse } from '~/components/collapse/Collapse.view';
import { useActiveTheme } from '~/hooks/colorScheme';
import { cn } from '~/utils/cx';
import { remoteImage } from '~/utils/remoteImage';

import { useModalAgendaFilterViewModel } from './modalAgendaFilter.viewModel';

export function ModalAgendaFilter() {
  const { colors, vars } = useActiveTheme();
  const insets = useSafeAreaInsets();
  const vm = useModalAgendaFilterViewModel();

  return (
    <View style={[vars, { zIndex: 9998 }]} className={`absolute inset-0`} accessibilityViewIsModal>
      <Animated.View entering={FadeIn.duration(200)} className={`absolute inset-0`}>
        <Pressable
          onPress={vm.closeModal}
          accessibilityRole="button"
          accessibilityLabel="Fechar filtros"
          className={`flex-1 bg-deepSurface/60`}
        />
      </Animated.View>
      <KeyboardAvoidingView behavior="padding" pointerEvents="box-none" className={`flex-1 justify-end`}>
        <Animated.View entering={SlideInDown.duration(250)} className={`max-h-[85%] bg-surface rounded-t-[25px]`}>
          <View className={`flex-row items-center px-5 pt-5 pb-2`}>
            <Text className={`flex-1 text-xl text-ink font-robotoBold`}>Filtros</Text>
            <TouchableOpacity onPress={vm.closeModal} accessibilityRole="button" accessibilityLabel="Fechar" hitSlop={10}>
              <Close color={colors.ink} height={24} width={24} />
            </TouchableOpacity>
          </View>
          <ScrollView className={`shrink px-5`} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {vm.hasTeam && (
              <>
                <Text className={`text-ink text-sm font-robotoBold mt-2 mb-2`}>Profissional</Text>
                <View className={`rounded-lg border border-stone overflow-hidden`}>
                  <TouchableOpacity
                    onPress={vm.toggleTeam}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel={`Profissional: ${vm.employeeName}`}
                    accessibilityState={{ expanded: vm.isTeamOpen }}
                    className={`flex-row items-center min-h-[48px] px-3`}
                  >
                    <Text className={`flex-1 text-ink text-base font-robotoMedium`} numberOfLines={1}>
                      {vm.employeeName}
                    </Text>
                    {/* Em style: ligar uma classe de rotação com a tela aberta quebra o NativeWind */}
                    <View className={`ml-2`} style={{ transform: [{ rotate: vm.isTeamOpen ? '180deg' : '0deg' }] }}>
                      <ArrowDown height={7} width={13} color={colors.ink} />
                    </View>
                  </TouchableOpacity>
                  <Collapse isOpen={vm.isTeamOpen}>
                    <View className={`px-3 border-t border-divider`}>
                      {vm.canSearch && (
                        <View className={`flex-row items-center rounded-lg border border-stone px-3 mt-2`}>
                          <Search width={16} height={16} color={colors.ink} />
                          <TextInput
                            value={vm.search}
                            onChangeText={vm.setSearch}
                            placeholder="Buscar pelo nome"
                            placeholderTextColor={colors.muted}
                            accessibilityLabel="Buscar profissional"
                            autoCorrect={false}
                            className={`flex-1 h-11 ml-2 text-base text-ink`}
                          />
                        </View>
                      )}
                      <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" className={`max-h-60`}>
                        {vm.options.map(({ id, name, avatarUrl, count, isSelected }) => {
                          const photo = remoteImage(avatarUrl);
                          return (
                            <TouchableOpacity
                              key={id ?? 'todos'}
                              onPress={() => vm.pickEmployee(id)}
                              activeOpacity={0.7}
                              accessibilityRole="button"
                              accessibilityLabel={`Filtrar: ${name}, ${count} ${count === 1 ? 'atendimento' : 'atendimentos'}`}
                              accessibilityState={{ selected: isSelected }}
                              className={`flex-row items-center min-h-[52px] border-b border-divider`}
                            >
                              <View
                                className={`w-9 h-9 rounded-full bg-tintBlue items-center justify-center overflow-hidden mr-3`}
                              >
                                {photo ? (
                                  <Image source={{ uri: photo }} className={`w-full h-full`} resizeMode="cover" />
                                ) : (
                                  <Text className={`text-ink text-sm font-robotoBold`}>{name.charAt(0).toUpperCase()}</Text>
                                )}
                              </View>
                              <Text
                                className={cn(`flex-1 text-ink text-base`, isSelected ? `font-robotoBold` : `font-robotoRegular`)}
                                numberOfLines={1}
                              >
                                {name}
                              </Text>
                              <Text className={`text-muted text-sm mx-2`}>{count}</Text>
                              <View className={`w-5`}>
                                {isSelected && <Check width={16} height={12} color={colors.ink} />}
                              </View>
                            </TouchableOpacity>
                          );
                        })}
                        {vm.options.length === 0 && (
                          <Text className={`text-muted text-sm text-center py-4`}>Nenhum profissional com esse nome.</Text>
                        )}
                      </ScrollView>
                    </View>
                  </Collapse>
                </View>
              </>
            )}
            <Text className={`text-ink text-sm font-robotoBold mt-4 mb-2`}>Situação</Text>
            <View className={`flex-row flex-wrap gap-2`}>
              {vm.statuses.map(({ key, label, isSelected, toggle }) => (
                <Chip key={key} label={label} isSelected={isSelected} onPress={toggle} />
              ))}
            </View>
            <Text className={`text-ink text-sm font-robotoBold mt-4 mb-2`}>Origem</Text>
            <View className={`flex-row flex-wrap gap-2`}>
              {vm.origins.map(({ key, label, isSelected, toggle }) => (
                <Chip key={key} label={label} isSelected={isSelected} onPress={toggle} />
              ))}
            </View>
          </ScrollView>
          <View className={`flex-row gap-2 px-5 pt-4`} style={{ paddingBottom: insets.bottom + 12 }}>
            <TouchableOpacity
              onPress={vm.clearFilters}
              activeOpacity={0.7}
              accessibilityRole="button"
              className={`flex-1 min-h-[48px] rounded-lg border border-stone items-center justify-center`}
            >
              <Text className={`text-ink text-sm font-robotoMedium`}>Limpar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={vm.closeModal}
              activeOpacity={0.7}
              accessibilityRole="button"
              className={`flex-[2] min-h-[48px] rounded-lg bg-action items-center justify-center`}
            >
              <Text className={`text-onAction text-sm font-robotoMedium`}>{vm.resultLabel}</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}
