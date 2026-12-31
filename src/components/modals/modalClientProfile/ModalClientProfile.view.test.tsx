import { act, fireEvent, screen } from '@testing-library/react-native';
import { Alert, Linking } from 'react-native';

import { router } from 'expo-router';

import { appointmentService } from '~/services/appointmentService';
import { clientService } from '~/services/clientService';
import { useModalStore } from '~/store/useModalStore';
import { calculateAge } from '~/utils/birthDate';
import { answerAlert, booking } from '~/utils/testing/appointmentFixtures';
import { renderWithProviders } from '~/utils/testing/renderWithProviders';

import { ModalClientProfile } from './ModalClientProfile.view';

jest.mock('~/services/clientService', () => ({ clientService: { deleteClient: jest.fn() } }));
jest.mock('~/services/appointmentService', () => ({
  ...jest.requireActual('~/services/appointmentService'),
  appointmentService: { fetchAppointments: jest.fn() },
}));

const { pressHardwareBack } = jest.requireActual<{ pressHardwareBack: () => void }>('react-native-modalize');
const ana = {
  id: '1',
  name: 'Ana Carolina',
  phone: '11911111111',
  email: 'ana@example.com',
  birth_date: '10/05/1990',
  notes: 'Prefere sábado',
};

describe('ModalClientProfile', () => {
  it('[TDD-53] mostra todos os dados do cliente, com a idade', async () => {
    await renderWithProviders(<ModalClientProfile data={{ client: ana }} />);

    expect(screen.getByText('Ana Carolina')).toBeTruthy();
    expect(screen.getByText('(11) 91111-1111')).toBeTruthy();
    expect(screen.getByText('ana@example.com')).toBeTruthy();
    expect(screen.getByText(`10/05/1990 (${calculateAge('10/05/1990')} anos)`)).toBeTruthy();
    expect(screen.getByText('Prefere sábado')).toBeTruthy();
  });

  it('[TDD-53] cada botão faz a sua ação', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderWithProviders(<ModalClientProfile data={{ client: ana }} />);

    await fireEvent.press(screen.getByText('WhatsApp'));
    await fireEvent.press(screen.getByText('Ligar'));
    expect(openURL.mock.calls).toEqual([['whatsapp://send?phone=5511911111111'], ['tel:11911111111']]);

    await fireEvent.press(screen.getByText('Excluir Cliente'));
    expect(alert).toHaveBeenCalledWith('Excluir Cliente', expect.any(String), expect.any(Array));

    await fireEvent.press(screen.getByText('Editar Dados'));
    expect(useModalStore.getState()).toMatchObject({ activeModal: 'CLIENT', modalData: { client: ana } });
  });

  it('[TDD-57] X e botão voltar não fecham durante a exclusão', async () => {
    let fail: () => void = () => {};
    (clientService.deleteClient as jest.Mock).mockReturnValue(
      new Promise((_resolve, reject) => (fail = () => reject(new Error('sem rede'))))
    );
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    useModalStore.getState().openModal('CLIENT_PROFILE', { client: ana });
    await renderWithProviders(<ModalClientProfile data={{ client: ana }} />);
    await fireEvent.press(screen.getByText('Excluir Cliente'));
    await act(async () => {
      alert.mock.calls[0][2]?.find((button) => button.text === 'Excluir')?.onPress?.();
    });

    expect(screen.getByLabelText('Fechar').props.accessibilityState?.disabled).toBe(true);
    pressHardwareBack();
    expect(useModalStore.getState().activeModal).toBe('CLIENT_PROFILE');

    await act(async () => fail());
    await act(async () => pressHardwareBack());
    expect(useModalStore.getState().activeModal).toBeNull();
  });

  it('[TDD-18] agenda futura impede excluir e abre cada agendamento', async () => {
    jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    jest.mocked(clientService.deleteClient).mockRejectedValue({ code: 'AG005' });
    jest.mocked(appointmentService.fetchAppointments).mockResolvedValue([
      { ...booking, id: 'f1', client_id: '1', appointment_date: '2999-01-05' },
    ]);
    useModalStore.getState().openModal('CLIENT_PROFILE', { client: ana });
    await renderWithProviders(<ModalClientProfile data={{ client: ana }} />);
    await fireEvent.press(screen.getByText('Excluir Cliente'));
    await answerAlert('Excluir');
    expect(await screen.findByText('Toque em cada um para cancelar:')).toBeTruthy();
    expect(appointmentService.fetchAppointments).toHaveBeenCalledWith(
      expect.objectContaining({ clientId: '1', onlyOpen: true })
    );
    await fireEvent.press(screen.getByLabelText(/Abrir agendamento de Ana/));
    expect(router.navigate).toHaveBeenCalledWith({ pathname: '/booking/[id]', params: { id: 'f1' } });
    // A janela sai da frente dos detalhes
    expect(useModalStore.getState().activeModal).toBeNull();
  });

  it('[TDD-66] não fecha com toque no fundo', async () => {
    useModalStore.getState().openModal('CLIENT_PROFILE', { client: ana });
    await renderWithProviders(<ModalClientProfile data={{ client: ana }} />);
    await fireEvent.press(screen.getByTestId('modalize-overlay'));
    expect(useModalStore.getState().activeModal).toBe('CLIENT_PROFILE');
  });
});
