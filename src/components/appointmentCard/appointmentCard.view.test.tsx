import React from 'react';

import { render, screen } from '@testing-library/react-native';

import { booking } from '~/utils/testing/appointmentFixtures';

import { AppointmentCard } from './Appointment.view';

it('[TDD-11] mostra "Pelo link" ao lado da situação, só no que veio do link', async () => {
  const view = await render(<AppointmentCard appointment={{ ...booking, source: 'link' }} />);
  expect(screen.getByText('Confirmado · Pelo link')).toBeTruthy();
  expect(screen.getByLabelText(/Confirmado · Pelo link$/)).toBeTruthy();
  await view.rerender(<AppointmentCard appointment={{ ...booking, source: 'app' }} />);
  expect(screen.getByText('Confirmado')).toBeTruthy();
  // Agenda salva no aparelho por uma versão anterior
  await view.rerender(<AppointmentCard appointment={booking} />);
  expect(screen.getByText('Confirmado')).toBeTruthy();
});
