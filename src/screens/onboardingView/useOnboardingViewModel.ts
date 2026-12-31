import { useState, useCallback, useMemo, useRef } from 'react';
import { Alert } from 'react-native';
import { router } from 'expo-router';
import type { WeekHours } from '~/models/company.model';
import { useOnboardingStore } from '~/store/useOnboardingStore';
import { companyService, SlugUnavailableError } from '~/services/companyService';
import { checkAccount, openAccount } from '~/store/accountEntry';
import { getAccountVersion } from '~/store/accountVersion';
import { useAuthStore } from '~/store/useAuthStore';
import { useCompanyStore } from '~/store/useCompanyStore';
import { toast } from '~/store/useToastStore';
import { askChoice } from '~/utils/confirm';
import { copyToOtherDays, setTime, validateWeek } from '~/utils/workingHours';

export const PRESET_SPECIALIZATIONS = [
  'Cabeleireiro(a)',
  'Manicure',
  'Cosmetologista',
  'Técnico(a) de depilação',
  'Maquiador(a)',
  'Designer de sobrancelha',
  'Extensionista',
  'Barbeiro(a)',
  'Esteticista',
  'Massoterapeuta',
];

export function useOnboardingViewModel() {
  const store = useOnboardingStore();
  const [isLoading, setIsLoading] = useState(false);
  /** Houve um envio sem resposta: se a empresa aparecer pronta, ainda pode faltar a foto. */
  const wasSent = useRef(false);
  const [isFetchingCep, setIsFetchingCep] = useState(false);
  const [isFinishedSuccess, setIsFinishedSuccess] = useState(false);

  // Estados dos 4 passos
  const [firstName, setFirstName] = useState(store.firstName);
  const [lastName, setLastName] = useState(store.lastName);
  const [avatarUrl, setAvatarUrl] = useState(store.avatarUrl);
  const [avatarBase64, setAvatarBase64] = useState('');
  const [specialization, setSpecialization] = useState(store.specialization);
  const [customSpecialization, setCustomSpecialization] = useState('');
  const [workplaceName, setWorkplaceName] = useState(store.workplaceName);
  const [zipCode, setZipCode] = useState(store.zipCode);
  const [city, setCity] = useState(store.city);
  const [state, setState] = useState(store.state);
  const [address, setAddress] = useState(store.address);
  const [operatingHours, setOperatingHours] = useState<WeekHours>(store.operatingHours);

  // Estados para TimePickerModal
  const [isTimePickerVisible, setIsTimePickerVisible] = useState(false);
  const [timePickerTarget, setTimePickerTarget] = useState<{ dayKey: string; type: 'start' | 'end' } | null>(null);
  const [lastFocusedDayKey, setLastFocusedDayKey] = useState<string>('segunda');

  const openTimePicker = useCallback((dayKey: string, type: 'start' | 'end') => {
    setLastFocusedDayKey(dayKey);
    setTimePickerTarget({ dayKey, type });
    setIsTimePickerVisible(true);
  }, []);

  const closeTimePicker = useCallback(() => {
    setIsTimePickerVisible(false);
    setTimePickerTarget(null);
  }, []);

  const updateSelectedTime = useCallback(
    ({ hours, minutes }: { hours: number; minutes: number }) => {
      if (!timePickerTarget) return;
      const { dayKey, type } = timePickerTarget;

      setOperatingHours((prev) => ({ ...prev, [dayKey]: setTime(prev[dayKey], type, { hours, minutes }) }));
    },
    [timePickerTarget]
  );

  const copyTimesToAllDays = useCallback(() => {
    setOperatingHours((prev) => copyToOtherDays(prev, lastFocusedDayKey));
    Alert.alert('Sucesso', 'Horários copiados para todos os dias!');
  }, [lastFocusedDayKey]);

  // Cálculo da Barra de Progresso
  let progressPercentage = '25%';
  if (isFinishedSuccess) {
    progressPercentage = '100%';
  } else if (store.currentStep === 1) {
    progressPercentage = '25%';
  } else if (store.currentStep === 2) {
    progressPercentage = '50%';
  } else if (store.currentStep === 3) {
    progressPercentage = '75%';
  } else if (store.currentStep === 4) {
    progressPercentage = '90%';
  }

  // Busca o endereço na API do ViaCEP
  const handleCepSearch = useCallback(async (cep: string) => {
    const cleanCep = cep.replace(/\D/g, '');
    setZipCode(cleanCep);

    if (cleanCep.length === 8) {
      setIsFetchingCep(true);
      try {
        const response = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`);
        const data = await response.json();

        if (!data?.erro) {
          if (data?.logradouro) setAddress(data.logradouro);
          if (data?.localidade) setCity(data.localidade);
          if (data?.uf) setState(data.uf);
        }
      } catch (error) {
        console.log('Erro ao buscar CEP:', error);
      } finally {
        setIsFetchingCep(false);
      }
    }
  }, []);

  // Handlers dos Passos
  const handleStep1Next = useCallback(() => {
    if (!firstName?.trim() || firstName.trim().length < 2) {
      Alert.alert('Atenção', 'Informe seu nome com pelo menos 2 caracteres.');
      return false;
    }
    // A foto só vai para o store depois de enviada: o caminho do aparelho não serve em outro lugar
    store.setStep1Data({ firstName, lastName });
    store.setCurrentStep(2);
    return true;
  }, [firstName, lastName, store]);

  const handleStep2Next = useCallback(() => {
    const selectedSpec = customSpecialization?.trim() || specialization;
    if (!selectedSpec) {
      Alert.alert('Atenção', 'Selecione ou digite sua especialização.');
      return false;
    }
    store.setStep2Data({ specialization: selectedSpec });
    store.setCurrentStep(3);
    return true;
  }, [specialization, customSpecialization, store]);

  const handleStep3Next = useCallback(() => {
    store.setStep3Data({ workplaceName, zipCode, city, state, address });
    store.setCurrentStep(4);
    return true;
  }, [workplaceName, zipCode, city, state, address, store]);

  const handlePrevStep = useCallback(() => {
    if (store.currentStep > 1) {
      store.setCurrentStep(store.currentStep - 1);
    }
  }, [store]);

  const setAvatar = useCallback((uri: string, base64?: string) => {
    setAvatarUrl(uri);
    setAvatarBase64(base64 ?? '');
  }, []);

  const toggleDay = useCallback((dayKey: string) => {
    setOperatingHours((prev) => ({
      ...prev,
      [dayKey]: {
        ...prev[dayKey],
        active: !prev[dayKey].active,
      },
    }));
  }, []);

  const hoursErrors = useMemo(() => validateWeek(operatingHours), [operatingHours]);

  const handleFinishOnboarding = useCallback(async () => {
    if (Object.keys(hoursErrors).length > 0) {
      toast.error('Corrija os dias com erro para concluir.');
      return;
    }
    setIsLoading(true);
    const account = getAccountVersion();

    const activeSpecialization = customSpecialization?.trim() || store.specialization || specialization;
    const companyName = workplaceName?.trim() || [firstName, lastName].filter(Boolean).join(' ') || 'Minha Empresa';

    const payload = {
      firstName: store.firstName || firstName,
      lastName: store.lastName || lastName,
      specialization: activeSpecialization,
      companyName,
      zipCode,
      city,
      state,
      address,
      operatingHours,
    };

    try {
      // Outro aparelho pode ter concluído: gravar de novo desfaria o que já foi configurado
      const status = await checkAccount();
      if (!status) return;
      const isReady = status.destination === 'home';
      if (status.destination === 'deletion' || (isReady && !wasSent.current)) {
        openAccount(status);
        return;
      }

      wasSent.current = true;
      // Empresa pronta nunca é regravada, nem quando a repetição é deste aparelho
      const company = isReady ? status.company : await companyService.createCompany(payload);
      useCompanyStore.getState().setCompany(company);

      if (avatarBase64 && !(isReady && company.avatar_url)) {
        try {
          const url = await companyService.uploadProfilePhoto({ companyId: company.id, base64: avatarBase64 });
          useCompanyStore.getState().setCompany({ ...company, avatar_url: url });
          store.setStep1Data({ firstName: payload.firstName, lastName: payload.lastName, avatarUrl: url });
        } catch {
          if (account !== getAccountVersion()) return;
          toast.error('Sua conta foi criada, mas a foto não foi enviada.');
        }
      }

      store.setStep4Data({ operatingHours });
      store.setOnboardingCompleted(true);

      // Atualiza o progresso para 100% apenas após o sucesso!
      setIsFinishedSuccess(true);

      if (isReady) Alert.alert('Conta já concluída', 'Vale o que já estava salvo. Confira nome, endereço e horários em "Mais".');
      else Alert.alert('Sucesso!', 'Seu perfil e horário de atendimento foram salvos!');
      router.replace('/(private)/(tabs)/home');
    } catch (error) {
      if (account !== getAccountVersion()) return;
      store.setStep4Data({ operatingHours });
      if (error instanceof SlugUnavailableError) {
        wasSent.current = false;
        Alert.alert('Nome já usado', 'Volte e mude o nome do espaço: já existem outros com esse nome.');
        return;
      }
      Alert.alert(
        'Erro na Conexão',
        'Não foi possível salvar online no momento. Seus dados foram mantidos no celular. Tente novamente.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [
    firstName,
    lastName,
    avatarBase64,
    specialization,
    customSpecialization,
    workplaceName,
    zipCode,
    city,
    state,
    address,
    operatingHours,
    hoursErrors,
    store,
  ]);

  const handleLeave = useCallback(async () => {
    const choice = await askChoice({
      title: 'Sair da configuração?',
      message: 'Você pode entrar de novo e terminar depois.',
      options: [
        { value: 'leave', label: 'Sair' },
        { value: 'delete', label: 'Excluir minha conta', isDestructive: true },
      ],
    });
    // Sem sessão, a entrada leva ao login
    if (choice === 'leave') useAuthStore.getState().logout();
    if (choice === 'delete') router.push('/delete-account');
  }, []);

  return {
    currentStep: store.currentStep,
    progressPercentage,
    firstName,
    lastName,
    avatarUrl,
    specialization,
    customSpecialization,
    workplaceName,
    zipCode,
    city,
    state,
    address,
    operatingHours,
    hoursErrors,
    isLoading,
    isFetchingCep,
    isTimePickerVisible,
    timePickerTarget,
    openTimePicker,
    closeTimePicker,
    updateSelectedTime,
    copyTimesToAllDays,

    setFirstName,
    setLastName,
    setAvatar,
    setSpecialization,
    setCustomSpecialization,
    setWorkplaceName,
    setZipCode: handleCepSearch,
    setCity,
    setState,
    setAddress,
    toggleDay,

    handleStep1Next,
    handleStep2Next,
    handleStep3Next,
    handlePrevStep,
    handleFinishOnboarding,
    handleLeave,
  };
}
