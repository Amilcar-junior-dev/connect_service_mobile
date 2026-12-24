import { serviceCatalogService } from '~/services/serviceCatalogService';
import { mapServiceRecord } from '~/utils/serviceRecord';

import { getAccountVersion } from './accountVersion';
import { useServiceStore } from './useServiceStore';

/** Busca os serviços e atualiza o store. Ignora respostas e falhas de uma conta que já saiu. */
export async function loadServices(): Promise<void> {
  const account = getAccountVersion();
  try {
    const records = await serviceCatalogService.fetchServices();
    if (account === getAccountVersion()) useServiceStore.getState().setServices(records.map(mapServiceRecord));
  } catch (error) {
    if (account === getAccountVersion()) throw error;
  }
}
