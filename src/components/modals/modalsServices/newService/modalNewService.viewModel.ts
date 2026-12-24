import { useEffect, useRef, useState } from 'react';

import { Modalize } from 'react-native-modalize';
import { z } from 'zod';

import { BaseSelectOption } from '~/components/inputs/selectInput/customSelectDropdown.scheme';
import { useAppForm } from '~/hooks/useAppForm';
import { useImagePicker } from '~/hooks/useImagePicker';
import { serviceCatalogService } from '~/services/serviceCatalogService';
import { getAccountVersion } from '~/store/accountVersion';
import { useModalStore } from '~/store/useModalStore';
import { useServiceStore } from '~/store/useServiceStore';
import { toast } from '~/store/useToastStore';
import { mapSupabaseAuthError } from '~/utils/errorMapper';

import { ServiceSchema } from './modalNewService.schema';

import { Alert } from 'react-native';

/** Marca a conta atual e devolve uma função que diz se ela mudou desde então. */
function watchAccount(): () => boolean {
  const account = getAccountVersion();
  return () => account !== getAccountVersion();
}

export function useModalNewServiceViewModel(initialData?: Record<string, any> | null) {
  const modalRef = useRef<Modalize>(null);
  const methods = useAppForm({ schema: ServiceSchema });

  const closeModal = useModalStore((state) => state.closeModal);
  const addService = useServiceStore((state) => state.addService);
  const updateServiceStore = useServiceStore((state) => state.updateService);
  const removeService = useServiceStore((state) => state.removeService);

  const isEditing = Boolean(initialData?.id);

  const [selectedColor, setSelectedColor] = useState<string>('#969E9E');
  const [coverImage, setCoverImage] = useState<string>('');
  const [coverImageBase64, setCoverImageBase64] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Estados para gerenciamento dinâmico de categorias
  const [categories, setCategories] = useState<BaseSelectOption[]>([]);
  const [isCategoryModalVisible, setIsCategoryModalVisible] = useState(false);

  // Formulário do modal de criar categoria
  const categoryMethods = useAppForm({
    schema: z.object({
      new_category_name: z.string().min(1, 'Nome é obrigatório'),
    }),
  });

  const { pickImage } = useImagePicker();

  const loadCategories = async () => {
    const accountChanged = watchAccount();
    try {
      setIsLoading(true);
      const remoteCategories = await serviceCatalogService.fetchCategories();
      if (accountChanged()) return;
      const options: BaseSelectOption[] = remoteCategories.map((cat) => ({
        id: cat.id,
        label: cat.name,
      }));
      setCategories(options);
    } catch (error) {
      if (accountChanged()) return;
      const mapped = mapSupabaseAuthError(error);
      toast.error(mapped.description, { title: 'Erro ao carregar categorias' });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    modalRef.current?.open();
    loadCategories();

    if (isEditing && initialData) {
      methods.setValue('service_name', initialData.service_name || '');
      methods.setValue('description_service', initialData.description_service || '');
      if (initialData.category) {
        methods.setValue('category', initialData.category);
      }
      methods.setValue('time_hours', String(initialData.time_hours || 0));
      methods.setValue('time_minuts', String(initialData.time_minuts || 0));
      
      const val = initialData.service_value != null ? initialData.service_value.toFixed(2).replace('.', ',') : '0,00';
      methods.setValue('service_value', val);

      if (initialData.color) setSelectedColor(initialData.color);
      if (initialData.coverImage) setCoverImage(initialData.coverImage);
    }
  }, [initialData, isEditing]);

  const handleClose = () => {
    modalRef.current?.close();
  };

  const onSubmit = methods.handleSubmit(
    async (data) => {
      if (isSubmitting) return;
      const accountChanged = watchAccount();

      try {
        setIsSubmitting(true);
        const cleanValue = data.service_value
          .replace(/[^\d,.-]/g, '')
          .replace(/\./g, '')
          .replace(',', '.');
        const serviceValue = parseFloat(cleanValue) || 0;

        const totalDuration =
          Number(data.time_hours || 0) * 60 + Number(data.time_minuts || 0);

        if (totalDuration <= 0 || totalDuration > 720) {
          setIsSubmitting(false);
          return;
        }

        const categoryId =
          typeof data.category === 'object' && data.category !== null
            ? String(data.category.id)
            : undefined;

        let finalImageUrl: string | null = null;

        if (coverImage && (coverImage.startsWith('file://') || coverImage.startsWith('ph://') || coverImage.startsWith('content://'))) {
          finalImageUrl = await serviceCatalogService.uploadServiceImage(coverImage, coverImageBase64 || undefined);
          if (accountChanged()) return;
        } else if (coverImage && coverImage.startsWith('http')) {
          finalImageUrl = coverImage;
        }

        if (isEditing && initialData?.id) {
          const savedService = await serviceCatalogService.updateService(initialData.id, {
            name: data.service_name,
            description: data.description_service,
            price: serviceValue,
            duration_minutes: totalDuration,
            color: selectedColor,
            category_id: categoryId,
            cover_image_url: coverImage ? (finalImageUrl || null) : null,
          });
          if (accountChanged()) return;

          updateServiceStore({
            id: initialData.id,
            service_name: savedService.name,
            description_service: savedService.description || '',
            category: data.category as any,
            time_hours: Number(data.time_hours),
            time_minuts: Number(data.time_minuts),
            service_value: serviceValue,
            color: selectedColor,
            coverImage: savedService.cover_image_url || undefined,
            createdAt: savedService.created_at,
          });

          toast.success('Serviço atualizado com sucesso!', { title: 'Sucesso' });
        } else {
          const savedService = await serviceCatalogService.createService({
            name: data.service_name,
            description: data.description_service,
            price: serviceValue,
            duration_minutes: totalDuration,
            color: selectedColor,
            category_id: categoryId,
            cover_image_url: finalImageUrl || undefined,
          });
          if (accountChanged()) return;

          addService({
            id: savedService.id,
            service_name: savedService.name,
            description_service: savedService.description || '',
            category: data.category as any,
            time_hours: Number(data.time_hours),
            time_minuts: Number(data.time_minuts),
            service_value: serviceValue,
            color: selectedColor,
            coverImage: finalImageUrl || undefined,
            createdAt: savedService.created_at,
          });

          toast.success('Serviço cadastrado com sucesso!', { title: 'Sucesso' });
        }

        handleClose();
      } catch (error) {
        if (accountChanged()) return;
        const mapped = mapSupabaseAuthError(error);
        toast.error(mapped.description, { title: isEditing ? 'Erro ao atualizar serviço' : 'Erro ao salvar serviço' });
      } finally {
        setIsSubmitting(false);
      }
    },
    (_erros) => {
      toast.warning('Verifique os campos obrigatórios do formulário', {
        title: 'Formulário Inválido',
      });
    }
  );

  const handleDeleteService = () => {
    if (!initialData?.id) return;

    Alert.alert(
      'Excluir Serviço',
      'Tem certeza que deseja excluir este serviço? O histórico de agendamentos será preservado.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: async () => {
            const accountChanged = watchAccount();
            try {
              setIsSubmitting(true);
              await serviceCatalogService.deleteService(initialData.id);
              if (accountChanged()) return;
              removeService(initialData.id);
              toast.success('Serviço excluído com sucesso!', { title: 'Sucesso' });
              handleClose();
            } catch (error) {
              if (accountChanged()) return;
              const mapped = mapSupabaseAuthError(error);
              toast.error(mapped.description, { title: 'Erro ao excluir serviço' });
            } finally {
              setIsSubmitting(false);
            }
          },
        },
      ]
    );
  };

  const handleSelectOrEditImage = async () => {
    const result = await pickImage();
    const uri = result?.uri;
    const base64 = result?.base64;
    if (uri) {
      setCoverImage(uri);
      setCoverImageBase64(base64 || null);
    }
  };

  const handleRemoveImage = () => {
    setCoverImage('');
    setCoverImageBase64(null);
  };

  const handleOpenCategoryModal = () => {
    setIsCategoryModalVisible(true);
  };

  const handleCloseCategoryModal = () => {
    setIsCategoryModalVisible(false);
    categoryMethods.reset({ new_category_name: '' });
  };

  const handleCreateCategory = categoryMethods.handleSubmit(async (data) => {
    const accountChanged = watchAccount();
    try {
      const normalizedName = data.new_category_name?.trim() || '';

      const alreadyExists = categories.some(
        (cat) => cat.label?.trim()?.toLowerCase() === normalizedName.toLowerCase()
      );
      if (alreadyExists) {
        categoryMethods.setError('new_category_name', { type: 'manual', message: 'Você já possui uma categoria com este nome' });
        return;
      }

      const created = await serviceCatalogService.createCategory(normalizedName);
      if (accountChanged()) return;

      const newCat: BaseSelectOption = {
        id: created.id,
        label: created.name,
      };

      setCategories((prev) => [...prev, newCat]);
      methods.setValue('category', newCat);

      handleCloseCategoryModal();
    } catch (error) {
      if (accountChanged()) return;
      const mapped = mapSupabaseAuthError(error);
      toast.error(mapped.description, { title: 'Erro ao criar categoria' });
    }
  });

  return {
    modalRef,
    methods,
    selectedColor,
    onSubmit,
    setSelectedColor,
    coverImage,
    handleSelectOrEditImage,
    handleRemoveImage,
    handleClose,
    closeModal,
    categories,
    isCategoryModalVisible,
    categoryMethods,
    handleOpenCategoryModal,
    handleCloseCategoryModal,
    handleCreateCategory,
    isLoading,
    isSubmitting,
    isEditing,
    handleDeleteService,
  };
}