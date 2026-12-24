import React from 'react';

import { render } from '@testing-library/react-native';

import { Theme } from '~/styles/colors';

import { ExpandableCalendarScreen } from './ExpandableCalendar.view';

type CalendarProps = { theme: Record<string, string> };
const mockCalendar = jest.fn((_props: CalendarProps) => null);
jest.mock('react-native-calendars', () => ({
  CalendarProvider: ({ children }: { children: React.ReactNode }) => children,
  ExpandableCalendar: (props: CalendarProps) => mockCalendar(props),
  LocaleConfig: { locales: {} },
}));
jest.mock('~/hooks/colorScheme', () => ({
  useActiveTheme: () => jest.requireActual('~/styles/colors').Theme.dark,
}));
jest.mock('~/contexts/TabBarContext', () => ({ useTabBar: () => ({ tabBarOffset: { value: 0 } }) }));

it('[TDD-03] calendário usa o fundo do tema, sem vermelho', async () => {
  const view = await render(<ExpandableCalendarScreen />);
  const { theme } = mockCalendar.mock.calls[0][0];
  expect(theme.calendarBackground).toBe(Theme.dark.colors.surface);
  expect(theme.textDisabledColor).toBe(Theme.dark.colors.muted);
  expect(JSON.stringify(view.toJSON(), (key, value) => (key === 'refreshControl' ? undefined : value))).not.toContain('bg-red-600');
});
