import { ActivityIndicator, FlatList, RefreshControl, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Plus from '~/assets/svg/Plus.svg';
import Search from '~/assets/svg/Search.svg';
import { CardClient } from '~/components/cardClient/CardClient.view';
import { TextInputComponent } from '~/components/inputs/textInput/CustomTextInput.view';
import { useActiveTheme } from '~/hooks/colorScheme';

import { useClientsScreenViewModel } from './clientsScreen.viewModel';

interface EmptyListProps {
  isLoading: boolean;
  showLoadError: boolean;
  onRetry: () => void;
}

function EmptyList({ isLoading, showLoadError, onRetry }: EmptyListProps) {
  const { colors } = useActiveTheme();

  if (isLoading) return <ActivityIndicator className={`mt-20`} color={colors.muted} />;

  if (showLoadError) {
    return (
      <View className={`items-center mt-20`}>
        <Text className={`text-ink text-base mb-4`}>Não foi possível carregar clientes</Text>
        <TouchableOpacity onPress={onRetry} className={`px-6 h-12 rounded-lg bg-action justify-center`}>
          <Text className={`text-onAction font-bold`}>Tentar novamente</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return <Text className={`text-muted text-base text-center mt-20`}>Nenhum cliente encontrado.</Text>;
}

export function ClientsScreen() {
  const { colors, vars } = useActiveTheme();
  const vm = useClientsScreenViewModel();

  return (
    <View style={[vars]} className={`flex-1 bg-surface px-4`}>
      <SafeAreaView className={`flex-1`} edges={['top']}>
        <View className={`py-4 flex-row justify-between items-center`}>
          <View>
            <Text className={`text-2xl font-bold text-ink`}>Clientes</Text>
            <Text className={`text-muted text-sm`}>
              {vm.total} {vm.total === 1 ? 'cliente' : 'clientes'}
            </Text>
          </View>
          <TouchableOpacity
            className={`w-12 h-12 bg-action rounded-full items-center justify-center`}
            onPress={vm.onAddClient}
            accessibilityLabel="Novo cliente"
          >
            <Plus width={20} height={20} color={colors.onAction} />
          </TouchableOpacity>
        </View>

        <TextInputComponent
          label=""
          placeholder="Buscar por nome ou telefone"
          placeholderTextColor={colors.muted}
          value={vm.search}
          onChangeText={vm.setSearch}
          autoCorrect={false}
          rightIcon={<Search color={colors.muted} width={20} height={20} />}
        />

        <FlatList
          data={vm.clients}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          // Espaço para a barra de abas flutuante não cobrir o último card
          contentContainerStyle={{ paddingBottom: 120 }}
          renderItem={({ item }) => (
            <CardClient
              client={item}
              onPress={() => vm.onClientPress(item)}
              onWhatsApp={() => vm.onWhatsApp(item)}
              onCall={() => vm.onCall(item)}
            />
          )}
          refreshControl={
            <RefreshControl refreshing={vm.isRefreshing} onRefresh={vm.onRefresh} tintColor={colors.muted} />
          }
          ListEmptyComponent={
            <EmptyList isLoading={vm.isLoading} showLoadError={vm.showLoadError} onRetry={vm.onRetry} />
          }
        />
      </SafeAreaView>
    </View>
  );
}
