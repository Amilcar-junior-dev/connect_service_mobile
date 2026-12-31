import React from 'react';
import { FormProvider } from 'react-hook-form';
import { Text, View } from 'react-native';

import WithoutImage from '~/assets/svg/WithoutImage.svg';
import { CircularImageInput } from '~/components/inputs/circularImageInput/CircularImageInput.view';
import { ColorPicker } from '~/components/inputs/colorPicker/ColorPicker.view';
import { CoverImageInput } from '~/components/inputs/coverImageInput/CoverImageInput.view';
import { TextInputComponent } from '~/components/inputs/textInput/CustomTextInput.view';
import { Logo } from '~/components/logo/Logo.view';
import { MoreDropdown } from '~/components/moreDropdown/MoreDropdown.view';
import { SaveButton } from '~/components/saveButton/SaveButton.view';
import { useActiveTheme } from '~/hooks/colorScheme';

import { SectionProps } from '../section.types';
import { useProfileSectionViewModel } from './profileSection.viewModel';

export function ProfileSection({ company, isOpen, onToggle }: SectionProps) {
  const { colors } = useActiveTheme();
  const vm = useProfileSectionViewModel(company);

  return (
    <MoreDropdown
      title="Dados da empresa"
      icon={<Logo width={35} height={35} />}
      isOpen={isOpen}
      onPress={onToggle}
      badge={vm.isDirty ? 'Não salvo' : undefined}
    >
      <FormProvider {...vm.methods}>
        <View className={`gap-y-1`} pointerEvents={vm.isSaving ? 'none' : 'auto'}>
          <CoverImageInput
            label="Capa da página"
            imageUri={vm.cover.uri}
            onChangeImage={vm.cover.change}
            onRemoveImage={vm.cover.remove}
          />
          <CircularImageInput
            label="Logotipo"
            description="Aparece na página de agendamento"
            recommendation="Recomendado: 200 x 200 px"
            imageUri={vm.logo.uri}
            placeholderIcon={<WithoutImage color={colors.surface} />}
            onChangeImage={vm.logo.change}
            onRemoveImage={vm.logo.remove}
          />
          <CircularImageInput
            label="Sua foto"
            description="Aparece no topo da tela inicial"
            imageUri={vm.avatar.uri}
            onChangeImage={vm.avatar.change}
            onRemoveImage={vm.avatar.remove}
          />

          <TextInputComponent name="companyName" label="Nome da empresa" placeholder="Digite o nome da sua empresa" isRequire />
          <TextInputComponent
            name="slug"
            label="Endereço da página"
            placeholder="ex: minha-empresa"
            isRequire
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={60}
          />
          <TextInputComponent
            name="about"
            label="Sobre a empresa"
            placeholder="Descreva brevemente a sua empresa"
            multiline
            maxLength={200}
          />
          <TextInputComponent
            name="email"
            label="E-mail de contato"
            placeholder="exemplo@email.com"
            leftIcon="Email"
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <TextInputComponent name="phone" label="Telefone" placeholder="(00) 00000-0000" maskType="phone" />
          <TextInputComponent name="address" label="Endereço" placeholder="Rua, número e bairro" />
          <TextInputComponent name="city" label="Cidade" placeholder="Digite a cidade" />
          <View className={`flex-row justify-between w-full`}>
            <TextInputComponent
              name="state"
              label="Estado"
              placeholder="UF"
              containerClass={`w-[48%]`}
              maxLength={2}
              autoCapitalize="characters"
            />
            <TextInputComponent
              name="zipCode"
              label="CEP"
              placeholder="00000-000"
              containerClass={`w-[48%]`}
              keyboardType="numeric"
            />
          </View>
          <ColorPicker
            label="Cor da página"
            selectedColor={vm.methods.watch('primaryColor')}
            onSelectColor={vm.selectColor}
            labelClass={`text-sm`}
          />
          <Text className={`text-base text-ink font-robotoMedium mt-2 mb-2`}>Redes sociais</Text>
          <TextInputComponent name="instagram" label="Instagram" placeholder="@usuario" autoCapitalize="none" />
          <TextInputComponent name="facebook" label="Facebook" placeholder="facebook.com/usuario" autoCapitalize="none" />

          <SaveButton label="Salvar dados" onPress={vm.onSubmit} isSaving={vm.isSaving} disabled={!vm.canSave} />
        </View>
      </FormProvider>
    </MoreDropdown>
  );
}
