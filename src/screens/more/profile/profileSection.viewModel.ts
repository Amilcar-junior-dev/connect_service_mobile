import { useEffect, useRef } from 'react';
import { Alert, Keyboard } from 'react-native';

import { useAppForm } from '~/hooks/useAppForm';
import { useImageField } from '~/hooks/useImageField';
import { Company, CompanyProfile } from '~/models/company.model';
import { companyService } from '~/services/companyService';
import { getAccountVersion } from '~/store/accountVersion';
import { toast } from '~/store/useToastStore';
import { formatPhone, normalizePhone } from '~/utils/phone';

import { useSectionSave } from '../useSectionSave';
import { ProfileForm, ProfileSchema } from './profileSection.schema';

const UNIQUE_VIOLATION = '23505';
const SLUG_TAKEN = 'Este endereço já está em uso';

class ImageUploadError extends Error {}

const toForm = (company: Company): ProfileForm => ({
  companyName: company.company_name,
  slug: company.slug,
  about: company.about ?? '',
  email: company.contact_email ?? '',
  phone: formatPhone(company.contact_phone),
  address: company.address ?? '',
  city: company.city ?? '',
  state: company.state ?? '',
  zipCode: company.zip_code ?? '',
  instagram: company.instagram ?? '',
  facebook: company.facebook ?? '',
  primaryColor: company.primary_color ?? '',
});

const toColumns = (form: ProfileForm): Record<keyof ProfileForm, Partial<CompanyProfile>> => ({
  companyName: { company_name: form.companyName },
  slug: { slug: form.slug },
  about: { about: form.about || null },
  email: { contact_email: form.email || null },
  phone: { contact_phone: normalizePhone(form.phone) || null },
  address: { address: form.address || null },
  city: { city: form.city || null },
  state: { state: form.state || null },
  zipCode: { zip_code: form.zipCode || null },
  instagram: { instagram: form.instagram || null },
  facebook: { facebook: form.facebook || null },
  primaryColor: { primary_color: form.primaryColor || null },
});

export function useProfileSectionViewModel(company: Company) {
  const { save, isSaving, canSave } = useSectionSave();
  const methods = useAppForm({ schema: ProfileSchema, mode: 'onTouched', defaultValues: toForm(company) });
  const { isDirty: isFormDirty, dirtyFields } = methods.formState;
  const { reset, setValue, setError } = methods;
  const isConfirming = useRef(false);

  const logo = useImageField({ kind: 'logo', savedUrl: company.logo_url });
  const cover = useImageField({ kind: 'cover', savedUrl: company.cover_url });
  const avatar = useImageField({ kind: 'avatar', savedUrl: company.avatar_url });
  const images = [logo, cover, avatar];

  // Dados novos do banco entram na tela, menos por cima do que está sendo digitado
  useEffect(() => {
    if (!isFormDirty) reset(toForm(company));
  }, [company, isFormDirty, reset]);

  const resolveImages = async () => {
    const account = getAccountVersion();
    try {
      const urls = { logo_url: await logo.resolve(), cover_url: await cover.resolve(), avatar_url: await avatar.resolve() };
      if (account !== getAccountVersion()) throw new Error('A conta mudou durante a operação');
      return urls;
    } catch {
      throw new ImageUploadError();
    }
  };

  /** Só o que o dono mudou: os outros campos podem ter sido alterados em outro aparelho. */
  const toChanges = async (form: ProfileForm): Promise<Partial<CompanyProfile>> => {
    const images = await resolveImages();
    const fields = Object.keys(dirtyFields) as (keyof ProfileForm)[];
    const columns = toColumns(form);
    return Object.assign(
      Object.fromEntries(Object.entries(images).filter(([, url]) => url !== undefined)),
      ...fields.map((field) => columns[field])
    );
  };

  const persist = (form: ProfileForm) =>
    save({
      changes: () => toChanges(form),
      request: companyService.updateProfile,
      success: 'Dados da empresa salvos!',
      onSaved: (saved) => {
        reset(toForm(saved));
        images.forEach((image) => image.reset());
      },
      onError: (error) => {
        if (error instanceof ImageUploadError) {
          toast.error('Tente novamente ou remova a imagem para salvar.', { title: 'Erro ao enviar a imagem' });
          return true;
        }
        if (typeof error === 'object' && error !== null && 'code' in error && error.code === UNIQUE_VIOLATION) {
          setError('slug', { message: SLUG_TAKEN });
          toast.error(SLUG_TAKEN);
          return true;
        }
        return false;
      },
    });

  const onSubmit = methods.handleSubmit(
    async (form) => {
      Keyboard.dismiss();
      if (!dirtyFields.slug || form.slug === company.slug) {
        await persist(form);
        return;
      }
      if (isConfirming.current) return;
      isConfirming.current = true;
      const account = getAccountVersion();
      Alert.alert(
        'Mudar o endereço da página?',
        `O endereço atual (${company.slug}) deixa de funcionar. Quem tiver o link antigo não vai encontrar sua página.`,
        [
          {
            text: 'Cancelar',
            style: 'cancel',
            onPress: () => {
              isConfirming.current = false;
            },
          },
          {
            text: 'Mudar endereço',
            style: 'destructive',
            onPress: () => {
              isConfirming.current = false;
              return account === getAccountVersion() ? persist(form) : undefined;
            },
          },
        ]
      );
    },
    () => toast.error('Corrija os campos com erro para salvar.')
  );

  return {
    methods,
    logo,
    cover,
    avatar,
    selectColor: (color: string) => setValue('primaryColor', color, { shouldDirty: true }),
    onSubmit,
    isSaving,
    canSave,
    isDirty: isFormDirty || images.some((image) => image.isDirty),
  };
}
