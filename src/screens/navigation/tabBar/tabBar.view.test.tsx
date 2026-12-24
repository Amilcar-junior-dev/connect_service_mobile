import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { fireEvent, render, screen } from '@testing-library/react-native';
import fs from 'fs';
import path from 'path';

import { TabBarProvider } from '~/contexts/TabBarContext';

import { CustomTabBar } from './tabBar.view';

// O Expo Router cria uma aba para cada arquivo desta pasta, mesmo sem <Tabs.Screen>
const routes = fs
  .readdirSync(path.join(__dirname, '../../../app/(private)/(tabs)'))
  .filter((file) => !file.startsWith('_'))
  .map((file) => path.parse(file).name);

describe('CustomTabBar', () => {
  it('[TDD-34] as abas são exatamente as cinco previstas', () => {
    expect([...routes].sort()).toEqual(['appointment', 'clients', 'home', 'more', 'services']);
  });

  it('[TDD-34] renderiza um ícone para cada rota e navega até Clientes', async () => {
    const navigate = jest.fn();
    const props = {
      state: { index: 0, routes: routes.map((name) => ({ key: name, name })) },
      navigation: { navigate },
    } as unknown as BottomTabBarProps;

    await render(
      <TabBarProvider>
        <CustomTabBar {...props} />
      </TabBarProvider>
    );

    const clientsTab = screen.getByTestId('tab-clients');
    await fireEvent.press(clientsTab);
    expect(navigate).toHaveBeenCalledWith('clients');
  });
});
