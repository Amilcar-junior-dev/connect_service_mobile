import React, { useEffect } from 'react';
import { FormProvider } from 'react-hook-form';
import { Image, View } from 'react-native';

import User from '~/assets/svg/User.svg';
import { CircularImageInput } from '~/components/inputs/circularImageInput/CircularImageInput.view';
import { TextInputComponent } from '~/components/inputs/textInput/CustomTextInput.view';
import { MoreDropdown } from '~/components/moreDropdown/MoreDropdown.view';
import { SaveButton } from '~/components/saveButton/SaveButton.view';
import { useActiveTheme } from '~/hooks/colorScheme';
import { remoteImage } from '~/utils/remoteImage';

import { EmployeeSectionProps } from './employeeSection.types';
import { useEmployeeProfileViewModel } from './profileSection.viewModel';

interface ProfileSectionProps extends EmployeeSectionProps {
  /** Foto de "Dados da empresa", usada pelo dono enquanto ele não escolher outra aqui. */
  ownerPhoto: string | null;
}

export function EmployeeProfileSection({ employee, isOpen, onToggle, onDirtyChange, ownerPhoto }: ProfileSectionProps) {
  const { colors } = useActiveTheme();
  const vm = useEmployeeProfileViewModel(employee);
  const fallback = employee.is_owner ? remoteImage(ownerPhoto) : '';

  useEffect(() => {
    onDirtyChange(vm.isDirty);
  }, [vm.isDirty, onDirtyChange]);

  return (
    <MoreDropdown
      title="Dados"
      icon={<User color={colors.ink} width={22} height={22} />}
      isOpen={isOpen}
      onPress={onToggle}
      badge={vm.isDirty ? 'Não salvo' : undefined}
    >
      <FormProvider {...vm.methods}>
        <View pointerEvents={vm.isSaving ? 'none' : 'auto'}>
          <CircularImageInput
            label="Foto"
            description={fallback && !vm.photo.uri ? 'Usando a sua foto de "Dados da empresa"' : undefined}
            imageUri={vm.photo.uri}
            placeholderIcon={
              fallback ? <Image source={{ uri: fallback }} className={`w-full h-full`} resizeMode="cover" /> : undefined
            }
            onChangeImage={vm.photo.change}
            onRemoveImage={vm.photo.remove}
            disabled={vm.isSaving}
          />
          <TextInputComponent name="name" label="Nome" placeholder="Nome do profissional" isRequire maxLength={80} />
          <TextInputComponent name="phone" label="Telefone (opcional)" placeholder="(00) 00000-0000" maskType="phone" />
          <SaveButton label="Salvar dados" onPress={vm.onSubmit} isSaving={vm.isSaving} disabled={!vm.canSave} />
        </View>
      </FormProvider>
    </MoreDropdown>
  );
}
