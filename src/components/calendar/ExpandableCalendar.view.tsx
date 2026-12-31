import React from 'react';
import { ActivityIndicator, RefreshControl, Text, TouchableOpacity, View } from 'react-native';

import { CalendarProvider } from 'react-native-calendars';
import { ScrollView } from 'react-native-gesture-handler';
import Animated, { 
  useAnimatedScrollHandler, 
  useSharedValue, 
  withTiming 
} from 'react-native-reanimated';

import { AgendaFilterBar } from '~/components/agendaFilter/AgendaFilterBar.view';
import { AppointmentCard } from '~/components/appointmentCard/Appointment.view';
import { DayAgenda } from '~/components/dayAgenda/DayAgenda.view';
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
                  <AgendaFilterBar />
                  {vm.hasData && vm.hasNoMatch && (
                    <View className={`items-center mt-6`}>
                      <Text className={`text-ink text-sm font-robotoRegular`}>{vm.emptyMessage}</Text>
                      <TouchableOpacity onPress={vm.clearFilters} accessibilityRole="button" className={`p-3`}>
                        <Text className={`text-action text-sm font-robotoBold`}>Limpar filtros</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                  {vm.hasData &&
                    !vm.hasNoMatch &&
                    vm.days.map(({ date, title, summary, isOpen, appointments, toggle, add }) => (
                      <DayAgenda
                        key={date}
                        title={title}
                        summary={summary}
                        isOpen={isOpen}
                        appointments={appointments}
                        emptyMessage={vm.emptyMessage}
                        showEmployee={vm.showEmployee}
                        isValueHidden={vm.isValueHidden}
                        onToggle={toggle}
                        onAdd={add}
                      />
                    ))}
                  {vm.isLoadingMore && !vm.hasLoadError && (
                    <ActivityIndicator accessibilityLabel="Carregando agenda" color={colors.ink} className={`mt-6`} />
                  )}
                  {vm.hasData && vm.canShowMore && (
                    <TouchableOpacity onPress={vm.showNextWeek} accessibilityRole="button" className={`self-center p-4`}>
                      <Text className={`text-action text-sm font-robotoBold`}>Ver próxima semana</Text>
                    </TouchableOpacity>
                  )}
                </AnimatedGHScrollView>
              </View> 
          </CalendarProvider>
      </View>
      

  );
}