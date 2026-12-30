import React from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';

import { useActiveTheme } from '~/hooks/colorScheme';
import { Company } from '~/models/company.model';
import { cn } from '~/utils/cx';

import { useBookingPageViewModel } from './bookingPage.viewModel';

interface BookingPageProps {
  company: Company;
  hasUnsavedRules: boolean;
  /** Entre a situação e o link. */
  children: React.ReactNode;
}

interface ActionButtonProps {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  isPrimary?: boolean;
  isBusy?: boolean;
  disabled?: boolean;
  className?: string;
}

function ActionButton({ label, accessibilityLabel = label, onPress, isPrimary, isBusy, disabled = false, className }: ActionButtonProps) {
  const { colors } = useActiveTheme();
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, busy: isBusy }}
      className={cn(
        `py-3 px-3 rounded-lg items-center border`,
        isPrimary ? `bg-action border-action` : `border-stone`,
        disabled && `opacity-50`,
        className
      )}
    >
      {isBusy ? (
        <ActivityIndicator color={isPrimary ? colors.onAction : colors.ink} />
      ) : (
        <Text className={cn(`text-sm font-robotoMedium`, isPrimary ? `text-onAction` : `text-ink`)}>{label}</Text>
      )}
    </TouchableOpacity>
  );
}

export function BookingPage({ company, hasUnsavedRules, children }: BookingPageProps) {
  const vm = useBookingPageViewModel(company, hasUnsavedRules);

  return (
    <View className={`gap-y-3 p-3 rounded-xl border border-stone`}>
      <View>
        <View className={`flex-row items-center`}>
          <View className={cn(`w-2.5 h-2.5 rounded-full mr-2`, vm.isOnline ? `bg-success` : `bg-muted`)} />
          <Text className={`text-ink text-base font-robotoBold`}>{vm.isOnline ? 'Página no ar' : 'Página desligada'}</Text>
        </View>
        <Text className={`text-muted text-sm font-robotoRegular mt-1`}>
          {vm.isOnline
            ? 'Seus clientes já podem marcar pelo link.'
            : 'Ninguém encontra a página. Ligue quando estiver tudo certo.'}
        </Text>
      </View>
      <ActionButton
        label={vm.isOnline ? 'Desligar a página' : 'Ligar a página'}
        onPress={vm.toggle}
        isPrimary={!vm.isOnline}
        isBusy={vm.isSaving}
        disabled={!vm.canToggle || vm.isSaving}
      />
      <Text className={cn(`text-xs font-robotoRegular`, vm.isWaitingSave ? `text-ink` : `text-muted`)}>
        {vm.isWaitingSave ? 'Salve ou desfaça as mudanças abaixo antes de ligar.' : 'Este botão vale na hora, sem precisar salvar.'}
      </Text>
      {children}
      {vm.linkProblem ? (
        <Text className={`text-muted text-sm font-robotoRegular`}>{vm.linkProblem}</Text>
      ) : (
        <View className={`gap-y-2`}>
          <Text selectable className={`text-ink text-sm font-robotoMedium p-3 rounded-lg border border-divider`}>
            {vm.url}
          </Text>
          <ActionButton label="Compartilhar" accessibilityLabel="Compartilhar o link" onPress={vm.share} isPrimary />
          <View className={`flex-row gap-x-2`}>
            <ActionButton label="Copiar" accessibilityLabel="Copiar o link" onPress={vm.copy} className={`flex-1`} />
            <ActionButton label="Abrir" accessibilityLabel="Abrir a página" onPress={vm.open} className={`flex-1`} />
          </View>
        </View>
      )}
    </View>
  );
}
