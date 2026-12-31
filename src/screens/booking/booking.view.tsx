import React from 'react';

import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';

import ArrowLeft from '~/assets/svg/ArrowLeft.svg';
import { FormScrollContainer } from '~/components/formScroll/FormScrollContainer';
import { TextInputComponent } from '~/components/inputs/textInput/CustomTextInput.view';
import { RetryMessage } from '~/components/retryMessage/RetryMessage.view';
import { SaveButton } from '~/components/saveButton/SaveButton.view';
import { useActiveTheme } from '~/hooks/colorScheme';
import { PaymentMethod } from '~/models/appointment.model';
import { describeDate, formatMoney, PAYMENT_LABELS, STATUS_LABELS } from '~/utils/agenda';
import { cn } from '~/utils/cx';

import { useBookingViewModel } from './booking.viewModel';

const PAYMENTS = Object.keys(PAYMENT_LABELS) as PaymentMethod[];

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View className={`py-2 border-b border-divider`}>
      <Text className={`text-muted text-sm font-robotoRegular`}>{label}</Text>
      <Text className={`text-ink text-base font-robotoMedium`}>{value}</Text>
    </View>
  );
}

export function BookingScreen({ appointmentId }: { appointmentId: string }) {
  const { colors, vars } = useActiveTheme();
  const vm = useBookingViewModel(appointmentId);
  const { appointment } = vm;

  const renderAction = (label: string, onPress: () => void, isDanger = false) => (
    <TouchableOpacity
      onPress={() => {
        onPress();
      }}
      disabled={!vm.canChange}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !vm.canChange }}
      className={cn(
        `py-3 mt-3 rounded-lg items-center border`,
        isDanger ? `border-danger` : `border-stone`,
        !vm.canChange && `opacity-50`
      )}
    >
      <Text className={cn(`text-sm font-robotoMedium`, isDanger ? `text-danger` : `text-ink`)}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={[vars]} className={`flex-1 bg-surface px-4`}>
      <SafeAreaView className={`flex-1`} edges={['top']}>
        <View className={`w-full flex-row items-center py-4`}>
          <TouchableOpacity
            onPress={vm.goBack}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Voltar"
            hitSlop={12}
            className={`w-8`}
          >
            <ArrowLeft width={24} height={24} color={colors.ink} />
          </TouchableOpacity>
          <Text className={`flex-1 text-xl text-center text-ink font-robotoBold`}>Agendamento</Text>
          <View className={`w-8`} />
        </View>

        <FormScrollContainer className={`flex-1`}>
          {vm.status === 'error' && (
            <RetryMessage
              message={
                appointment
                  ? 'Não foi possível atualizar. Estes são os últimos dados salvos, e não dá para alterar agora.'
                  : 'Não foi possível carregar o agendamento.'
              }
              onRetry={vm.load}
            />
          )}
          {vm.status === 'loading' && !appointment && (
            <ActivityIndicator accessibilityLabel="Carregando agendamento" color={colors.action} className={`py-8`} />
          )}
          {vm.status === 'ready' && !appointment && (
            <Text className={`text-muted text-sm text-center`}>Agendamento não encontrado</Text>
          )}

          {appointment && (
            <View pointerEvents={vm.isSaving ? 'none' : 'auto'}>
              <Text className={`text-ink text-2xl font-robotoBold`}>{appointment.client_name}</Text>
              <View className={`flex-row items-center gap-x-2 mb-2`}>
                <Text className={`text-muted text-sm font-robotoMedium`}>{STATUS_LABELS[appointment.status]}</Text>
                {vm.isFromLink && (
                  <View className={`px-2 py-0.5 rounded-full border border-stone`}>
                    <Text className={`text-ink text-xs font-robotoMedium`}>Pelo link</Text>
                  </View>
                )}
              </View>
              {vm.clientCanceledAt && <Field label="Cancelado pelo cliente em" value={vm.clientCanceledAt} />}
              {appointment.client_name_given && <Field label="Nome informado" value={appointment.client_name_given} />}
              <Field
                label="Quando"
                value={`${describeDate(appointment.appointment_date)}, ${appointment.start_time} às ${appointment.end_time}`}
              />
              {appointment.series_id && <Field label="Repetição" value="Faz parte de uma repetição" />}
              <Field label="Profissional" value={appointment.employee_name} />
              <Field
                label="Serviços"
                value={appointment.services.map(({ name, price }) => `${name} (${formatMoney(price)})`).join('\n')}
              />
              <Field
                label="Valor"
                value={
                  appointment.total_price === appointment.original_price
                    ? formatMoney(appointment.total_price)
                    : `${formatMoney(appointment.total_price)} (original ${formatMoney(appointment.original_price)})`
                }
              />
              {appointment.payment_method && (
                <Field label="Pagamento" value={PAYMENT_LABELS[appointment.payment_method]} />
              )}
              {vm.expectedPayment && <Field label="Pagamento previsto" value={PAYMENT_LABELS[vm.expectedPayment]} />}
              {appointment.client_notes && <Field label="Observação do cliente" value={appointment.client_notes} />}
              {appointment.client_question && appointment.client_answer && (
                <Field label={appointment.client_question} value={appointment.client_answer} />
              )}
              {appointment.notes && <Field label="Nota" value={appointment.notes} />}

              {vm.isOpen ? (
                <View className={`mt-4`}>
                  <View className={`p-3 rounded-xl border border-divider`}>
                    <Text className={`text-ink text-base font-robotoBold mb-2`}>Concluir atendimento</Text>
                    <TextInputComponent
                      label="Valor cobrado"
                      accessibilityLabel="Valor cobrado"
                      maskType="currency"
                      value={vm.totalText}
                      onChangeText={vm.setTotal}
                    />
                    <Text className={`text-ink text-sm mb-2`}>Forma de pagamento (opcional)</Text>
                    <View className={`flex-row flex-wrap gap-2`}>
                      {PAYMENTS.map((method) => {
                        const isSelected = vm.paymentMethod === method;
                        return (
                          <TouchableOpacity
                            key={method}
                            onPress={() => vm.togglePayment(method)}
                            accessibilityRole="button"
                            accessibilityLabel={PAYMENT_LABELS[method]}
                            accessibilityState={{ selected: isSelected }}
                            className={cn(
                              `px-3 py-2 rounded-full border`,
                              isSelected ? `bg-accent border-accent` : `border-stone`
                            )}
                          >
                            <Text className={cn(`text-sm`, isSelected ? `text-onAccent` : `text-ink`)}>
                              {PAYMENT_LABELS[method]}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                    <SaveButton label="Concluir" onPress={vm.complete} isSaving={vm.isSaving} disabled={!vm.canChange} />
                  </View>
                  {renderAction('Editar ou remarcar', vm.edit)}
                  {renderAction('Não compareceu', vm.markNoShow)}
                  {renderAction('Cancelar agendamento', vm.cancel, true)}
                </View>
              ) : (
                renderAction('Desfazer e voltar para confirmado', vm.undo)
              )}
            </View>
          )}
          <View className={`h-12`} />
        </FormScrollContainer>
      </SafeAreaView>
    </View>
  );
}
