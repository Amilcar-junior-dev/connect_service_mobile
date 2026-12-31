import { ActivityIndicator, Image, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { Modalize } from 'react-native-modalize';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Close from '~/assets/svg/Close.svg';
import Phone from '~/assets/svg/Phone.svg';
import Whatsapp from '~/assets/svg/Whatsapp.svg';
import { FutureAppointments } from '~/components/futureAppointments/FutureAppointments.view';
import { useActiveTheme } from '~/hooks/colorScheme';

import { ModalClientProfileData, useModalClientProfileViewModel } from './modalClientProfile.viewModel';

interface ModalClientProfileProps {
  data?: ModalClientProfileData | null;
}

function ProfileField({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <View>
      <Text className={`text-muted text-sm`}>{label}</Text>
      <Text className={`text-ink text-lg font-medium`}>{value}</Text>
    </View>
  );
}

export function ModalClientProfile({ data }: ModalClientProfileProps) {
  const { colors } = useActiveTheme();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const vm = useModalClientProfileViewModel(data);
  const { client } = vm;

  if (!client) return null;

  return (
    <Modalize
      ref={vm.modalRef}
      modalHeight={height}
      modalTopOffset={0}
      handlePosition="inside"
      withHandle={false}
      tapGestureEnabled={false}
      panGestureEnabled={false}
      closeOnOverlayTap={false}
      modalStyle={{ borderTopLeftRadius: 0, borderTopRightRadius: 0, backgroundColor: colors.surface }}
      scrollViewProps={{
        showsVerticalScrollIndicator: false,
        contentContainerStyle: { paddingBottom: insets.bottom + 24 },
      }}
      HeaderComponent={
        <View style={{ paddingTop: insets.top }}>
          <View className={`h-16 items-center justify-center`}>
            <Text className={`text-xl font-bold text-ink`}>Perfil do Cliente</Text>
            <TouchableOpacity
              onPress={vm.handleClose}
              disabled={vm.isDeleting}
              accessibilityLabel="Fechar"
              className={`absolute top-4 right-5 ${vm.isDeleting ? 'opacity-50' : ''}`}
            >
              <Close color={colors.ink} height={30} width={30} />
            </TouchableOpacity>
          </View>
        </View>
      }
      onBackButtonPress={() => {
        vm.handleClose();
        return true;
      }}
      onClosed={vm.handleClosed}
    >
      <View className={`p-6 items-center`}>
        {client.avatar_url ? (
          <Image source={{ uri: client.avatar_url }} className={`w-28 h-28 rounded-full mb-4`} />
        ) : (
          <View className={`w-28 h-28 rounded-full bg-accent items-center justify-center mb-4`}>
            <Text className={`text-onAccent text-4xl font-bold`}>{client.name.charAt(0).toUpperCase()}</Text>
          </View>
        )}

        <Text className={`text-2xl font-bold text-ink text-center mb-6`}>{client.name}</Text>

        <View className={`flex-row gap-8 mb-8 w-full justify-center`}>
          <TouchableOpacity className={`items-center`} onPress={vm.handleWhatsApp}>
            <View className={`w-14 h-14 bg-success rounded-full items-center justify-center mb-2`}>
              <Whatsapp width={28} height={28} color={colors.surface} />
            </View>
            <Text className={`text-ink`}>WhatsApp</Text>
          </TouchableOpacity>
          <TouchableOpacity className={`items-center`} onPress={vm.handlePhoneCall}>
            <View className={`w-14 h-14 bg-accentDeep rounded-full items-center justify-center mb-2`}>
              <Phone width={28} height={28} color={colors.surface} />
            </View>
            <Text className={`text-ink`}>Ligar</Text>
          </TouchableOpacity>
        </View>

        <View className={`w-full gap-4 mb-8`}>
          <ProfileField label="Telefone" value={vm.phoneLabel} />
          <ProfileField label="E-mail" value={client.email} />
          <ProfileField label="Nascimento" value={vm.birthDateLabel} />
          <ProfileField label="Observações" value={client.notes || 'Nenhuma observação informada'} />
        </View>

        <TouchableOpacity
          className={`w-full bg-action h-12 rounded-lg items-center justify-center mb-4`}
          onPress={vm.handleEdit}
          disabled={vm.isDeleting}
        >
          <Text className={`text-onAction font-bold`}>Editar Dados</Text>
        </TouchableOpacity>
        <TouchableOpacity
          className={`w-full h-12 rounded-lg items-center justify-center border border-danger`}
          onPress={vm.handleDelete}
          disabled={vm.isDeleting}
        >
          {vm.isDeleting ? (
            <ActivityIndicator size="small" color={colors.danger} />
          ) : (
            <Text className={`text-danger font-bold`}>Excluir Cliente</Text>
          )}
        </TouchableOpacity>
        <FutureAppointments
          list={vm.futureAppointments}
          message="Toque em cada um para cancelar:"
          doneMessage="Nenhum agendamento futuro. Já dá para excluir."
          showEmployee
          onOpen={vm.closeModal}
        />
      </View>
    </Modalize>
  );
}
