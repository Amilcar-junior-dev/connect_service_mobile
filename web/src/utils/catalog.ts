import type { Employee, Page, Service } from '~/models/page.model';

/** O banco recusa mais do que isso. */
export const MAX_SERVICES = 20;
const NO_CATEGORY = 'Outros';

export interface Category {
  name: string;
  services: Service[];
}

/** Agrupa na ordem que veio do banco, com os sem categoria no fim. */
export function groupByCategory(services: Service[]): Category[] {
  const groups = new Map<string, Service[]>();
  const loose: Service[] = [];
  services.forEach((service) => {
    const name = service.category?.trim();
    if (!name) loose.push(service);
    else groups.set(name, [...(groups.get(name) ?? []), service]);
  });
  // Uma categoria do dono também pode se chamar "Outros"
  if (loose.length) {
    const own = groups.get(NO_CATEGORY) ?? [];
    groups.delete(NO_CATEGORY);
    groups.set(NO_CATEGORY, [...own, ...loose]);
  }
  return Array.from(groups, ([name, list]) => ({ name, services: list }));
}

export const doesAll = (employee: Employee, serviceIds: string[]): boolean =>
  serviceIds.every((id) => employee.services.includes(id));

/** Se alguém faz este serviço junto com os já escolhidos. */
export const canAdd = (page: Page, chosen: string[], id: string): boolean =>
  page.employees.some((employee) => doesAll(employee, [...chosen, id]));

export const asksEmployee = (page: Page): boolean => page.rules.choose_employee && page.employees.length > 1;

export const pickServices = (page: Page, ids: string[]): Service[] =>
  page.services.filter((service) => ids.includes(service.id));

export interface Totals {
  /** Vazio quando o dono esconde os preços. */
  price: number | null;
  minutes: number;
}

export function totalsOf(page: Page, ids: string[]): Totals {
  const services = pickServices(page, ids);
  const cents = services.reduce((sum, service) => sum + Math.round((service.price ?? 0) * 100), 0);
  return {
    price: page.rules.show_prices ? cents / 100 : null,
    minutes: services.reduce((sum, service) => sum + service.minutes, 0),
  };
}
