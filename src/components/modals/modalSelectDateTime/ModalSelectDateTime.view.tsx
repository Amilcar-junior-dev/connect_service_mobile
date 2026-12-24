import React from 'react';

import { ActivityIndicator, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';

import { Calendar, DateData } from 'react-native-calendars';
import { Modalize } from 'react-native-modalize';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Close from '~/assets/svg/Close.svg';
import { TimePickerModal } from '~/components/modals/timePicker/TimePickerModal.view';
import { RetryMessage } from '~/components/retryMessage/RetryMessage.view';
import { SaveButton } from '~/components/saveButton/SaveButton.view';
import { useActiveTheme } from '~/hooks/colorScheme';
import { describeDate } from '~/utils/agenda';
import { TimeSlot } from '~/utils/availability';
import { cn } from '~/utils/cx';

import { ModalSelectDateTimeData, useModalSelectDateTimeViewModel } from './modalSelectDateTime.viewModel';

export function ModalSelectDateTime({ data }: { data: ModalSelectDateTimeData }) {
  const { colors } = useActiveTheme();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const vm = useModalSelectDateTimeViewModel(data);

  const renderDay = ({ date }: { date?: DateData }) => {
    if (!date) return null;
    const isPast = date.dateString < vm.today;
    const isSelected = date.dateString === vm.selectedDate;
    return (
      <TouchableOpacity
        onPress={() => vm.handleDayPress(date.dateString)}
        activeOpacity={0.7}
        disabled={isPast}
        accessibilityRole="button"
        accessibilityLabel={describeDate(date.dateString)}
        accessibilityState={{ selected: isSelected, disabled: isPast }}
        className={cn(
          `w-9 h-9 items-center justify-center rounded-full`,
          isSelected ? `bg-accent` : date.dateString === vm.today && `bg-tintBlue`
        )}
      >
        <Text
          className={cn(
            `text-sm font-robotoMedium`,
            isSelected ? `text-onAccent font-bold` : isPast ? `text-muted opacity-60` : `text-ink`
          )}
        >
          {date.day}
        </Text>
      </TouchableOpacity>
    );
  };

  const renderSlot = ({ time, blocker, warnings }: TimeSlot) => {
    const isSelected = vm.selectedTime === time;
    const isMarked = warnings.length > 0 || blocker !== null;
    return (
      <TouchableOpacity
        key={time}
        onPress={() => {
          vm.pick(time);
        }}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={isMarked ? `${time}, indisponível` : time}
        accessibilityState={{ selected: isSelected }}
        className={cn(
          `w-[23%] h-10 items-center justify-center rounded-lg border`,
          isSelected ? `bg-accent border-accent` : isMarked ? `bg-divider border-stone border-dashed` : `border-stone`
        )}
      >
        <Text
          className={cn(
            `text-sm font-robotoMedium`,
            isSelected ? `text-onAccent` : isMarked ? `text-muted line-through` : `text-ink`
          )}
        >
          {time}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <Modalize
      ref={vm.modalRef}
      modalHeight={height * 0.92}
      handlePosition="inside"
      tapGestureEnabled={false}
      panGestureEnabled={false}
      closeOnOverlayTap={false}
      withHandle={false}
      modalStyle={{ borderTopLeftRadius: 25, borderTopRightRadius: 25, backgroundColor: colors.surface }}
      scrollViewProps={{ contentContainerStyle: { paddingBottom: 24 }, showsVerticalScrollIndicator: false }}
      HeaderComponent={
        <View className={`w-full px-5 pt-6 pb-2 flex-row items-center border-b border-divider`}>
          <Text className={`text-xl text-ink font-bold flex-1 text-center`}>Selecione data e hora</Text>
          <TouchableOpacity
            onPress={vm.handleClose}
            accessibilityRole="button"
            accessibilityLabel="Fechar"
            className={`absolute right-5 top-5 p-1`}
          >
            <Close color={colors.ink} height={24} width={24} />
          </TouchableOpacity>
        </View>
      }
      FooterComponent={
        <View className={`px-4 border-t border-divider`} style={{ paddingBottom: insets.bottom + 12 }}>
          <SaveButton
            label={vm.selectedTime ? `Confirmar ${vm.selectedTime}` : 'Escolha um horário'}
            onPress={vm.handleConfirm}
            isSaving={false}
            disabled={!vm.canConfirm}
          />
        </View>
      }
      onClosed={vm.closeModal}
    >
      <View className={`px-4 pt-4`}>
        <View className={`mb-4 rounded-2xl overflow-hidden border border-divider`}>
          <Calendar
            // O calendário guarda as cores da primeira vez: a chave o refaz quando o tema muda
            key={colors.surface}
            current={vm.selectedDate}
            minDate={vm.today}
            dayComponent={renderDay}
            markedDates={{ [vm.selectedDate]: { selected: true } }}
            firstDay={1}
            theme={{
              calendarBackground: colors.surface,
              textSectionTitleColor: colors.muted,
              monthTextColor: colors.ink,
              arrowColor: colors.ink,
              textMonthFontFamily: 'Roboto_700Bold',
              textDayHeaderFontFamily: 'Roboto_700Bold',
            }}
          />
        </View>

        <Text className={`text-base font-bold text-ink`}>{describeDate(vm.selectedDate)}</Text>
        <Text className={`text-sm text-muted mb-3`}>
          {data.employeeName} · {data.duration} min
        </Text>

        {vm.isLoading && <ActivityIndicator accessibilityLabel="Carregando horários" color={colors.action} />}
        {vm.hasLoadError && <RetryMessage message="Não foi possível carregar os horários." onRetry={vm.load} />}
        {vm.isClosedDay && <Text className={`text-ink text-sm mb-2`}>Não há atendimento neste dia.</Text>}

        <View className={`flex-row flex-wrap gap-2`}>{vm.slots.map(renderSlot)}</View>
        {vm.slots.some(({ warnings, blocker }) => warnings.length > 0 || blocker !== null) && (
          <Text className={`text-muted text-xs mt-3`}>Toque em um horário riscado para ver o motivo.</Text>
        )}
        {!vm.isLoading && !vm.hasLoadError && (
          <TouchableOpacity onPress={vm.openPicker} accessibilityRole="button" className={`self-start py-3`}>
            <Text className={`text-action text-sm font-robotoMedium`}>Escolher outro horário</Text>
          </TouchableOpacity>
        )}
      </View>
      <TimePickerModal
        visible={vm.isPickerOpen}
        onClose={vm.closePicker}
        hours={vm.pickerTime.hours}
        minutes={vm.pickerTime.minutes}
        onTimeChange={vm.pickOther}
        minuteInterval={5}
      />
    </Modalize>
  );
}
