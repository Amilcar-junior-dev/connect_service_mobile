import { useState } from 'react';
import { Alert } from 'react-native';
import { router } from 'expo-router';
import { useAppForm } from '~/hooks/useAppForm';
import { loginScheme } from './login.scheme';
import { useModalStore } from '~/store/useModalStore';
import { supabase } from '~/lib/supabase';
import { companyService } from '~/services/companyService';
import { useAuthStore } from '~/store/useAuthStore';
import { useCompanyStore } from '~/store/useCompanyStore';
import { useOnboardingStore } from '~/store/useOnboardingStore';
import { toast } from '~/store/useToastStore';
import { mapSupabaseAuthError } from '~/utils/errorMapper';

export default function useLoginViewModel() {
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const isSigningOut = useAuthStore((state) => state.isSigningOut);

  const methods = useAppForm({
    schema: loginScheme,
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const togglePasswordVisibility = () => {
    setIsPasswordVisible((prev) => !prev);
  };

  const onSubmit = methods.handleSubmit(async (loginData) => {
    if (useAuthStore.getState().isSigningOut) return;
    setIsLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: loginData.email,
        password: loginData.password,
      });

      if (error) {
        const mapped = mapSupabaseAuthError(error);
        toast.error(mapped.description, { title: mapped.title });
        return;
      }

      let company;
      try {
        company = await companyService.getCompanyByOwner();
      } catch {
        // Sem essa resposta, abrir a configuração inicial poderia regravar uma empresa já pronta.
        // A saída evita que o app reabra direto na Home, sem os dados da empresa.
        await useAuthStore.getState().logout();
        toast.error('Não foi possível carregar sua empresa. Tente entrar novamente.');
        return;
      }

      if (!company?.onboarding_completed) {
        router.push('/onboarding');
        return;
      }

      useCompanyStore.getState().setCompany(company);
      useOnboardingStore.getState().setCompanyProfile({
        firstName: company.first_name,
        lastName: company.last_name,
        workplaceName: company.company_name,
        avatarUrl: company.avatar_url,
      });
      router.push('/(private)/(tabs)/home');
    } catch (error) {
      console.error('Error logging in:', error);
      const mapped = mapSupabaseAuthError(error);
      toast.error(mapped.description, { title: mapped.title });
    } finally {
      setIsLoading(false);
    }
  });

  const handleForgotPassword = () => {
    useModalStore.getState().openModal('RECOVER_PASSWORD');
  };

  return {
    methods,
    isPasswordVisible,
    togglePasswordVisibility,
    isLoading: isLoading || isSigningOut,
    onSubmit,
    handleForgotPassword,
  };
}
