import React from 'react';

import { ScrollView, Text, TouchableOpacity, View } from 'react-native';

import { Controller, FormProvider } from 'react-hook-form';
import { SafeAreaView } from 'react-native-safe-area-context';

import ArrowLeft from '~/assets/svg/ArrowLeft.svg';
import CalendarIcon from '~/assets/svg/Calendar.svg';
import Close from '~/assets/svg/Close.svg';
import { Chip } from '~/components/chip/Chip.view';
import { CustomSelectDropdownComponent } from '~/components/inputs/selectInput/CustomSelectDropdown.view';
import { TextInputComponent } from '~/components/inputs/textInput/CustomTextInput.view';
import { RetryMessage } from '~/components/retryMessage/RetryMessage.view';
import { SaveButton } from '~/components/saveButton/SaveButton.view';
import { useActiveTheme } from '~/hooks/colorScheme';
import { formatMoney } from '~/utils/agenda';
import { cn } from '~/utils/cx';
import { toBrDate } from '~/utils/localDate';
import { REPEAT_LABELS, RepeatEvery } from '~/utils/repeat';

import { AppointmentFormOptions, useAppointmentViewModel } from './appointmentsViewModel';

const REPEATS = Object.keys(REPEAT_LABELS) as RepeatEvery[];

/** Ex.: "1 h 30 min" */
const describeMinutes = (total: number): string => {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return [hours > 0 && `${hours} h`, (minutes > 0 || hours === 0) && `${minutes} min`].filter(Boolean).join(' ');
};

export default function ApointmentScreen(props: AppointmentFormOptions) {
  const { colors, vars } = useActiveTheme();
  const vm = useAppointmentViewModel(props);
  const { control, formState } = vm.methods;
  const timeError = formState.errors.time?.message;

  return (
    <FormProvider {...vm.methods}>
      <View style={[vars]} className={`flex-1 bg-surface pl-4 pr-4`}>
        <SafeAreaView className={`flex-1`} edges={['top']}>
          <View className={`w-full flex-row items-center py-2`}>
            <View className={`w-16`}>
              {vm.isEditing && (
                <TouchableOpacity
                  onPress={vm.goBack}
                  accessibilityRole="button"
                  accessibilityLabel="Voltar"
                  hitSlop={12}
                >
                  <ArrowLeft width={24} height={24} color={colors.ink} />
                </TouchableOpacity>
              )}
            </View>
            <Text className={`flex-1 text-center text-lg font-semibold text-ink`}>
              {vm.isEditing ? 'Editar Agendamento' : 'Novo Agendamento'}
            </Text>
            <View className={`w-16 items-end`}>
              {vm.hasDraft && (
                <TouchableOpacity
                  onPress={() => {
                    vm.askToClear();
                  }}
                  disabled={vm.isSaving}
                  accessibilityRole="button"
                  hitSlop={12}
                >
                  <Text className={`text-action text-sm font-robotoBold`}>Limpar</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          <ScrollView
            className={`flex-1 mt-4`}
            contentContainerStyle={{ paddingBottom: 140 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets
          >
            <View pointerEvents={vm.isSaving ? 'none' : 'auto'}>
              {vm.hasLoadError && (
                <RetryMessage message="Não foi possível carregar a equipe e os horários." onRetry={vm.load} />
              )}

              <Controller
                control={control}
                name="client"
                render={({ field: { onChange, value }, fieldState: { error } }) => (
                  <CustomSelectDropdownComponent
                    label="Cliente"
                    placeholder="Selecione uma opção"
                    leftIcon="User"
                    rightActionIcon="Contact"
                    onRightActionPress={vm.handleNewClient}
                    options={vm.clientOptions}
                    onSelect={onChange}
                    selectedValue={value}
                    labelClass="text-left"
                    isRequire
                    error={error?.message}
                  />
                )}
              />

              <CustomSelectDropdownComponent
                label="Serviço"
                placeholder="Adicionar um Serviço"
                leftIcon="Services"
                cardIcon="Services"
                rightActionIcon="Services"
                onRightActionPress={vm.openNewService}
                options={vm.serviceOptions}
                onSelect={vm.onChangeServices}
                selectedValue={vm.services}
                labelClass="text-left"
                isRequire
                typeDropdown="checkBox"
                multiLabelSingular="serviço"
                multiLabelPlural="serviços"
                error={vm.methods.getFieldState('services', formState).error?.message}
              />

              {vm.services.length > 0 && (
                <View className={`bg-stone/10 p-3 rounded-2xl mb-4 border border-divider`}>
                  {vm.services.map((item) => (
                    <View
                      key={item.id}
                      className={`flex-row items-center bg-surface p-4 rounded-lg border border-divider mb-3 shadow-sm`}
                    >
                      <View className={`absolute -left-1 top-0 bottom-0 w-1.5 bg-accent rounded-l-xl`} />
                      <View className={`flex-1 mr-2`}>
                        <Text className={`text-ink text-base font-bold mb-1`}>{item.label}</Text>
                        <Text className={`text-ink text-sm`}>
                          {formatMoney(item.price ?? 0)} ·{' '}
                          {describeMinutes((item.duration?.hours ?? 0) * 60 + (item.duration?.minutes ?? 0))}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => vm.removeService(item.id)}
                        accessibilityRole="button"
                        accessibilityLabel={`Remover ${item.label}`}
                        hitSlop={12}
                        className={`p-1`}
                      >
                        <Close color={colors.danger} width={16} height={16} />
                      </TouchableOpacity>
                    </View>
                  ))}
                  <View className={`flex-row justify-between pt-2 border-t border-divider px-2`}>
                    <Text className={`text-ink text-sm font-bold`}>Tempo: {describeMinutes(vm.duration)}</Text>
                    <Text className={`text-ink text-sm font-bold`}>Soma: {formatMoney(vm.sum)}</Text>
                  </View>
                </View>
              )}

              {vm.hasNoEmployee ? (
                <Text className={`text-danger text-sm mb-4`}>
                  Nenhum profissional ativo faz todos os serviços escolhidos. Ajuste em &quot;Mais&quot; → Equipe ou
                  divida em dois agendamentos.
                </Text>
              ) : (
                <CustomSelectDropdownComponent
                  label="Profissional"
                  placeholder="Selecione o profissional"
                  leftIcon="User"
                  options={vm.employeeOptions}
                  onSelect={vm.onSelectEmployee}
                  selectedValue={vm.employee}
                  labelClass="text-left"
                  isRequire
                  error={vm.methods.getFieldState('employee', formState).error?.message}
                />
              )}

              <View className={`mb-4 w-full`}>
                <Text className={`text-sm font-normal text-ink mb-1`}>Data e Hora do Agendamento *</Text>
                <TouchableOpacity
                  onPress={vm.openDateTime}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel="Data e hora"
                  className={cn(
                    `h-12 flex-row w-full px-4 rounded-xl border bg-stone/20 items-center`,
                    timeError ? `border-danger` : `border-stone`
                  )}
                >
                  <View className={`mr-3`}>
                    <CalendarIcon color={colors.ink} width={20} height={20} />
                  </View>
                  <Text className={cn(`text-base`, vm.date && vm.time ? `text-ink font-semibold` : `text-muted`)}>
                    {vm.date
                      ? `${toBrDate(vm.date)}${vm.time ? ` às ${vm.time}` : ', escolha a hora'}`
                      : 'Selecionar data e hora'}
                  </Text>
                </TouchableOpacity>
                {timeError && <Text className={`text-xs text-danger mt-1`}>{timeError}</Text>}
              </View>

              {!vm.isEditing && (
                <View className={`mb-4`}>
                  <Text className={`text-sm font-normal text-ink mb-2`}>Repetir</Text>
                  <View className={`flex-row flex-wrap gap-2`}>
                    <Chip label="Não repetir" isSelected={!vm.repeat} onPress={() => vm.setRepeat(null)} />
                    {REPEATS.map((every) => (
                      <Chip
                        key={every}
                        label={REPEAT_LABELS[every]}
                        isSelected={vm.repeat === every}
                        onPress={() => vm.setRepeat(every)}
                      />
                    ))}
                  </View>
                  {vm.repeat && (
                    <View className={`mt-3`}>
                      <TextInputComponent
                        name="repeatUntil"
                        label="Repetir até"
                        accessibilityLabel="Repetir até"
                        placeholder="DD/MM/AAAA"
                        maskType="date"
                        keyboardType="numeric"
                        containerClass="mb-0"
                      />
                      {vm.repeatSummary && <Text className={`text-muted text-sm mt-1`}>{vm.repeatSummary}</Text>}
                    </View>
                  )}
                </View>
              )}

              {vm.services.length > 0 && (
                <View className={`mb-4`}>
                  <TextInputComponent
                    label="Valor total"
                    accessibilityLabel="Valor total"
                    maskType="currency"
                    value={vm.totalText}
                    onChangeText={vm.setTotal}
                    containerClass="mb-0"
                  />
                  {vm.isTotalAdjusted && (
                    <TouchableOpacity onPress={vm.useSum} accessibilityRole="button" className={`self-start py-2`}>
                      <Text className={`text-action text-sm font-robotoMedium`}>
                        Valor ajustado. Voltar para {formatMoney(vm.sum)}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}

              <TextInputComponent
                name="notes"
                label="Nota"
                placeholder="Digite aqui alguma observação"
                multiline
                maxLength={200}
              />

              <SaveButton
                label={vm.isEditing ? 'Salvar mudanças' : 'Salvar Agendamento'}
                onPress={vm.onSubmit}
                isSaving={vm.isSaving}
                disabled={!vm.canSave}
              />
            </View>
          </ScrollView>
        </SafeAreaView>
      </View>
    </FormProvider>
  );
}
