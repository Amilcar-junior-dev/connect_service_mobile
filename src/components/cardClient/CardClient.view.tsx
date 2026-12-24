import { Image, Text, TouchableOpacity, View } from 'react-native';

import Phone from '~/assets/svg/Phone.svg';
import Whatsapp from '~/assets/svg/Whatsapp.svg';
import { useActiveTheme } from '~/hooks/colorScheme';
import { Client } from '~/models/client.model';
import { formatPhone } from '~/utils/phone';

interface CardClientProps {
  client: Client;
  onPress: () => void;
  onWhatsApp: () => void;
  onCall: () => void;
}

export function CardClient({ client, onPress, onWhatsApp, onCall }: CardClientProps) {
  const { colors } = useActiveTheme();

  return (
    <TouchableOpacity
      className={`flex-row items-center p-4 mb-3 bg-surface rounded-xl border border-stone`}
      onPress={onPress}
      activeOpacity={0.7}
    >
      {client.avatar_url ? (
        <Image source={{ uri: client.avatar_url }} className={`w-12 h-12 rounded-full`} />
      ) : (
        <View className={`w-12 h-12 rounded-full bg-accent items-center justify-center`}>
          <Text className={`text-onAccent font-bold text-lg`}>{client.name.charAt(0).toUpperCase()}</Text>
        </View>
      )}

      <View className={`flex-1 mx-4`}>
        <Text className={`text-ink font-bold text-base`} numberOfLines={1}>
          {client.name}
        </Text>
        <Text className={`text-muted text-sm mt-1`}>{formatPhone(client.phone)}</Text>
      </View>

      <View className={`flex-row gap-3`}>
        <TouchableOpacity
          onPress={onWhatsApp}
          accessibilityLabel={`Abrir WhatsApp de ${client.name}`}
          className={`w-10 h-10 rounded-full bg-success items-center justify-center`}
        >
          <Whatsapp width={20} height={20} color={colors.surface} />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={onCall}
          accessibilityLabel={`Ligar para ${client.name}`}
          className={`w-10 h-10 rounded-full bg-accentDeep items-center justify-center`}
        >
          <Phone width={20} height={20} color={colors.surface} />
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
}
