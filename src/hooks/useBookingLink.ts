import { Clipboard, Linking, Share } from 'react-native';

import { useCompanyStore } from '~/store/useCompanyStore';
import { toast } from '~/store/useToastStore';
import { bookingLink } from '~/utils/bookingLink';

/** Copiar, compartilhar e abrir o link da página. Quando não dá, avisa o motivo. */
export function useBookingLink() {
  const company = useCompanyStore((state) => state.company);
  const { url, problem } = bookingLink(company);

  const withLink = (serviceId: string | undefined, run: (url: string) => void) => {
    const link = bookingLink(company, serviceId);
    if (link.url === undefined) toast.info(link.problem);
    else run(link.url);
  };

  return {
    url,
    problem,
    copy: (serviceId?: string) =>
      withLink(serviceId, (link) => {
        Clipboard.setString(link);
        toast.success('Link copiado!');
      }),
    share: (serviceId?: string) =>
      withLink(serviceId, (message) => {
        Share.share({ message }).catch(() => toast.error('Não foi possível compartilhar. Tente copiar o link.'));
      }),
    open: () =>
      withLink(undefined, (link) => {
        Linking.openURL(link).catch(() => toast.error('Não foi possível abrir a página.'));
      }),
  };
}
