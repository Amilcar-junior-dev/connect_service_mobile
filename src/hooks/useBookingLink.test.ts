import { Clipboard, Linking, Share } from 'react-native';

import { act, renderHook } from '@testing-library/react-native';

import { Company } from '~/models/company.model';
import { useCompanyStore } from '~/store/useCompanyStore';
import { useToastStore } from '~/store/useToastStore';

import { useBookingLink } from './useBookingLink';

const toastText = () => useToastStore.getState().description;

beforeEach(() => {
  process.env.EXPO_PUBLIC_BOOKING_URL = 'https://site.teste';
  useToastStore.setState({ description: '' });
  useCompanyStore.setState({ company: { slug: 'studio-ana', booking_page_enabled: true } as Company });
  jest.spyOn(Clipboard, 'setString').mockImplementation(() => undefined);
  jest.spyOn(Share, 'share').mockResolvedValue({ action: 'dismissedAction' });
  jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
});

it('[TDD-09] copia, compartilha e abre o link', async () => {
  const { result } = await renderHook(() => useBookingLink());
  await act(async () => result.current.copy('s1'));
  expect(Clipboard.setString).toHaveBeenCalledWith('https://site.teste/studio-ana?service=s1');
  expect(toastText()).toBe('Link copiado!');
  useToastStore.setState({ description: '' });
  await act(async () => result.current.share());
  expect(Share.share).toHaveBeenCalledWith({ message: 'https://site.teste/studio-ana' });
  await act(async () => result.current.open());
  expect(Linking.openURL).toHaveBeenCalledWith('https://site.teste/studio-ana');
  // Fechar a janela sem enviar não é erro
  expect(toastText()).toBe('');
});

it('[TDD-09] com a página desligada, avisa e não copia, compartilha nem abre', async () => {
  useCompanyStore.setState({ company: { slug: 'studio-ana', booking_page_enabled: false } as Company });
  const { result } = await renderHook(() => useBookingLink());
  for (const run of [() => result.current.copy(), () => result.current.share(), () => result.current.open()]) {
    useToastStore.setState({ description: '' });
    await act(async () => run());
    expect(toastText()).toBe('Ligue a página em "Mais" para usar o link.');
  }
  expect(Clipboard.setString).not.toHaveBeenCalled();
  expect(Share.share).not.toHaveBeenCalled();
  expect(Linking.openURL).not.toHaveBeenCalled();
});

it('[TDD-09] falha do celular ao compartilhar ou abrir aparece', async () => {
  jest.mocked(Share.share).mockRejectedValue(new Error('x'));
  jest.mocked(Linking.openURL).mockRejectedValue(new Error('x'));
  const { result } = await renderHook(() => useBookingLink());
  await act(async () => result.current.share());
  expect(toastText()).toBe('Não foi possível compartilhar. Tente copiar o link.');
  await act(async () => result.current.open());
  expect(toastText()).toBe('Não foi possível abrir a página.');
});
