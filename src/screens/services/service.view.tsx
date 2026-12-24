import React, { useMemo } from "react";
import { View, Text, TouchableOpacity, FlatList, RefreshControl } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import PageAgendLink from "~/assets/svg/PageAgendLink.svg";
import Plus from "~/assets/svg/Plus.svg";
import { CardService } from "~/components/cardService/CardService.view";
import { CategoryContainer } from "~/components/categoryContainer/CategoryContainer.view";
import { ResearchBar } from "~/components/researchBar/ResearchBar.view";
import { useActiveTheme } from "~/hooks/colorScheme";
import { useModalStore } from "~/store/useModalStore";

import { useServiceScreenViewModel, ServiceItem } from "./serviceScreen.viewModel";
import { useServiceStore } from "~/store/useServiceStore";

const FILTER_KEYS: (keyof ServiceItem)[] = ["service_name", "description_service"];

export default function ServiceScreen() {
  const openModal = useModalStore((state) => state?.openModal);
  const vm = useServiceScreenViewModel();
  const { colors, vars } = useActiveTheme();

  // Group services by category
  const groupedServices = useMemo(() => {
    const groups: Record<string, ServiceItem[]> = {};
    vm.filteredServices.forEach((service) => {
      const cat = service?.category || "Outros";
      if (!groups[cat]) {
        groups[cat] = [];
      }
      groups[cat]?.push(service);
    });
    return groups;
  }, [vm.filteredServices]);

  // Sorted list of category keys
  const categoriesList = useMemo(() => {
    return Object.keys(groupedServices).sort();
  }, [groupedServices]);

  return (
    <View style={[vars]} className={`flex-1 bg-surface pl-4 pr-4`}>
      <SafeAreaView className={`flex-1`} edges={["top"]}>
        {/* Header */}
        <View className={`w-full flex-row items-center justify-center py-4`}>
          <Text className={`text-xl font-bold text-ink`}>Meus Serviços</Text>
        </View>

        {/* Search & Add Bar Row */}
        <View className={`w-full flex-row items-center mb-4`}>
          <ResearchBar
            data={vm?.initialServices}
            onFilter={vm?.setFilteredServices}
            placeholder="Pesquisar serviço"
            filterKeys={FILTER_KEYS}
          />
          <TouchableOpacity
            onPress={() => openModal?.("SERVICE")}
            className={`w-12 h-12 rounded-full bg-action items-center justify-center ml-3 active:opacity-80`}
            activeOpacity={0.7}
          >
            <Plus color={colors.onAction} width={20} height={20} />
          </TouchableOpacity>
        </View>

        {/* Share Button Row */}
        <View className={`w-full flex-row justify-end mb-4`}>
          <TouchableOpacity
            onPress={vm.handleShareCompanyLink}
            className={`flex-row items-center px-4 py-2 bg-action rounded-lg active:opacity-80`}
            activeOpacity={0.7}
          >
            <View className={`mr-2`}>
              <PageAgendLink color={colors.onAction} width={17} height={13} />
            </View>
            <Text className={`text-onAction font-semibold text-sm`}>
              Compartilhar página agendamento
            </Text>
          </TouchableOpacity>
        </View>

        {/* Divider Line */}
        <View className={`w-full border-b border-stone/20 mb-4`} />

        {/* Categories List */}
        <FlatList
          data={categoriesList}
          keyExtractor={(item) => item}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 40 }}
          refreshControl={
            <RefreshControl
              refreshing={vm.isRefreshing}
              onRefresh={() => vm.loadServices(true)}
              tintColor={colors?.muted}
            />
          }
          ListEmptyComponent={
            <View className={`flex-1 items-center justify-center mt-10`}>
              <Text className={`text-muted text-base font-robotoMedium`}>
                Nenhum serviço encontrado.
              </Text>
            </View>
          }
          renderItem={({ item: categoryName }) => {
            const services = groupedServices[categoryName] || [];
            const sampleService = services[0];
            const categoryId = sampleService?.categoryId;
            
            return (
              <CategoryContainer 
                title={categoryName} 
                count={services?.length}
                onRename={categoryId ? (newName) => vm.handleRenameCategory(categoryId, newName) : undefined}
                onDelete={categoryId ? () => vm.handleDeleteCategory(categoryId) : undefined}
              >
                <View className={`gap-4`}>
                  {services?.map((service) => {
                    return (
                      <CardService
                        key={service?.id}
                        color={service?.color}
                        title={service?.service_name}
                        hours={service?.time_hours}
                        minutes={service?.time_minuts}
                        value={Number(service?.service_value)}
                        cardImage={service?.coverImage}
                        onCopyLink={() => vm.handleShareServiceLink(service?.id)}
                        onPress={() => {
                          const originalService = useServiceStore.getState().services.find(s => s.id === service.id);
                          openModal?.('SERVICE', originalService as unknown as Record<string, unknown>);
                        }}
                      />
                    );
                  })}
                </View>
              </CategoryContainer>
            );
          }}
        />
      </SafeAreaView>
    </View>
  );
}