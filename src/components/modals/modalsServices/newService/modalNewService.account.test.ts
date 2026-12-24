import { act, renderHook } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { Service } from '~/models/service.model';
import { serviceCatalogService } from '~/services/serviceCatalogService';
import { bumpAccountVersion } from '~/store/accountVersion';
import { useServiceStore } from '~/store/useServiceStore';
import { useToastStore } from '~/store/useToastStore';

import { useModalNewServiceViewModel } from './modalNewService.viewModel';

jest.mock('~/services/serviceCatalogService', () => ({
  serviceCatalogService: {
    fetchCategories: jest.fn(),
    createCategory: jest.fn(),
    createService: jest.fn(),
    updateService: jest.fn(),
    deleteService: jest.fn(),
    uploadServiceImage: jest.fn(),
  },
}));
jest.mock('~/hooks/useImagePicker', () => ({
  useImagePicker: () => ({ pickImage: async () => ({ uri: 'file:///capa.jpg', base64: 'YWJj' }) }),
}));

const api = serviceCatalogService as jest.Mocked<typeof serviceCatalogService>;
const existing: Service = {
  id: 'srv-1',
  service_name: 'Corte',
  description_service: 'Tesoura',
  category: { id: 'cat-1', label: 'Barbearia' },
  time_hours: 0,
  time_minuts: 30,
  service_value: 50,
  color: '#189143',
  createdAt: '2026-01-01',
};
const record = {
  id: 'srv-1',
  company_id: 'empresa-A',
  category_id: 'cat-1',
  name: 'Corte novo',
  description: 'Tesoura',
  price: 50,
  duration_minutes: 30,
  color: '#189143',
  cover_image_url: null,
  active: true,
  created_at: '2026-01-01',
  updated_at: '2026-01-01',
};
const category = { id: 'cat-2', company_id: 'empresa-A', name: 'Massagem', created_at: '2026-01-01' };

/** Responde com sucesso ou erro logo depois de a conta mudar. */
const afterSwitch = (result: unknown) => async () => {
  bumpAccountVersion();
  if (result instanceof Error) throw result;
  return result as never;
};
const names = () => useServiceStore.getState().services.map((service) => service.service_name);
const toastVisible = () => useToastStore.getState().visible;

async function setup(initial?: Service) {
  const { result } = await renderHook(() => useModalNewServiceViewModel(initial));
  await act(async () => {
    result.current.methods.setValue('service_name', 'Corte novo');
    result.current.methods.setValue('description_service', 'Tesoura');
    result.current.methods.setValue('category', { id: 'cat-1', label: 'Barbearia' });
    result.current.methods.setValue('time_hours', 0);
    result.current.methods.setValue('time_minuts', 30);
    result.current.methods.setValue('service_value', 'R$ 50,00');
  });
  return {
    vm: result,
    submit: () => act(async () => result.current.onSubmit()),
    pickCover: () => act(async () => result.current.handleSelectOrEditImage()),
    createCategory: async () => {
      await act(async () => result.current.categoryMethods.setValue('new_category_name', 'Massagem'));
      await act(async () => result.current.handleCreateCategory());
    },
    confirmDelete: async () => {
      const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
      result.current.handleDeleteService();
      const confirm = alert.mock.calls[0][2]?.find((button) => button.text === 'Excluir');
      await act(async () => confirm?.onPress?.());
    },
  };
}

describe('useModalNewServiceViewModel: troca de conta', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    jest.resetAllMocks();
    useServiceStore.setState({ services: [existing] });
    useToastStore.setState({ visible: false });
    api.fetchCategories.mockResolvedValue([]);
  });

  it.each([
    ['novo', undefined, null],
    ['editado', existing, null],
    ['novo, com falha no envio', undefined, new Error('sem rede')],
  ])('[TDD-26] serviço %s não é gravado se a conta mudar durante o envio da capa', async (_name, initial, failure) => {
    api.uploadServiceImage.mockImplementation(afterSwitch(failure ?? 'https://url.com/capa.jpg'));
    const { submit, pickCover } = await setup(initial);
    await pickCover();
    await submit();
    expect(api.uploadServiceImage).toHaveBeenCalled();
    expect(api.createService).not.toHaveBeenCalled();
    expect(api.updateService).not.toHaveBeenCalled();
    expect(names()).toEqual(['Corte']);
    expect(toastVisible()).toBe(false);
  });

  it.each([
    ['sucesso', record],
    ['erro', new Error('sem rede')],
  ])('[TDD-27] ignora na conta nova o resultado de criar, editar e excluir (%s)', async (_name, result) => {
    api.createService.mockImplementation(afterSwitch(result));
    api.updateService.mockImplementation(afterSwitch(result));
    api.deleteService.mockImplementation(afterSwitch(result));

    await (await setup()).submit();
    expect(api.createService).toHaveBeenCalled();
    expect(names()).toEqual(['Corte']);
    expect(toastVisible()).toBe(false);

    await (await setup(existing)).submit();
    expect(api.updateService).toHaveBeenCalled();
    expect(names()).toEqual(['Corte']);
    expect(toastVisible()).toBe(false);

    await (await setup(existing)).confirmDelete();
    expect(api.deleteService).toHaveBeenCalled();
    expect(names()).toEqual(['Corte']);
    expect(toastVisible()).toBe(false);
  });

  it.each([
    ['sucesso', category],
    ['erro', new Error('sem rede')],
  ])('[TDD-28] ignora na conta nova as categorias pedidas pela anterior (%s)', async (_name, result) => {
    api.fetchCategories.mockImplementation(afterSwitch(result instanceof Error ? result : [result]));
    api.createCategory.mockImplementation(afterSwitch(result));
    const { vm, createCategory } = await setup();
    expect(vm.current.categories).toEqual([]);
    expect(toastVisible()).toBe(false);

    await createCategory();
    expect(api.createCategory).toHaveBeenCalledWith('Massagem');
    expect(vm.current.categories).toEqual([]);
    expect(vm.current.methods.getValues('category')).toEqual({ id: 'cat-1', label: 'Barbearia' });
    expect(toastVisible()).toBe(false);
  });

  it('[TDD-30] sem troca de conta, criar, editar e excluir atualizam a lista e avisam', async () => {
    api.updateService.mockResolvedValue(record);
    await (await setup(existing)).submit();
    expect(names()).toEqual(['Corte novo']);
    expect(toastVisible()).toBe(true);

    useToastStore.setState({ visible: false });
    api.deleteService.mockResolvedValue(undefined);
    await (await setup(existing)).confirmDelete();
    expect(names()).toEqual([]);
    expect(toastVisible()).toBe(true);

    useToastStore.setState({ visible: false });
    api.createService.mockResolvedValue({ ...record, id: 'srv-2' });
    await (await setup()).submit();
    expect(names()).toEqual(['Corte novo']);
    expect(toastVisible()).toBe(true);
  });

  it('[TDD-30] sem troca de conta, a falha continua sendo avisada', async () => {
    api.createService.mockRejectedValue(new Error('sem rede'));
    await (await setup()).submit();
    expect(names()).toEqual(['Corte']);
    expect(toastVisible()).toBe(true);
  });
});
