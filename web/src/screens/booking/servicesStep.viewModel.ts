import { useState } from 'react';

import { canAdd, groupByCategory, MAX_SERVICES } from '~/utils/catalog';
import { countOf, formatDuration, formatPrice } from '~/utils/format';
import { safeImage } from '~/utils/links';

import type { ReadyFlow } from './bookingFlow.viewModel';

export function useServicesStepViewModel(flow: ReadyFlow) {
  const { page, choices, toggleService } = flow;
  const chosen = choices.serviceIds;
  const categories = groupByCategory(page.services);
  const [openName, setOpenName] = useState<string | null>(
    () => (categories.find((category) => category.services.some((service) => chosen.includes(service.id))) ?? categories[0])?.name ?? null,
  );

  const blockedReason = (id: string): string => {
    if (chosen.includes(id)) return '';
    if (chosen.length >= MAX_SERVICES) return `O limite é de ${MAX_SERVICES} serviços por agendamento.`;
    return canAdd(page, chosen, id) ? '' : 'Nenhum profissional faz junto com o que você escolheu. Marque separado.';
  };

  return {
    isEmpty: categories.length === 0,
    categories: categories.map((category) => {
      const count = category.services.filter((service) => chosen.includes(service.id)).length;
      return {
        name: category.name,
        isOpen: category.name === openName,
        hasChosen: count > 0,
        countText: count ? countOf(count, 'escolhido', 'escolhidos') : countOf(category.services.length, 'serviço', 'serviços'),
        services: category.services.map((service) => {
          const reason = blockedReason(service.id);
          return {
            id: service.id,
            name: service.name,
            description: service.description?.trim() ?? '',
            image: safeImage(service.image_url),
            detail: reason || formatDuration(service.minutes),
            price: service.price === null ? '' : formatPrice(service.price),
            isChosen: chosen.includes(service.id),
            isBlocked: reason !== '',
          };
        }),
      };
    }),
    toggleCategory: (name: string) => setOpenName((current) => (current === name ? null : name)),
    toggleService,
  };
}
