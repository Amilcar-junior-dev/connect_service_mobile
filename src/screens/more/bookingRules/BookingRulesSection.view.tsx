import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';

import PageAgendLink from '~/assets/svg/PageAgendLink.svg';
import { TextInputComponent } from '~/components/inputs/textInput/CustomTextInput.view';
import { MoreDropdown } from '~/components/moreDropdown/MoreDropdown.view';
import { SaveButton } from '~/components/saveButton/SaveButton.view';
import { useActiveTheme } from '~/hooks/colorScheme';

import { SectionKey } from '../moreScreen.viewModel';
import { SectionProps } from '../section.types';
import { BookingPage } from './BookingPage.view';
import { CLIENT_FIELDS, FIELD_MODES, PAYMENT_OPTIONS, QUESTION_MAX_LENGTH, RULE_FIELDS, YES_NO } from './bookingRules.fields';
import { useBookingRulesSectionViewModel } from './bookingRulesSection.viewModel';
import { Checklist } from './Checklist.view';
import { OptionGroup } from './OptionGroup.view';

interface BookingRulesSectionProps extends SectionProps {
  onOpenSection: (section: SectionKey) => void;
}

export function BookingRulesSection({ company, isOpen, onToggle, onOpenSection }: BookingRulesSectionProps) {
  const { colors } = useActiveTheme();
  const vm = useBookingRulesSectionViewModel(company, isOpen);
  const { settings } = vm;

  return (
    <MoreDropdown
      title="Agendamento pelo link"
      icon={<PageAgendLink color={colors.ink} width={22} height={22} />}
      isOpen={isOpen}
      onPress={onToggle}
      badge={vm.isDirty ? 'Não salvo' : undefined}
    >
      <BookingPage company={company} hasUnsavedRules={vm.isDirty}>
        <Checklist company={company} isOpen={isOpen} onOpenSection={onOpenSection} />
      </BookingPage>

      <View
        className={`gap-y-4 mt-4 p-3 rounded-xl border border-stone`}
        pointerEvents={vm.isSaving ? 'none' : 'auto'}
      >
        <View>
          <Text className={`text-ink text-base font-robotoBold`}>Regras da página</Text>
          <Text className={`text-muted text-sm font-robotoRegular mt-1`}>
            As mudanças daqui só valem depois de tocar em Salvar regras.
          </Text>
        </View>
        {RULE_FIELDS.map(({ field, label, help, options }) => (
          <OptionGroup
            key={field}
            label={label}
            help={help}
            options={options}
            selected={[settings[field]]}
            onPress={(value) => vm.select(field, value)}
          />
        ))}
        <OptionGroup
          label="Mostrar preços"
          options={YES_NO}
          selected={[settings.booking_show_prices]}
          onPress={(value) => vm.select('booking_show_prices', value)}
        />
        {vm.showsEmployeeChoice && (
          <OptionGroup
            label="Cliente escolhe o profissional"
            help="Se não, o app escolhe quem está livre"
            options={YES_NO}
            selected={[settings.booking_choose_employee]}
            onPress={(value) => vm.select('booking_choose_employee', value)}
          />
        )}
        <OptionGroup
          label="Formas de pagamento"
          help="O cliente escolhe uma e paga no dia"
          options={PAYMENT_OPTIONS}
          selected={settings.booking_payment_methods}
          onPress={vm.togglePayment}
        />
        {!vm.hasPayment && (
          <Text className={`text-ink text-xs font-robotoRegular`}>
            Sem nenhuma forma marcada, a página não pergunta como o cliente vai pagar.
          </Text>
        )}

        <View>
          <Text className={`text-ink text-base font-robotoBold`}>Dados pedidos ao cliente</Text>
          <Text className={`text-muted text-xs font-robotoRegular`}>Nome e celular são sempre obrigatórios</Text>
        </View>
        {CLIENT_FIELDS.map(({ field, label }) => (
          <OptionGroup
            key={field}
            label={label}
            options={FIELD_MODES}
            selected={[settings[field]]}
            onPress={(value) => vm.select(field, value)}
          />
        ))}
        {vm.showsQuestion && (
          <TextInputComponent
            label="Texto da pergunta"
            accessibilityLabel="Texto da pergunta"
            placeholder="Ex.: Prefere máquina ou tesoura?"
            value={settings.booking_question ?? ''}
            onChangeText={(text) => vm.select('booking_question', text)}
            maxLength={QUESTION_MAX_LENGTH}
            error={vm.questionError}
            // O campo já em foco ignora o bloqueio de toques
            editable={!vm.isSaving}
          />
        )}
        <SaveButton label="Salvar regras" onPress={vm.onSave} isSaving={vm.isSaving} disabled={!vm.canSave} />
        {vm.isDirty && !vm.isSaving && (
          <TouchableOpacity
            onPress={vm.onDiscard}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Desfazer mudanças"
            className={`self-center py-2 px-3`}
          >
            <Text className={`text-action text-sm font-robotoMedium`}>Desfazer mudanças</Text>
          </TouchableOpacity>
        )}
      </View>
    </MoreDropdown>
  );
}
