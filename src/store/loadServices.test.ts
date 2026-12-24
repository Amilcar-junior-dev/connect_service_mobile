import { Service } from '~/models/service.model';
import { serviceCatalogService } from '~/services/serviceCatalogService';

import { bumpAccountVersion } from './accountVersion';
import { loadServices } from './loadServices';
import { useServiceStore } from './useServiceStore';

jest.mock('~/services/serviceCatalogService', () => ({ serviceCatalogService: { fetchServices: jest.fn() } }));

const fetchServices = serviceCatalogService.fetchServices as jest.Mock;
const record = { id: 's1', name: 'Corte', price: 50, duration_minutes: 90 };
const current = { id: 'b1', service_name: 'Serviço da conta B' } as Service;

describe('loadServices', () => {
  beforeEach(() => useServiceStore.setState({ services: [current] }));

  it('[TDD-52] grava os serviços da conta atual e repassa falhas', async () => {
    fetchServices.mockResolvedValueOnce([record]).mockRejectedValueOnce(new Error('sem rede'));
    await loadServices();
    expect(useServiceStore.getState().services).toEqual([
      expect.objectContaining({ id: 's1', service_name: 'Corte', time_hours: 1, time_minuts: 30 }),
    ]);
    await expect(loadServices()).rejects.toThrow('sem rede');
  });

  it.each(['sucesso', 'erro'])('[TDD-52] ignora resposta atrasada da conta anterior com %s', async (outcome) => {
    fetchServices.mockImplementation(async () => {
      bumpAccountVersion();
      if (outcome === 'erro') throw new Error('sem rede');
      return [record];
    });
    await expect(loadServices()).resolves.toBeUndefined();
    expect(useServiceStore.getState().services).toEqual([current]);
  });
});
