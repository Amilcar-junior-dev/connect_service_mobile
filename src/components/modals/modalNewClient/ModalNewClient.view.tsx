import { FormProvider } from 'react-hook-form';
import { ActivityIndicator, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { Modalize } from 'react-native-modalize';

import Close from '~/assets/svg/Close.svg';
import { CircularImageInput } from '~/components/inputs/circularImageInput/CircularImageInput.view';
import { TextInputComponent } from '~/components/inputs/textInput/CustomTextInput.view';
import { useActiveTheme } from '~/hooks/colorScheme';

import { ModalNewClientData, useModalNewClientViewModel } from './modalNewClient.viewModel';

interface ModalNewClientProps {
  data?: ModalNewClientData | null;
}

export function ModalNewClient({ data }: ModalNewClientProps) {
  const { colors } = useActiveTheme();
  const { height } = useWindowDimensions();
  const vm = useModalNewClientViewModel(data);

  return (
    <Modalize
      ref={vm.modalRef}
      modalHeight={height * 0.92}
      openAnimationConfig={{ timing: { duration: 200 } }}
      handlePosition="inside"
      keyboardAvoidingBehavior="padding"
      tapGestureEnabled={false}
      panGestureEnabled={false}
      closeOnOverlayTap={false}
      withHandle={false}
      modalStyle={{ borderTopLeftRadius: 25, borderTopRightRadius: 25, backgroundColor: colors.surface }}
      scrollViewProps={{
        showsVerticalScrollIndicator: false,
        keyboardShouldPersistTaps: 'handled',
        contentContainerStyle: { paddingBottom: 100, paddingTop: 20 },
      }}
      HeaderComponent={
        <View className={`w-full justify-center items-center h-16`}>
          <Text className={`font-bold text-2xl text-ink`}>{vm.isEditing ? 'Editar Cliente' : 'Novo Cliente'}</Text>
          <TouchableOpacity
            onPress={vm.handleClose}
            disabled={vm.isSubmitting}
            accessibilityLabel="Fechar"
            className={`absolute top-4 right-5 ${vm.isSubmitting ? 'opacity-50' : ''}`}
          >
            <Close color={colors.ink} height={30} width={30} />
          </TouchableOpacity>
        </View>
      }
      onBackButtonPress={() => {
        vm.handleClose();
        return true;
      }}
      onClosed={vm.handleClosed}
    >
      <View className={`flex-1 px-4`}>
        <CircularImageInput
          imageUri={vm.imageUri}
          onChangeImage={vm.handleChangeImage}
          onRemoveImage={vm.handleRemoveImage}
          disabled={vm.isSubmitting}
          containerClass={`justify-center mb-6`}
          sizeClass={`w-32 h-32`}
          iconSize={48}
        />

        <FormProvider {...vm.methods}>
          <TextInputComponent
            name="name"
            editable={!vm.isSubmitting}
            label="Nome"
            placeholder="Nome do cliente"
            isRequire
            labelClass={`text-lg`}
          />
          <TextInputComponent
            name="phone"
            editable={!vm.isSubmitting}
            label="Telefone"
            placeholder="(00) 00000-0000"
            isRequire
            labelClass={`text-lg`}
            leftIcon="Phone"
            maskType="phone"
          />
          <TextInputComponent
            name="email"
            editable={!vm.isSubmitting}
            label="E-mail"
            placeholder="cliente@email.com"
            labelClass={`text-lg`}
            leftIcon="Email"
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <TextInputComponent
            name="birth_date"
            editable={!vm.isSubmitting}
            label="Nascimento"
            placeholder="DD/MM/AAAA"
            labelClass={`text-lg`}
            leftIcon="Calendar"
            maskType="date"
            keyboardType="numeric"
          />
          <TextInputComponent
            name="notes"
            editable={!vm.isSubmitting}
            label="Observações"
            placeholder="Preferências, alergias e outros detalhes"
            labelClass={`text-lg`}
            multiline
          />
        </FormProvider>

        <TouchableOpacity
          onPress={vm.onSubmit}
          disabled={!vm.canSubmit}
          accessibilityLabel="Salvar"
          className={`bg-action mt-6 h-12 items-center justify-center rounded-lg ${vm.canSubmit ? '' : 'opacity-50'}`}
        >
          {vm.isSubmitting ? (
            <ActivityIndicator size="small" color={colors.onAction} />
          ) : (
            <Text className={`font-bold text-onAction`}>{vm.isEditing ? 'Salvar Alterações' : 'Salvar'}</Text>
          )}
        </TouchableOpacity>
      </View>
    </Modalize>
  );
}
