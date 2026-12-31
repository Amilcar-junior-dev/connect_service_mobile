import React from 'react';
import { FormProvider } from 'react-hook-form';
import { Dimensions, Text, TouchableOpacity, View } from 'react-native';
import { Modalize } from 'react-native-modalize';

import Close from '~/assets/svg/Close.svg';
import { CircularImageInput } from '~/components/inputs/circularImageInput/CircularImageInput.view';
import { TextInputComponent } from '~/components/inputs/textInput/CustomTextInput.view';
import { SaveButton } from '~/components/saveButton/SaveButton.view';
import { useActiveTheme } from '~/hooks/colorScheme';

import { useModalNewEmployeeViewModel } from './modalNewEmployee.viewModel';

export function ModalNewEmployee() {
  const { colors } = useActiveTheme();
  const vm = useModalNewEmployeeViewModel();

  return (
    <Modalize
      ref={vm.modalRef}
      modalHeight={Dimensions.get('window').height * 0.92}
      openAnimationConfig={{ timing: { duration: 200 } }}
      handlePosition="inside"
      keyboardAvoidingBehavior="padding"
      tapGestureEnabled={false}
      panGestureEnabled={false}
      closeOnOverlayTap={false}
      withHandle={false}
      onBackButtonPress={() => {
        vm.handleClose();
        return true;
      }}
      modalStyle={{ borderTopLeftRadius: 25, borderTopRightRadius: 25, backgroundColor: colors.surface }}
      scrollViewProps={{
        showsVerticalScrollIndicator: false,
        keyboardShouldPersistTaps: 'handled',
        contentContainerStyle: { paddingBottom: 100, paddingTop: 20 },
      }}
      HeaderComponent={
        <View className={`w-full px-5 py-12 pt-4 relative`}>
          <Text className={`text-2xl self-center text-ink font-robotoBold`}>Adicionar profissional</Text>
          <View className={`absolute top-4 right-5`}>
            <TouchableOpacity
              onPress={vm.handleClose}
              disabled={vm.isSaving}
              accessibilityRole="button"
              accessibilityLabel="Fechar"
            >
              <Close color={colors.ink} height={30} width={30} />
            </TouchableOpacity>
          </View>
        </View>
      }
      onClosed={vm.handleClosed}
    >
      <View className={`flex-1 px-4`}>
        <CircularImageInput
          imageUri={vm.photoUri}
          onChangeImage={vm.changePhoto}
          onRemoveImage={vm.removePhoto}
          disabled={vm.isSaving}
          containerClass={`justify-center mb-6`}
          sizeClass={`w-32 h-32`}
          iconSize={48}
        />
        <FormProvider {...vm.methods}>
          <TextInputComponent
            name="name"
            label="Nome"
            placeholder="Nome do profissional"
            isRequire
            maxLength={80}
            editable={!vm.isSaving}
            labelClass={`text-lg`}
          />
          <TextInputComponent
            name="phone"
            label="Telefone (opcional)"
            placeholder="(00) 00000-0000"
            maskType="phone"
            leftIcon="Phone"
            editable={!vm.isSaving}
            labelClass={`text-lg`}
          />
        </FormProvider>
        <Text className={`text-sm text-muted font-robotoRegular mt-2`}>
          Começa com todos os serviços e com o horário da empresa. Depois de salvar, você pode mudar.
        </Text>
        <SaveButton label="Salvar" onPress={vm.onSubmit} isSaving={vm.isSaving} />
      </View>
    </Modalize>
  );
}
