import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, KeyboardAvoidingView, Platform, ActivityIndicator, Alert } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { MaterialIcons } from '@expo/vector-icons';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { RouteProp } from '@react-navigation/native';
import { apiService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'WorkoutBuilder'>;
  route: RouteProp<RootStackParamList, 'WorkoutBuilder'>;
};

interface ExerciseState {
  id: string;
  name: string;
  sets: {
    id: string;
    reps: string;
    weight: string;
    rest: string;
  }[];
}

export default function WorkoutBuilderScreen({ navigation, route }: Props) {
  const { user } = useAuth();
  const { colors, isDark } = useAppTheme();
  const { defaultDate, planId, clientId } = route.params || {};

  // Derive weight unit settings from user profile
  const weightUnitLabel = user?.weightUnit === 'KG' ? 'KG' : 'LBS';
  const defaultWeight = user?.weightUnit === 'KG' ? '20' : '45';
  const [selectedDate, setSelectedDate] = useState(defaultDate ? new Date(defaultDate) : new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [loading, setLoading] = useState(false);
  
  const DAYS_OF_WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  
  const formatTime = (date: Date) => {
    let h = date.getHours();
    const m = date.getMinutes().toString().padStart(2, '0');
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12;
    h = h ? h : 12;
    return `${h}:${m} ${ampm}`;
  };

  const formattedDateString = `${DAYS_OF_WEEK[selectedDate.getDay()]}, ${MONTHS[selectedDate.getMonth()]} ${selectedDate.getDate()} | ${formatTime(selectedDate)}`;

  const [workoutName, setWorkoutName] = useState('New Workout');
  const [exercises, setExercises] = useState<ExerciseState[]>([]);

  // Load existing plan if editing
  useEffect(() => {
    async function loadPlanForEdit() {
      if (!planId) return;
      try {
        setLoading(true);
        const plan = await apiService.get(`/workouts/plans/${planId}`);
        setWorkoutName(plan.title || '');
        if (plan.scheduledDate) {
          setSelectedDate(new Date(plan.scheduledDate));
        }
        if (plan.exercises) {
          const loadedExs = plan.exercises.map((ex: any, exIdx: number) => ({
            id: ex.exercise?.id || ex.exerciseId,
            name: ex.exercise?.name || 'Exercise',
            sets: (ex.sets || []).map((s: any, sIdx: number) => ({
              id: s.id || `s-${Date.now()}-${exIdx}-${sIdx}`,
              reps: (s.expectedReps ?? 10).toString(),
              weight: (s.expectedWeight ?? 0).toString(),
              rest: '2:00',
            }))
          }));
          setExercises(loadedExs);
        }
      } catch (err) {
        console.error('Failed to load plan for editing:', err);
      } finally {
        setLoading(false);
      }
    }
    loadPlanForEdit();
  }, [planId]);

  // Reactive Navigation Param Listener to process selected exercises
  useEffect(() => {
    if ((route.params as any)?.addedExercises) {
      const newExercises = (route.params as any).addedExercises;
      setExercises(newExercises);

      // Clear params to avoid double adding
      navigation.setParams({ addedExercises: undefined } as any);
    }
  }, [(route.params as any)?.addedExercises]);

  const handleAddSet = (exerciseId: string) => {
    setExercises(prev => prev.map(ex => {
      if (ex.id === exerciseId) {
        const nextIndex = ex.sets.length + 1;
        return {
          ...ex,
          sets: [
            ...ex.sets,
            { id: `s-${Date.now()}-${nextIndex}`, reps: '10', weight: defaultWeight, rest: '2:00' }
          ]
        };
      }
      return ex;
    }));
  };

  const handleUpdateSet = (exerciseId: string, setId: string, field: 'reps' | 'weight' | 'rest', value: string) => {
    setExercises(prev => prev.map(ex => {
      if (ex.id === exerciseId) {
        return {
          ...ex,
          sets: ex.sets.map(s => s.id === setId ? { ...s, [field]: value } : s)
        };
      }
      return ex;
    }));
  };

  const handleUpdateExerciseName = (exerciseId: string, name: string) => {
    setExercises(prev => prev.map(ex => ex.id === exerciseId ? { ...ex, name } : ex));
  };

  const handleAddExercise = () => {
    navigation.navigate('ExerciseSelector', {
      initialExercises: exercises,
      defaultWeight
    });
  };

  const handleSaveWorkout = async () => {
    if (!user) return;
    const newPlan = {
      title: workoutName || 'Custom Workout',
      description: 'Dynamically created custom workout session.',
      scheduledDate: selectedDate.toISOString(),
      isRecurring: false,
      clientId: clientId || user.id,
      trainerId: user.role === 'TRAINER' ? user.id : undefined,
      exercises: exercises.map((ex, exIdx) => ({
        exerciseId: ex.id,
        orderIndex: exIdx + 1,
        restTimeSec: 90,
        notes: '',
        sets: ex.sets.map((set, setIdx) => ({
          setIndex: setIdx + 1,
          expectedReps: parseInt(set.reps) || 10,
          expectedWeight: parseFloat(set.weight) || 0,
        }))
      }))
    };

    try {
      let saved;
      if (planId) {
        saved = await apiService.patch(`/workouts/plans/${planId}`, newPlan);
      } else {
        saved = await apiService.post('/workouts/plans', newPlan);
      }

      const targetPlanId = planId || saved.plan?.id || saved.id;
      navigation.reset({
        index: 1,
        routes: [
          { name: 'MainTabs' },
          { name: 'WorkoutDetails', params: { planId: targetPlanId } }
        ]
      });
    } catch (err: any) {
      console.error('Failed to save workout', err);
      Alert.alert('Save Failed', err?.message || 'Failed to save workout');
    }
  };

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={{ color: colors.textMuted, marginTop: 12, fontSize: 14 }}>Loading workout details…</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      {/* Header */}
      <View style={{ paddingHorizontal: 20, paddingTop: 48, paddingBottom: 24, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.background }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 32 }}>
          <TouchableOpacity 
            style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceContainer, borderRadius: 20, borderWidth: 1, borderColor: colors.border }}
            onPress={() => navigation.goBack()}
          >
            <MaterialIcons name="close" size={24} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity 
            style={{ width: 48, height: 48, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', borderRadius: 24 }}
            onPress={handleSaveWorkout}
          >
            <MaterialIcons name="check" size={24} color={colors.onPrimary} />
          </TouchableOpacity>
        </View>
        
        <View style={{ flexDirection: 'column', gap: 12 }}>
          <TextInput
            style={{ width: '100%', backgroundColor: 'transparent', fontSize: 24, fontWeight: '700', color: colors.text, padding: 0 }}
            placeholder="Name your workout"
            placeholderTextColor={colors.textMuted}
            value={workoutName}
            onChangeText={setWorkoutName}
          />
          <TouchableOpacity 
            style={{ flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: colors.surfaceContainerHigh, borderWidth: 1, borderColor: colors.border }}
            onPress={() => setShowDatePicker(true)}
          >
            <MaterialIcons name="calendar-today" size={18} color={colors.primary} />
            <Text style={{ color: colors.primary, fontSize: 14, fontWeight: '700' }}>{formattedDateString}</Text>
          </TouchableOpacity>
          
          {showDatePicker && (
            <DateTimePicker
              value={selectedDate}
              mode="date"
              display="default"
              onChange={(event, date) => {
                setShowDatePicker(Platform.OS === 'ios');
                if (date) {
                  const updatedDate = new Date(selectedDate);
                  updatedDate.setFullYear(date.getFullYear());
                  updatedDate.setMonth(date.getMonth());
                  updatedDate.setDate(date.getDate());
                  setSelectedDate(updatedDate);
                  if (Platform.OS !== 'ios') setShowTimePicker(true);
                }
              }}
            />
          )}
          {showTimePicker && (
            <DateTimePicker
              value={selectedDate}
              mode="time"
              display="default"
              onChange={(event, date) => {
                setShowTimePicker(Platform.OS === 'ios');
                if (date) {
                  const updatedDate = new Date(selectedDate);
                  updatedDate.setHours(date.getHours());
                  updatedDate.setMinutes(date.getMinutes());
                  setSelectedDate(updatedDate);
                }
              }}
            />
          )}
        </View>
      </View>
 
      <ScrollView style={{ flex: 1, paddingHorizontal: 20 }} contentContainerStyle={{ paddingBottom: 140, paddingTop: 16 }}>
        {exercises.map((ex, exIdx) => (
          <View key={ex.id} style={{ backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, borderRadius: 24, padding: 24, marginBottom: 24, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: isDark ? 0.2 : 0.05, shadowRadius: 8, elevation: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
              <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingRight: 16 }}>
                <MaterialIcons name="drag-indicator" size={24} color={colors.textMuted} />
                <TextInput
                  style={{ flex: 1, fontSize: 20, fontWeight: '700', color: colors.text, padding: 0 }}
                  value={ex.name}
                  onChangeText={(val) => handleUpdateExerciseName(ex.id, val)}
                  placeholder="Exercise Name"
                  placeholderTextColor={colors.textMuted}
                />
              </View>
              <TouchableOpacity 
                onPress={() => setExercises(prev => prev.filter(item => item.id !== ex.id))}
                style={{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 16, backgroundColor: colors.surfaceContainerHigh, borderWidth: 1, borderColor: colors.border }}
              >
                <MaterialIcons name="delete" size={18} color="#ffb4ab" />
              </TouchableOpacity>
            </View>
            
            <View style={{ flexDirection: 'row', marginBottom: 16, paddingHorizontal: 8, paddingLeft: 48, gap: 16 }}>
              <Text style={{ flex: 1, textAlign: 'center', fontSize: 10, fontWeight: '700', textTransform: 'uppercase', color: colors.textMuted, letterSpacing: 0.5 }}>Sets</Text>
              <Text style={{ flex: 2, textAlign: 'center', fontSize: 10, fontWeight: '700', textTransform: 'uppercase', color: colors.textMuted, letterSpacing: 0.5 }}>Reps</Text>
              <Text style={{ flex: 2, textAlign: 'center', fontSize: 10, fontWeight: '700', textTransform: 'uppercase', color: colors.textMuted, letterSpacing: 0.5 }}>{weightUnitLabel}</Text>
              <Text style={{ flex: 2, textAlign: 'center', fontSize: 10, fontWeight: '700', textTransform: 'uppercase', color: colors.textMuted, letterSpacing: 0.5 }}>Rest</Text>
            </View>
 
            {ex.sets.map((set, setIdx) => (
              <View key={set.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 16 }}>
                <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surfaceContainerHigh, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: colors.textMuted }}>{setIdx + 1}</Text>
                </View>
                <TextInput 
                  style={{ flex: 2, height: 44, backgroundColor: colors.surfaceContainerHigh, borderWidth: 1, borderColor: colors.border, borderRadius: 12, textAlign: 'center', fontSize: 14, color: colors.text, paddingVertical: 4 }} 
                  value={set.reps}
                  onChangeText={(val) => handleUpdateSet(ex.id, set.id, 'reps', val)}
                  keyboardType="numeric" 
                  placeholder="0"
                  placeholderTextColor={colors.textMuted}
                />
                <TextInput 
                  style={{ flex: 2, height: 44, backgroundColor: colors.surfaceContainerHigh, borderWidth: 1, borderColor: colors.border, borderRadius: 12, textAlign: 'center', fontSize: 14, color: colors.text, paddingVertical: 4 }} 
                  value={set.weight}
                  onChangeText={(val) => handleUpdateSet(ex.id, set.id, 'weight', val)}
                  keyboardType="numeric" 
                  placeholder="0"
                  placeholderTextColor={colors.textMuted}
                />
                <TextInput 
                  style={{ flex: 2, height: 44, backgroundColor: colors.surfaceContainerHigh, borderWidth: 1, borderColor: colors.border, borderRadius: 12, textAlign: 'center', fontSize: 14, color: colors.text, paddingVertical: 4 }} 
                  value={set.rest}
                  onChangeText={(val) => handleUpdateSet(ex.id, set.id, 'rest', val)}
                  placeholder="1:30"
                  placeholderTextColor={colors.textMuted}
                />
              </View>
            ))}
 
            <TouchableOpacity 
              onPress={() => handleAddSet(ex.id)}
              style={{ width: '100%', height: 48, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, borderRadius: 16, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.primary, marginTop: 16, paddingVertical: 8 }}
            >
              <MaterialIcons name="add" size={20} color={colors.primary} />
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.primary }}>Add Set</Text>
            </TouchableOpacity>
          </View>
        ))}
      </ScrollView>
 
      {/* Bottom Action Bar */}
      <View style={{ position: 'absolute', bottom: 0, left: 0, width: '100%', paddingHorizontal: 20, paddingBottom: Platform.OS === 'ios' ? 32 : 24, paddingTop: 16, backgroundColor: colors.background, borderTopWidth: 1, borderTopColor: colors.border }}>
        <TouchableOpacity 
          onPress={handleAddExercise}
          style={{ width: '100%', height: 56, backgroundColor: colors.primary, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 }}
        >
          <MaterialIcons name="add" size={24} color={colors.onPrimary} />
          <Text style={{ fontSize: 18, color: colors.onPrimary, fontWeight: '700' }}>Add Exercise</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}
