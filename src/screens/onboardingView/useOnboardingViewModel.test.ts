import { renderHook, act } from '@testing-library/react-native';
import { useOnboardingViewModel } from './useOnboardingViewModel';
import { bumpAccountVersion } from '~/store/accountVersion';
import { useToastStore } from '~/store/useToastStore';
import { useOnboardingStore } from '~/store/useOnboardingStore';
import { companyService, SlugUnavailableError } from '~/services/companyService';
import { Alert } from 'react-native';
import { router } from 'expo-router';

// Mocks
jest.mock('~/services/companyService', () => ({
  companyService: {
    createCompany: jest.fn(),
    uploadProfilePhoto: jest.fn(),
    getCompanyByOwner: jest.fn(async () => null),
  },
  SlugUnavailableError: class SlugUnavailableError extends Error {},
}));

jest.mock('~/services/accountDeletionService', () => ({
  accountDeletionService: { getPurgeDate: jest.fn(async () => null) },
}));

jest.mock('expo-router', () => ({
  router: {
    replace: jest.fn(),
    push: jest.fn(),
  },
}));

jest.spyOn(Alert, 'alert').mockImplementation(() => {});

describe('useOnboardingViewModel (Benchmark Redesign 4-Steps Test Suite)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useOnboardingStore.getState().resetOnboarding();
  });

  // [TDD-01]
  it('deve iniciar no Passo 1 com valores padrão vazios e barra de progresso em 25%', async () => {
    const { result } = await renderHook(() => useOnboardingViewModel());
    expect(result.current.currentStep).toBe(1);
    expect(result.current.progressPercentage).toBe('25%');
    expect(result.current.firstName).toBe('');
  });

  // [TDD-02]
  it('deve validar nome de pelo menos 2 caracteres no Passo 1 e progredir para o Passo 2 com 50%', async () => {
    const { result } = await renderHook(() => useOnboardingViewModel());

    await act(async () => {
      result.current.setFirstName('Junior');
      result.current.setLastName('Oliveira');
    });

    await act(async () => {
      const success = result.current.handleStep1Next();
      expect(success).toBe(true);
    });

    expect(result.current.currentStep).toBe(2);
    expect(result.current.progressPercentage).toBe('50%');
  });

  // [TDD-03]
  it('deve aceitar especialização customizada digitada no input do Passo 2', async () => {
    const { result } = await renderHook(() => useOnboardingViewModel());

    await act(async () => {
      result.current.setFirstName('Junior');
    });
    await act(async () => {
      result.current.handleStep1Next();
    });

    await act(async () => {
      result.current.setCustomSpecialization('Podóloga');
    });
    await act(async () => {
      const success = result.current.handleStep2Next();
      expect(success).toBe(true);
    });

    expect(result.current.currentStep).toBe(3);
    expect(result.current.progressPercentage).toBe('75%');
    expect(useOnboardingStore.getState().specialization).toBe('Podóloga');
  });

  // [TDD-04]
  it('deve autocompletar o endereço no Passo 3 ao buscar um CEP de 8 dígitos', async () => {
    const fakeViaCepResponse = {
      logradouro: 'Rua Flamboyant',
      localidade: 'São Paulo',
      uf: 'SP',
    };

    global.fetch = jest.fn().mockResolvedValue({
      json: jest.fn().mockResolvedValue(fakeViaCepResponse),
    } as any);

    const { result } = await renderHook(() => useOnboardingViewModel());

    await act(async () => {
      await result.current.setZipCode('01001-000');
    });

    expect(result.current.address).toBe('Rua Flamboyant');
    expect(result.current.city).toBe('São Paulo');
    expect(result.current.state).toBe('SP');
  });

  // [TDD-05]
  it('deve marcar a barra de progresso em 90% no Passo 4 e atingir 100% apenas após o clique bem-sucedido em finalizar', async () => {
    (companyService.createCompany as jest.Mock).mockResolvedValue({ id: 'company-999' });

    const { result } = await renderHook(() => useOnboardingViewModel());

    // Passo 1
    await act(async () => { result.current.setFirstName('Junior'); });
    await act(async () => { result.current.handleStep1Next(); });

    // Passo 2
    await act(async () => { result.current.setSpecialization('Barbeiro(a)'); });
    await act(async () => { result.current.handleStep2Next(); });

    // Passo 3
    await act(async () => { result.current.setWorkplaceName('Vikings barbudos'); });
    await act(async () => { result.current.handleStep3Next(); });

    expect(result.current.currentStep).toBe(4);
    expect(result.current.progressPercentage).toBe('90%');

    // Clica em Finalizar
    await act(async () => {
      await result.current.handleFinishOnboarding();
    });

    expect(companyService.createCompany).toHaveBeenCalledWith(
      expect.objectContaining({
        firstName: 'Junior',
        specialization: 'Barbeiro(a)',
        companyName: 'Vikings barbudos',
      })
    );

    expect(result.current.progressPercentage).toBe('100%');
    expect(useOnboardingStore.getState().isOnboardingCompleted).toBe(true);
    expect(router.replace).toHaveBeenCalledWith('/(private)/(tabs)/home');
  });

  describe('foto e endereço na conclusão', () => {
    const create = companyService.createCompany as jest.Mock;
    const upload = companyService.uploadProfilePhoto as jest.Mock;

    const finish = async () => {
      const { result } = await renderHook(() => useOnboardingViewModel());
      await act(async () => {
        result.current.setFirstName('Ana');
        result.current.setAvatar('file:///foto.jpg', 'Zm90bw==');
      });
      await act(async () => {
        result.current.handleStep1Next();
      });
      await act(async () => {
        await result.current.handleFinishOnboarding();
      });
      return result;
    };

    beforeEach(() => create.mockResolvedValue({ id: 'company-1' }));

    it('[TDD-09] envia a foto e guarda a URL pública, nunca o caminho do aparelho', async () => {
      upload.mockResolvedValue('https://cdn/foto.jpg');
      await finish();
      expect(JSON.stringify(create.mock.calls)).not.toContain('file://');
      expect(upload).toHaveBeenCalledWith({ companyId: 'company-1', base64: 'Zm90bw==' });
      expect(useOnboardingStore.getState().avatarUrl).toBe('https://cdn/foto.jpg');
    });

    it('[TDD-10] conclui a conta e avisa quando só a foto falha', async () => {
      upload.mockRejectedValue(new Error('sem rede'));
      await finish();
      expect(router.replace).toHaveBeenCalledWith('/(private)/(tabs)/home');
      expect(useOnboardingStore.getState()).toMatchObject({ isOnboardingCompleted: true, avatarUrl: '' });
      expect(useToastStore.getState().description).toBe('Sua conta foi criada, mas a foto não foi enviada.');
    });

    it('[TDD-24] não conclui nada se a conta mudar durante o envio da foto', async () => {
      upload.mockImplementation(async () => {
        bumpAccountVersion();
        throw new Error('A conta mudou durante a operação');
      });
      await finish();
      expect(router.replace).not.toHaveBeenCalled();
      expect(useOnboardingStore.getState().isOnboardingCompleted).toBe(false);
    });

    it('[TDD-12] pede outro nome quando não há endereço livre', async () => {
      create.mockRejectedValue(new SlugUnavailableError());
      await finish();
      expect(router.replace).not.toHaveBeenCalled();
      expect(Alert.alert).toHaveBeenCalledWith('Nome já usado', expect.stringContaining('nome do espaço'));
    });
  });

  // [TDD-06]
  it('deve abrir o TimePickerModal, atualizar o horário selecionado e copiar para todos os dias', async () => {
    const { result } = await renderHook(() => useOnboardingViewModel());

    // Abre modal para editar horário inicial da segunda-feira
    await act(async () => {
      result.current.openTimePicker('segunda', 'start');
    });

    expect(result.current.isTimePickerVisible).toBe(true);
    expect(result.current.timePickerTarget).toEqual({ dayKey: 'segunda', type: 'start' });

    // Atualiza para 08:30
    await act(async () => {
      result.current.updateSelectedTime({ hours: 8, minutes: 30 });
    });

    expect(result.current.operatingHours.segunda.startHours).toBe(8);
    expect(result.current.operatingHours.segunda.startMinutes).toBe(30);

    // Fecha o modal
    await act(async () => {
      result.current.closeTimePicker();
    });

    expect(result.current.isTimePickerVisible).toBe(false);

    // Copiar para os outros dias
    await act(async () => {
      result.current.copyTimesToAllDays();
    });

    expect(result.current.operatingHours.terca.startHours).toBe(8);
    expect(result.current.operatingHours.terca.startMinutes).toBe(30);
  });

  describe('horários inválidos', () => {
    const invertMonday = async (closed = false) => {
      (companyService.createCompany as jest.Mock).mockResolvedValue({ id: 'company-1' });
      const { result } = await renderHook(() => useOnboardingViewModel());
      await act(async () => result.current.openTimePicker('segunda', 'start'));
      await act(async () => result.current.updateSelectedTime({ hours: 18, minutes: 0 }));
      await act(async () => result.current.openTimePicker('segunda', 'end'));
      await act(async () => result.current.updateSelectedTime({ hours: 9, minutes: 0 }));
      if (closed) await act(async () => result.current.toggleDay('segunda'));
      await act(async () => result.current.handleFinishOnboarding());
      return result;
    };

    it('[TDD-32] mostra o erro no dia e não cria a empresa', async () => {
      const result = await invertMonday();
      expect(result.current.hoursErrors).toEqual({ segunda: 'O início precisa ser antes do fim' });
      expect(companyService.createCompany).not.toHaveBeenCalled();
      expect(router.replace).not.toHaveBeenCalled();
    });

    it('[TDD-33] conclui quando o dia com horas invertidas está fechado', async () => {
      await invertMonday(true);
      expect(companyService.createCompany).toHaveBeenCalledTimes(1);
    });
  });

  it('[TDD-05] com a empresa já pronta em outro aparelho, abre a Home sem gravar nada', async () => {
    jest.mocked(companyService.getCompanyByOwner).mockResolvedValueOnce({
      id: 'company-1',
      company_name: 'Studio Ana',
      onboarding_completed: true,
    } as Awaited<ReturnType<typeof companyService.getCompanyByOwner>>);
    const { result } = await renderHook(() => useOnboardingViewModel());
    await act(async () => result.current.setAvatar('file:///nova.jpg', 'YWJj'));
    await act(async () => result.current.handleFinishOnboarding());
    expect(companyService.createCompany).not.toHaveBeenCalled();
    expect(companyService.uploadProfilePhoto).not.toHaveBeenCalled();
    expect(useOnboardingStore.getState().workplaceName).toBe('Studio Ana');
    expect(jest.mocked(router.replace).mock.calls).toEqual([['/(private)/(tabs)/home']]);
  });

  it('[TDD-05] sem conseguir conferir a empresa, não grava', async () => {
    jest.mocked(companyService.getCompanyByOwner).mockRejectedValueOnce(new Error('sem rede'));
    const { result } = await renderHook(() => useOnboardingViewModel());
    await act(async () => result.current.handleFinishOnboarding());
    expect(companyService.createCompany).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
    expect(Alert.alert).toHaveBeenCalledWith('Erro na Conexão', expect.any(String));
  });

  it.each([
    ['sem foto, envia só a foto', null, 1],
    ['com foto, não envia nada', 'https://cdn/outra.jpg', 0],
  ])('[TDD-05] repetir depois de uma falha com a empresa já pronta e %s', async (_case, avatar_url, photos) => {
    // Mesmos nomes de propósito: pode ser o primeiro envio daqui ou outro aparelho do mesmo dono
    const company = { id: 'company-1', first_name: 'Ana', company_name: 'Studio Ana', avatar_url, onboarding_completed: true } as Awaited<
      ReturnType<typeof companyService.createCompany>
    >;
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const create = jest.mocked(companyService.createCompany);
    create.mockReset().mockRejectedValueOnce(new Error('sem rede')).mockResolvedValue(company);
    jest.mocked(companyService.uploadProfilePhoto).mockReset().mockResolvedValue('https://cdn/ana.jpg');
    const { result } = await renderHook(() => useOnboardingViewModel());
    await act(async () => {
      result.current.setFirstName('Ana');
      result.current.setWorkplaceName('Studio Ana');
      result.current.setAvatar('file:///nova.jpg', 'YWJj');
    });
    await act(async () => result.current.handleFinishOnboarding());
    await act(async () => result.current.setAddress('Rua Nova, 10'));
    jest.mocked(companyService.getCompanyByOwner).mockResolvedValueOnce(company);
    await act(async () => result.current.handleFinishOnboarding());
    expect(create).toHaveBeenCalledTimes(1);
    expect(companyService.uploadProfilePhoto).toHaveBeenCalledTimes(photos);
    expect(alert).toHaveBeenLastCalledWith('Conta já concluída', expect.stringContaining('Mais'));
    expect(router.replace).toHaveBeenCalledWith('/(private)/(tabs)/home');
    alert.mockRestore();
  });
});
