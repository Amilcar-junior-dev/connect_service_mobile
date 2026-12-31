import React from 'react';
import { ActivityIndicator, FlatList, RefreshControl, Text, TouchableOpacity, View } from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';

import ArrowLeft from '~/assets/svg/ArrowLeft.svg';
import { RetryMessage } from '~/components/retryMessage/RetryMessage.view';
import { useActiveTheme } from '~/hooks/colorScheme';
import { cn } from '~/utils/cx';

import { useBookingInboxViewModel } from './bookingInbox.viewModel';

export function BookingInboxScreen() {
  const { colors, vars } = useActiveTheme();
  const vm = useBookingInboxViewModel();

  const renderEmptyAction = (label: string, onPress: () => void) => (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={label}
      className={`bg-action py-3 px-6 mt-4 rounded-lg`}
    >
      <Text className={`text-onAction text-sm font-robotoMedium`}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={[vars]} className={`flex-1 bg-surface px-4`}>
      <SafeAreaView className={`flex-1`} edges={['top']}>
        <View className={`w-full flex-row items-center py-4`}>
          <TouchableOpacity
            onPress={vm.goBack}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Voltar"
            hitSlop={12}
            className={`w-8`}
          >
            <ArrowLeft width={24} height={24} color={colors.ink} />
          </TouchableOpacity>
          <Text className={`flex-1 text-xl text-center text-ink font-robotoBold`}>Avisos da página</Text>
          <View className={`w-8`} />
        </View>

        <FlatList
          data={vm.cards}
          keyExtractor={(card) => card.id}
          className={`flex-1`}
          contentContainerStyle={{ paddingBottom: 48 }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={vm.isRefreshing} onRefresh={vm.onRefresh} tintColor={colors.muted} />
          }
          ListHeaderComponent={
            <>
              {vm.errorMessage && <RetryMessage message={vm.errorMessage} onRetry={vm.refresh} />}
              {vm.isFirstLoad && (
                <ActivityIndicator accessibilityLabel="Carregando avisos" color={colors.action} className={`py-8`} />
              )}
              {vm.isEmpty && (
                <View className={`items-center py-16 px-4`}>
                  <Text className={`text-ink text-lg font-robotoBold`}>Nada por aqui ainda</Text>
                  {vm.isPageOnline === true && (
                    <>
                      <Text className={`text-muted text-sm text-center font-robotoRegular mt-1`}>
                        Compartilhe o link com seus clientes.
                      </Text>
                      {renderEmptyAction('Compartilhar o link', vm.share)}
                    </>
                  )}
                  {vm.isPageOnline === false && (
                    <>
                      <Text className={`text-muted text-sm text-center font-robotoRegular mt-1`}>
                        Ligue a página para receber agendamentos pelo link.
                      </Text>
                      {renderEmptyAction('Abrir Agendamento pelo link', vm.openSettings)}
                    </>
                  )}
                </View>
              )}
            </>
          }
          ListFooterComponent={
            vm.isFull ? (
              <Text className={`text-muted text-xs text-center font-robotoRegular mt-4`}>
                Mostrando os {vm.cards.length} mais recentes. Os outros estão na agenda.
              </Text>
            ) : null
          }
          renderItem={({ item: card }) => (
            <TouchableOpacity
              onPress={card.open}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={card.isNew ? `${card.label}, novo` : card.label}
              className={cn(`p-3 mt-2 rounded-lg border bg-surface`, card.isNew ? `border-action` : `border-divider`)}
            >
              <View className={`flex-row items-center`}>
                <Text className={cn(`text-sm font-robotoBold`, card.isCanceled ? `text-danger` : `text-ink`)}>{card.title}</Text>
                {card.isNew && (
                  <View className={`ml-2 px-2 rounded-full bg-action`}>
                    <Text className={`text-onAction text-xs font-robotoMedium`}>Novo</Text>
                  </View>
                )}
                <Text className={`flex-1 text-right text-muted text-xs font-robotoRegular`}>{card.ago}</Text>
              </View>
              <Text className={`text-ink text-base font-robotoMedium mt-1`} numberOfLines={1}>
                {card.clientName}
              </Text>
              <Text className={`text-muted text-sm font-robotoRegular`}>{card.details}</Text>
              <Text className={`text-muted text-sm font-robotoRegular`}>{card.when}</Text>
            </TouchableOpacity>
          )}
        />
      </SafeAreaView>
    </View>
  );
}
