import { Linking } from 'react-native';

import { useToastStore } from '~/store/useToastStore';

import { openPhoneCall, openWhatsApp } from './contact';

describe('contact', () => {
  const openURL = jest.spyOn(Linking, 'openURL');

  beforeEach(() => {
    openURL.mockReset();
    useToastStore.setState({ visible: false, description: '' });
  });

  it('[TDD-18] abre o WhatsApp e o discador com o número certo', async () => {
    openURL.mockResolvedValue(true);

    await openWhatsApp('(11) 98888-7777');
    await openPhoneCall('11988887777');

    expect(openURL).toHaveBeenNthCalledWith(1, 'whatsapp://send?phone=5511988887777');
    expect(openURL).toHaveBeenNthCalledWith(2, 'tel:11988887777');
    expect(useToastStore.getState().visible).toBe(false);
  });

  it('[TDD-19] avisa quando o WhatsApp não abre', async () => {
    openURL.mockRejectedValue(new Error('sem app'));
    await openWhatsApp('11988887777');
    expect(useToastStore.getState()).toMatchObject({
      visible: true,
      description: 'Não foi possível abrir o WhatsApp',
    });
  });

  it('[TDD-19] avisa quando o aparelho não faz ligações', async () => {
    openURL.mockRejectedValue(new Error('sem discador'));
    await openPhoneCall('11988887777');
    expect(useToastStore.getState()).toMatchObject({
      visible: true,
      description: 'Não foi possível iniciar a ligação',
    });
  });
});
