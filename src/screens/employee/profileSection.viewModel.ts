import { useEffect } from 'react';
import { Keyboard } from 'react-native';

import { EmployeeFormType, EmployeeSchema } from '~/components/modals/modalNewEmployee/modalNewEmployee.schema';
import { useAppForm } from '~/hooks/useAppForm';
import { useImageField } from '~/hooks/useImageField';
import { Employee, EmployeeProfile } from '~/models/employee.model';
import { employeeService } from '~/services/employeeService';
import { getAccountVersion } from '~/store/accountVersion';
import { toast } from '~/store/useToastStore';
import { formatPhone, normalizePhone } from '~/utils/phone';

import { useEmployeeSave } from './useEmployeeSave';

class ImageUploadError extends Error {}

const toForm = ({ name, phone }: Employee): EmployeeFormType => ({ name, phone: formatPhone(phone) });

export function useEmployeeProfileViewModel(employee: Employee) {
  const { save, isSaving, canSave } = useEmployeeSave(employee.id);
  const methods = useAppForm({ schema: EmployeeSchema, mode: 'onTouched', defaultValues: toForm(employee) });
  const { isDirty: isFormDirty, dirtyFields } = methods.formState;
  const { reset } = methods;
  const photo = useImageField({ kind: 'employee', savedUrl: employee.avatar_url });

  // Dados novos do banco entram na tela, menos por cima do que está sendo digitado
  useEffect(() => {
    if (!isFormDirty) reset(toForm(employee));
  }, [employee, isFormDirty, reset]);

  const resolvePhoto = async () => {
    try {
      return await photo.resolve();
    } catch {
      throw new ImageUploadError();
    }
  };

  const onSubmit = methods.handleSubmit(
    async (form) => {
      Keyboard.dismiss();
      const phone = normalizePhone(form.phone) || null;
      await save({
        request: async () => {
          const account = getAccountVersion();
          const avatarUrl = await resolvePhoto();
          if (account !== getAccountVersion()) throw new Error('A conta mudou durante a operação');
          const changes: Partial<EmployeeProfile> = {
            ...(dirtyFields.name && { name: form.name }),
            ...(dirtyFields.phone && { phone }),
            ...(avatarUrl !== undefined && { avatar_url: avatarUrl }),
          };
          if (Object.keys(changes).length === 0) return null;
          await employeeService.updateProfile(employee.id, changes);
          return changes;
        },
        success: 'Dados salvos!',
        onSaved: () => {
          reset({ name: form.name, phone: formatPhone(phone) });
          photo.reset();
        },
        onError: (error) => {
          if (!(error instanceof ImageUploadError)) return false;
          toast.error('Tente novamente ou remova a foto para salvar.', { title: 'Erro ao enviar a foto' });
          return true;
        },
      });
    },
    () => toast.error('Corrija os campos com erro para salvar.')
  );

  return { methods, photo, onSubmit, isSaving, canSave, isDirty: isFormDirty || photo.isDirty };
}
