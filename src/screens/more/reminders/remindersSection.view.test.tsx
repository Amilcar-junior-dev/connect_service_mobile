import { Linking } from 'react-native';

import * as Notifications from 'expo-notifications';

import { fireEvent, screen } from '@testing-library/react-native';

import { useReminderStore } from '~/store/useReminderStore';
import { renderWithProviders } from '~/utils/testing/renderWithProviders';

import { RemindersSection } from './RemindersSection.view';

jest.mock('~/services/appointmentService', () => ({ appointmentService: { fetchAppointments: jest.fn(async () => []) } }));

const answer = (granted: boolean, canAskAgain: boolean) =>
  jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({ granted, canAskAgain } as never);
const open = () => renderWithProviders(<RemindersSection isOpen onToggle={jest.fn()} />);

beforeEach(() => useReminderStore.setState({ isEnabled: true, permission: 'undetermined' }));

it('[TDD-26] permissão negada explica e abre os ajustes', async () => {
  const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
  answer(false, false);
  await open();
  expect(await screen.findByText(/estão bloqueadas neste celular/)).toBeTruthy();
  await fireEvent.press(screen.getByText('Abrir ajustes do celular'));
  expect(openSettings).toHaveBeenCalledTimes(1);
});

it('[TDD-26] pode ser desligado e ligado', async () => {
  answer(true, true);
  await open();
  await fireEvent.press(screen.getByLabelText('Avisos desligados'));
  expect(useReminderStore.getState().isEnabled).toBe(false);
  expect(screen.queryByText(/bloqueadas/)).toBeNull();
  await fireEvent.press(screen.getByLabelText('Avisos ligados'));
  expect(useReminderStore.getState().isEnabled).toBe(true);
});
