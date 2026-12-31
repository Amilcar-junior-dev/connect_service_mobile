import React from 'react';
import { ActivityIndicator, RefreshControl, Text, TouchableOpacity, View } from 'react-native';

import { CalendarProvider } from 'react-native-calendars';
import { ScrollView } from 'react-native-gesture-handler';
import Animated, { 
  useAnimatedScrollHandler, 
  useSharedValue, 
  withTiming 
} from 'react-native-reanimated';

import Plus from '~/assets/svg/Plus.svg';
import { AppointmentCard } from '~/components/appointmentCard/Appointment.view';
import { RetryMessage } from '~/components/retryMessage/RetryMessage.view';
import { useTabBar } from '~/contexts/TabBarContext';
import { useActiveTheme } from '~/hooks/colorScheme';
import { cn } from '~/utils/cx';

import { AgendaCalendar } from './AgendaCalendar.view';
import { useCalendarViewModel } from './useCalendarViewModel';

// Fora do componente: criado dentro, a lista seria refeita a cada atualização
const AnimatedGHScrollView = Animated.createAnimatedComponent(ScrollView);

export function ExpandableCalendarScreen() {

  const { tabBarOffset } = useTabBar();
  const lastScrollY = useSharedValue(0);
  const { colors } = useActiveTheme();
  const vm = useCalendarViewModel();


  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      const currentY = event.contentOffset.y;

      const contentHeight = event.contentSize.height;
      const screenHeight = event.layoutMeasurement.height;

      if (contentHeight <= screenHeight) return;
      
      if (currentY < 0) return; 

      const scrollDifference = currentY - lastScrollY.value;

      if (scrollDifference > 15) {
        tabBarOffset.value = withTiming(150, { duration: 300 }); 
        lastScrollY.value = currentY;
      } 
      else if (scrollDifference < -15) {
        tabBarOffset.value = withTiming(0, { duration: 300 });
        lastScrollY.value = currentY;
      }
    },
  });
    
  


  return (
      <View className={`flex-1`}>
          <CalendarProvider 
            date={vm.selectedDate}
            onDateChanged={vm.handleDayPress}
            style={{borderRadius:12, paddingLeft: 0, paddingRight: 0}}
          >
          
              <View 
                className={`bg-transparent rounded-[20px]`}
                style={{
                  height:800
                }}
              > 
                <AgendaCalendar markedDates={vm.markedDates} />
                <AnimatedGHScrollView
                  className={`flex-1`} 
                  contentContainerStyle={{paddingBottom:200}} 
                  showsVerticalScrollIndicator={false}
                  refreshControl={<RefreshControl refreshing={vm.isRefreshing} onRefresh={vm.onRefresh} />}
                  onScroll={scrollHandler}
                  scrollEventThrottle={16}
                >
                  {vm.hasLoadError && (
                    <RetryMessage
                      message={
                        vm.hasData
                          ? 'Não foi possível atualizar. Esta é a última agenda salva neste aparelho.'
                          : 'Não foi possível carregar a agenda.'
                      }
                      onRetry={vm.load}
                    />
                  )}
                  {vm.employees.length > 0 && (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} className={`mt-3`}>
                      {[{ id: null, name: 'Todos' }, ...vm.employees].map(({ id, name }) => {
                        const isSelected = vm.employeeId === id;
                        return (
                          <TouchableOpacity
                            key={id ?? 'todos'}
                            onPress={() => vm.selectEmployee(id)}
                            accessibilityRole="button"
                            accessibilityLabel={`Filtrar: ${name}`}
                            accessibilityState={{ selected: isSelected }}
                            className={cn(
                              `px-3 py-2 mr-2 rounded-full border`,
                              isSelected ? `bg-action border-action` : `bg-surface border-stone`
                            )}
                          >
                            <Text className={cn(`text-sm font-robotoMedium`, isSelected ? `text-onAction` : `text-ink`)}>
                              {name}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  )}
                  {vm.overdue.length > 0 && (
                    <View className={`mt-3 p-3 rounded-xl border border-warning bg-surface`}>
                      <TouchableOpacity
                        onPress={vm.toggleOverdue}
                        accessibilityRole="button"
                        accessibilityState={{ expanded: vm.isOverdueOpen }}
                      >
                        <Text className={`text-ink text-sm font-robotoBold`}>Para concluir ({vm.overdueCount})</Text>
                        <Text className={`text-muted text-xs`}>
                          {vm.isOverdueOpen ? 'Toque para esconder' : 'Atendimentos que já terminaram. Toque para ver'}
                        </Text>
                      </TouchableOpacity>
                      {vm.isOverdueOpen &&
                        vm.overdue.map((item) => (
                          <AppointmentCard
                            key={item.id}
                            appointment={item}
                            showDate
                            showEmployee={vm.showEmployee}
                            isValueHidden={vm.isValueHidden}
                          />
                        ))}
                      {vm.isOverdueOpen && vm.overdueCount > vm.overdue.length && (
                        <Text className={`text-muted text-xs mt-2`}>
                          Mostrando os {vm.overdue.length} mais antigos.
                        </Text>
                      )}
                    </View>
                  )}
                  <View className={`flex-row items-center mt-4`}>
                    <View className={`flex-1`}>
                      <Text className={`text-ink text-base font-robotoBold`}>{vm.title}</Text>
                      {vm.hasData && <Text className={`text-ink text-sm font-robotoRegular`}>{vm.dayTotal}</Text>}
                    </View>
                    <TouchableOpacity
                      onPress={vm.addAppointment}
                      accessibilityRole="button"
                      accessibilityLabel="Novo agendamento neste dia"
                      hitSlop={8}
                      className={`w-9 h-9 rounded-full bg-action items-center justify-center`}
                    >
                      <Plus height={14} width={14} color={colors.onAction} />
                    </TouchableOpacity>
                  </View>
                  {!vm.hasData && vm.isLoading && !vm.hasLoadError && (
                    <ActivityIndicator accessibilityLabel="Carregando agenda" color={colors.ink} className={`mt-6`} />
                  )}
                  {vm.hasData && vm.dayAppointments.length === 0 && (
                    <Text className={`text-ink text-sm font-robotoRegular text-center mt-6`}>
                      Nenhum agendamento neste dia.
                    </Text>
                  )}
                  {vm.dayAppointments.map((item) => (
                    <AppointmentCard
                      key={item.id}
                      appointment={item}
                      showEmployee={vm.showEmployee}
                      isValueHidden={vm.isValueHidden}
                    />
                  ))}
                </AnimatedGHScrollView>
              </View> 
          </CalendarProvider>
      </View>
      

  );
}