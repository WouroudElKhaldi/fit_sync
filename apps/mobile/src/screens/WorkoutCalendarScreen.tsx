import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { useIsFocused } from '@react-navigation/native';
import { apiService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';
import { AppHeader } from '../components/ui/AppHeader';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'MainTabs'>;
};

export default function WorkoutCalendarScreen({ navigation }: Props) {
  const { user } = useAuth();
  const { colors, isDark } = useAppTheme();
  const [schedules, setSchedules] = useState<any[]>([]);
  const [selectedMonth, setSelectedMonth] = useState<Date>(new Date(2026, 4, 1)); // May 2026
  const [selectedDate, setSelectedDate] = useState<Date>(new Date(2026, 4, 19)); // May 19, 2026
  const isFocused = useIsFocused();

  // Temporary state for Year/Month picker modal
  const [isPickerVisible, setIsPickerVisible] = useState(false);
  const [tempYear, setTempYear] = useState(2026);
  const [tempMonth, setTempMonth] = useState(4);

  async function loadData() {
    if (!user) return;
    try {
      const allSchedules = await apiService.get(`/workouts/plans/client/${user.id}`);
      setSchedules(allSchedules || []);
    } catch (err) {
      console.error('Failed to load schedules', err);
    }
  }

  const handleDeletePlan = async (planId: string) => {
    try {
      await apiService.delete(`/workouts/plans/${planId}`);
      await loadData();
    } catch (err) {
      console.error('Failed to delete workout plan:', err);
    }
  };

  const confirmDelete = (planId: string) => {
    Alert.alert(
      'Delete Workout?',
      'Are you sure you want to permanently delete this workout session?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => handleDeletePlan(planId) },
      ]
    );
  };

  useEffect(() => {
    if (isFocused) {
      loadData();
    }
  }, [isFocused]);

  // Helper to get days in month
  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const numDays = new Date(year, month + 1, 0).getDate();
    const days = [];
    for (let i = 1; i <= numDays; i++) {
      days.push(new Date(year, month, i));
    }
    return days;
  };

  const daysInSelectedMonth = getDaysInMonth(selectedMonth);

  const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const DAY_NAMES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

  const handlePrevMonth = () => {
    const newMonth = new Date(selectedMonth.getFullYear(), selectedMonth.getMonth() - 1, 1);
    const minMonth = new Date(2025, 4, 1); // May 2025
    if (newMonth >= minMonth) {
      setSelectedMonth(newMonth);
      setSelectedDate(new Date(newMonth.getFullYear(), newMonth.getMonth(), 1));
    }
  };

  const handleNextMonth = () => {
    const newMonth = new Date(selectedMonth.getFullYear(), selectedMonth.getMonth() + 1, 1);
    const maxMonth = new Date(2026, 5, 1); // June 2026
    if (newMonth <= maxMonth) {
      setSelectedMonth(newMonth);
      setSelectedDate(new Date(newMonth.getFullYear(), newMonth.getMonth(), 1));
    }
  };

  // Find all workouts for the selected date
  const dayPlans = schedules.filter((s: any) => {
    const sDate = new Date(s.scheduledDate);
    return sDate.getFullYear() === selectedDate.getFullYear() &&
           sDate.getMonth() === selectedDate.getMonth() &&
           sDate.getDate() === selectedDate.getDate();
  });

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <AppHeader />

      <ScrollView style={{ flex: 1, paddingHorizontal: 20 }} contentContainerStyle={{ gap: 20, paddingBottom: 110, paddingTop: 16 }}>
        {/* Month Selector Bar */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 4 }}>
          <TouchableOpacity 
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
            onPress={() => {
              setTempYear(selectedMonth.getFullYear());
              setTempMonth(selectedMonth.getMonth());
              setIsPickerVisible(true);
            }}
          >
            <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700', letterSpacing: -0.2 }}>
              {MONTH_NAMES[selectedMonth.getMonth()]} {selectedMonth.getFullYear()}
            </Text>
            <MaterialIcons name="arrow-drop-down" size={20} color={colors.primary} />
          </TouchableOpacity>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity 
              style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}
              onPress={handlePrevMonth}
            >
              <MaterialIcons name="chevron-left" size={20} color={colors.text} />
            </TouchableOpacity>
            <TouchableOpacity 
              style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}
              onPress={handleNextMonth}
            >
              <MaterialIcons name="chevron-right" size={20} color={colors.text} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Horizontal Scrollable Monthly Ribbon */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20, paddingHorizontal: 20 }} contentContainerStyle={{ gap: 12, paddingRight: 40 }}>
          {daysInSelectedMonth.map((day) => {
            const isSelected = selectedDate.getFullYear() === day.getFullYear() &&
                               selectedDate.getMonth() === day.getMonth() &&
                               selectedDate.getDate() === day.getDate();
            
            const hasWorkout = schedules.some((s: any) => {
              const sDate = new Date(s.scheduledDate);
              return sDate.getFullYear() === day.getFullYear() &&
                     sDate.getMonth() === day.getMonth() &&
                     sDate.getDate() === day.getDate();
            });

            return (
              <TouchableOpacity 
                key={day.toISOString()} 
                onPress={() => setSelectedDate(day)}
                style={{ 
                  alignItems: 'center', 
                  justifyContent: 'center', 
                  minWidth: 60, 
                  height: 76, 
                  borderRadius: 12, 
                  borderWidth: 1, 
                  backgroundColor: isSelected ? colors.primary + '20' : colors.surfaceContainer, 
                  borderColor: isSelected ? colors.primary : colors.border,
                  position: 'relative'
                }}
              >
                <Text style={{ fontSize: 10, fontWeight: '700', letterSpacing: 0.5, marginBottom: 4, color: isSelected ? colors.primary : colors.textMuted }}>
                  {DAY_NAMES[day.getDay()]}
                </Text>
                <Text style={{ fontSize: 18, fontWeight: '700', color: isSelected ? colors.primary : colors.text }}>
                  {day.getDate()}
                </Text>
                {hasWorkout && (
                  <View style={{ position: 'absolute', bottom: 8, width: 6, height: 6, borderRadius: 3, backgroundColor: isSelected ? colors.primary : '#ffb869' }} />
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Scheduled Workouts Header */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, marginBottom: 4 }}>
          <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8 }}>
            Workouts & Plans
          </Text>
          {dayPlans.length > 0 && (
            <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '700' }}>
              {dayPlans.length} Session{dayPlans.length > 1 ? 's' : ''}
            </Text>
          )}
        </View>

        {/* Workout Cards list */}
        {dayPlans.length > 0 ? (
          dayPlans.map((plan: any) => (
            <View key={plan.id} style={{ backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 24, position: 'relative', overflow: 'hidden' }}>
              <View style={{ position: 'absolute', top: 0, right: 0, width: 256, height: 256, backgroundColor: colors.primary, opacity: 0.05, borderRadius: 128 }} />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
                <View style={{ flex: 1, paddingRight: 16 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <MaterialIcons name="local-fire-department" size={16} color={isDark ? '#ffb869' : '#B06B00'} />
                    <Text style={{ color: isDark ? '#ffb869' : '#B06B00', fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                      Scheduled Session
                    </Text>
                  </View>
                  <Text style={{ fontSize: 22, fontWeight: '900', color: colors.text, lineHeight: 28 }}>
                    {plan.title || plan.name}
                  </Text>
                  <Text style={{ color: colors.textMuted, fontSize: 14, marginTop: 4 }}>
                    {plan.description || 'Custom workout planned.'}
                  </Text>
                </View>
                <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surfaceContainerHigh, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border }}>
                  <MaterialIcons name="fitness-center" size={24} color={colors.primary} />
                </View>
              </View>

              <View style={{ flexDirection: 'row', gap: 16, marginBottom: 24 }}>
                <View style={{ flex: 1, backgroundColor: colors.surfaceContainerHigh, borderRadius: 8, padding: 12, borderWidth: 1, borderColor: colors.border, alignItems: 'center' }}>
                  <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text }}>
                    {plan.exercises?.length || 0}
                  </Text>
                  <Text style={{ fontSize: 9, textTransform: 'uppercase', color: colors.textMuted, marginTop: 2, fontWeight: '700', letterSpacing: 0.5 }}>Exercises</Text>
                </View>
                <View style={{ flex: 1, backgroundColor: colors.surfaceContainerHigh, borderRadius: 8, padding: 12, borderWidth: 1, borderColor: colors.border, alignItems: 'center' }}>
                  <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text }}>
                    {plan.estimatedDuration || 45}
                  </Text>
                  <Text style={{ fontSize: 9, textTransform: 'uppercase', color: colors.textMuted, marginTop: 2, fontWeight: '700', letterSpacing: 0.5 }}>Minutes</Text>
                </View>
                <View style={{ flex: 1, backgroundColor: colors.surfaceContainerHigh, borderRadius: 8, padding: 12, borderWidth: 1, borderColor: colors.border, alignItems: 'center' }}>
                  <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text }}>
                    {plan.difficulty || 'Med'}
                  </Text>
                  <Text style={{ fontSize: 9, textTransform: 'uppercase', color: colors.textMuted, marginTop: 2, fontWeight: '700', letterSpacing: 0.5 }}>Intensity</Text>
                </View>
              </View>

              <View style={{ flexDirection: 'row', gap: 8, marginTop: 12, width: '100%' }}>
                {/* Start Workout */}
                <TouchableOpacity 
                  style={{ flex: 1.6, height: 44, backgroundColor: colors.primary, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                  onPress={() => {
                    navigation.navigate('WorkoutLogger', { planId: plan.id });
                  }}
                >
                  <MaterialIcons name="play-arrow" size={20} color={colors.onPrimary} />
                  <Text style={{ fontSize: 14, fontWeight: '700', color: colors.onPrimary }}>
                    Start
                  </Text>
                </TouchableOpacity>

                {/* View Details */}
                <TouchableOpacity 
                  style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: colors.surfaceContainerHigh, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border }}
                  onPress={() => {
                    (navigation as any).navigate('WorkoutDetails', { planId: plan.id });
                  }}
                >
                  <MaterialIcons name="info" size={20} color={colors.text} />
                </TouchableOpacity>

                {/* Edit Plan */}
                <TouchableOpacity 
                  style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: colors.surfaceContainerHigh, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border }}
                  onPress={() => {
                    (navigation as any).navigate('WorkoutBuilder', { planId: plan.id });
                  }}
                >
                  <MaterialIcons name="edit" size={20} color={colors.text} />
                </TouchableOpacity>

                {/* Delete Plan */}
                <TouchableOpacity 
                  style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: colors.surfaceContainerHigh, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border }}
                  onPress={() => confirmDelete(plan.id)}
                >
                  <MaterialIcons name="delete" size={20} color="#ffb4ab" />
                </TouchableOpacity>
              </View>
            </View>
          ))
        ) : (
          <View style={{ backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 24, alignItems: 'center', justifyContent: 'center', minHeight: 220, position: 'relative', overflow: 'hidden' }}>
            <View style={{ position: 'absolute', top: 0, right: 0, width: 192, height: 192, backgroundColor: '#ffb869', opacity: 0.05, borderRadius: 96 }} />
            <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surfaceContainerHigh, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
              <MaterialIcons name="spa" size={24} color={colors.textMuted} />
            </View>
            <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text, textAlign: 'center', marginBottom: 4 }}>Rest Day</Text>
            <Text style={{ color: colors.textMuted, fontSize: 14, textAlign: 'center', marginBottom: 24, maxWidth: 280 }}>
              No workouts scheduled for today. Rest and recover to let your muscles grow!
            </Text>
            <TouchableOpacity 
              style={{ paddingHorizontal: 24, height: 40, backgroundColor: colors.surfaceContainerHigh, borderWidth: 1, borderColor: colors.border, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }}
              onPress={() => {
                navigation.navigate('WorkoutBuilder', { defaultDate: selectedDate.toISOString() });
              }}
            >
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14 }}>Plan a Session</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* Floating Action Button */}
      <TouchableOpacity 
        style={{
          position: 'absolute',
          bottom: 24,
          right: 24,
          width: 56,
          height: 56,
          borderRadius: 28,
          backgroundColor: colors.primary,
          alignItems: 'center',
          justifyContent: 'center',
          elevation: 5,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.25,
          shadowRadius: 3.84,
          zIndex: 999
        }}
        onPress={() => {
          navigation.navigate('WorkoutBuilder', { defaultDate: selectedDate.toISOString() });
        }}
      >
        <MaterialIcons name="add" size={32} color={colors.onPrimary} />
      </TouchableOpacity>

      {/* Dropdown Modal overlay for Month & Year Selection */}
      {isPickerVisible && (
        <View 
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: isDark ? 'rgba(9, 20, 33, 0.9)' : 'rgba(244, 245, 247, 0.9)',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999
          }}
        >
          <View 
            style={{
              width: '90%',
              backgroundColor: colors.surfaceContainer,
              borderColor: colors.border,
              borderWidth: 1,
              borderRadius: 24,
              padding: 24,
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 10 },
              shadowOpacity: 0.25,
              shadowRadius: 15,
              elevation: 10
            }}
          >
            {/* Header */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
              <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700' }}>Select Month & Year</Text>
              <TouchableOpacity onPress={() => setIsPickerVisible(false)}>
                <MaterialIcons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>

            {/* Year Selector */}
            <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8, paddingHorizontal: 4 }}>Year</Text>
            <View style={{ flexDirection: 'row', gap: 12, marginBottom: 24 }}>
              {[2025, 2026].map((y) => (
                <TouchableOpacity
                  key={y}
                  onPress={() => {
                    setTempYear(y);
                    if (y === 2025 && tempMonth < 4) {
                      setTempMonth(4);
                    }
                    if (y === 2026 && tempMonth > 5) {
                      setTempMonth(5);
                    }
                  }}
                  style={{
                    flex: 1,
                    paddingVertical: 10,
                    borderRadius: 12,
                    borderWidth: 1,
                    alignItems: 'center',
                    backgroundColor: tempYear === y ? colors.primary : colors.surfaceContainerHigh,
                    borderColor: tempYear === y ? colors.primary : colors.border
                  }}
                >
                  <Text style={{ fontWeight: '700', fontSize: 14, color: tempYear === y ? colors.onPrimary : colors.text }}>
                    {y}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Month Grid */}
            <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8, paddingHorizontal: 4 }}>Month</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' }}>
              {MONTH_NAMES.map((name, index) => {
                const isMonthValid = (tempYear === 2025 && index >= 4) || (tempYear === 2026 && index <= 5);
                const isSelected = tempMonth === index;

                return (
                  <TouchableOpacity
                    key={name}
                    disabled={!isMonthValid}
                    onPress={() => {
                      setTempMonth(index);
                      const newMonth = new Date(tempYear, index, 1);
                      setSelectedMonth(newMonth);
                      setSelectedDate(new Date(tempYear, index, 1));
                      setIsPickerVisible(false);
                    }}
                    style={{ 
                      width: '31%', 
                      marginBottom: 8,
                      paddingVertical: 12,
                      borderRadius: 12,
                      alignItems: 'center',
                      borderWidth: 1,
                      backgroundColor: isSelected ? colors.primary + '20' : colors.surfaceContainerHigh,
                      borderColor: isSelected ? colors.primary : colors.border,
                      opacity: isMonthValid ? 1 : 0.2
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '700', color: isSelected ? colors.primary : isMonthValid ? colors.text : colors.textMuted }}>
                      {name.substring(0, 3)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      )}
    </View>
  );
}
