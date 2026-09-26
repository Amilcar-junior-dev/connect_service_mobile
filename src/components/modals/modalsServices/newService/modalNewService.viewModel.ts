import { useEffect, useRef, useState } from 'react';

import { Modalize } from 'react-native-modalize';
import { z } from 'zod';

import { BaseSelectOption } from '~/components/inputs/selectInput/customSelectDropdown.scheme';
import { useAppForm } from '~/hooks/useAppForm';
import { useImagePicker } from '~/hooks/useImagePicker';
import { serviceCatalogService } from '~/services/serviceCatalogService';
import { useModalStore } from '~/store/useModalStore';
import { useServiceStore } from '~/store/useServiceStore';
import { toast } from '~/store/useToastStore';
import { mapSupabaseAuthError } from '~/utils/errorMapper';

import { ServiceSchema } from './modalNewService.schema';

export function useModalNewServiceViewModel() {
  const modalRef = useRef<Modalize>(null);
  const methods = useAppForm({ schema: ServiceSchema });

  const closeModal = useModalStore((state) => state.closeModal);
  const addService = useServiceStore((state) => state.addService);

  const [selectedColor, setSelectedColor] = useState<string>('#969E9E');
  const [coverImage, setCoverImage] = useState<string>('');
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
    try {
      setIsLoading(true);
      const remoteCategories = await serviceCatalogService.fetchCategories();
      const options: BaseSelectOption[] = remoteCategories.map((cat) => ({
        id: cat.id,
        label: cat.name,
      }));
      setCategories(options);
    } catch (error) {
      const mapped = mapSupabaseAuthError(error);
      toast.error(mapped.description, { title: 'Erro ao carregar categorias' });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    modalRef.current?.open();
    loadCategories();
  }, []);

  const handleClose = () => {
    modalRef.current?.close();
  };

  const onSubmit = methods.handleSubmit(
    async (data) => {
      if (isSubmitting) return;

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

        let finalImageUrl: string | undefined = undefined;

        if (coverImage && (coverImage.startsWith('file://') || coverImage.startsWith('ph://') || coverImage.startsWith('content://'))) {
          finalImageUrl = await serviceCatalogService.uploadServiceImage(coverImage);
        } else if (coverImage && coverImage.startsWith('http')) {
          finalImageUrl = coverImage;
        }

        const savedService = await serviceCatalogService.createService({
          name: data.service_name,
          description: data.description_service,
          price: serviceValue,
          duration_minutes: totalDuration,
          color: selectedColor,
          category_id: categoryId,
          cover_image_url: finalImageUrl || undefined,
        });

        // Adiciona à store para atualização imediata na UI
        addService({
          id: savedService.id,
          service_name: savedService.name,
          description_service: savedService.description || '',
          category: data.category,
          time_hours: Number(data.time_hours),
          time_minuts: Number(data.time_minuts),
          service_value: serviceValue,
          color: selectedColor,
          coverImage: finalImageUrl || undefined,
          createdAt: savedService.created_at,
        });

        toast.success('Serviço cadastrado com sucesso!', {
          title: 'Sucesso',
        });

        handleClose();
      } catch (error) {
        const mapped = mapSupabaseAuthError(error);
        toast.error(mapped.description, { title: 'Erro ao salvar serviço' });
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

  const handleSelectOrEditImage = async () => {
    const uri = await pickImage();
    if (uri) {
      setCoverImage(uri);
    }
  };

  const handleRemoveImage = () => {
    setCoverImage('');
  };

  const handleOpenCategoryModal = () => {
    setIsCategoryModalVisible(true);
  };

  const handleCloseCategoryModal = () => {
    setIsCategoryModalVisible(false);
    categoryMethods.reset({ new_category_name: '' });
  };

  const handleCreateCategory = categoryMethods.handleSubmit(async (data) => {
    try {
      const normalizedName = data.new_category_name?.trim() || '';

      const alreadyExists = categories.some(
        (cat) => cat.label?.trim()?.toLowerCase() === normalizedName.toLowerCase()
      );
      if (alreadyExists) {
        toast.warning('Você já possui uma categoria com este nome', {
          title: 'Categoria Duplicada',
        });
        return;
      }

      const created = await serviceCatalogService.createCategory(normalizedName);

      const newCat: BaseSelectOption = {
        id: created.id,
        label: created.name,
      };

      setCategories((prev) => [...prev, newCat]);
      methods.setValue('category', newCat);

      toast.success(`Categoria "${created.name}" criada com sucesso!`, {
        title: 'Categoria Criada',
      });

      handleCloseCategoryModal();
    } catch (error) {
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
  };
}