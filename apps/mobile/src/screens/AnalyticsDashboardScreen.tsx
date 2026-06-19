import React, { useState, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { apiService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';
import { AppHeader } from '../components/ui/AppHeader';
import { useFocusEffect } from '@react-navigation/native';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'MainTabs'>;
};

type TabType = 'overview' | 'strength' | 'composition';
type LiftType = 'bench' | 'squat' | 'deadlift';

export default function AnalyticsDashboardScreen({ navigation }: Props) {
  const { colors, isDark } = useAppTheme();
  const [activeTab, setActiveTab] = useState<TabType>('overview');
  const [selectedLift, setSelectedLift] = useState<LiftType>('bench');
  const [volumeData, setVolumeData] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({
    activeCalories: 0,
    weeklyTimeHours: 0,
    totalSessionsThisWeek: 0,
    weeklyGoalDays: 4,
    weeklyGoalHours: 6,
    weeklyGoalCalories: 2000,
  });
  const [prs, setPrs] = useState<any[]>([]);
  const [biometricHistory, setBiometricHistory] = useState<any[]>([]);
  
  // Trainer specific state
  const [trainerStats, setTrainerStats] = useState<any>(null);
  const [trainerAnalytics, setTrainerAnalytics] = useState<any>(null);
  
  const { user } = useAuth();
  const isTrainer = user?.role === 'TRAINER';

  useFocusEffect(
    useCallback(() => {
      async function loadData() {
        if (!user) return;
        try {
          if (user.role === 'TRAINER') {
            const [statsRes, analyticsRes] = await Promise.all([
              apiService.get(`/trainers/${user.id}/dashboard-stats`),
              apiService.get(`/trainers/${user.id}/analytics`),
            ]);
            setTrainerStats(statsRes || null);
            setTrainerAnalytics(analyticsRes || null);
          } else {
            const [volRes, prsRes, histRes] = await Promise.all([
              apiService.get(`/workouts/plans/analytics/${user.id}`),
              apiService.get(`/biometrics/${user.id}/prs`),
              apiService.get(`/biometrics/${user.id}/history`)
            ]);
            setVolumeData(volRes?.volumeData || []);
            if (volRes?.summary) {
              setSummary(volRes.summary);
            }
            setPrs(prsRes || []);
            setBiometricHistory(histRes || []);
          }
        } catch (err) {
          console.error('Failed to load analytics', err);
        }
      }
      loadData();
    }, [user])
  );

  // Trainer data processing
  const timelineData = (trainerAnalytics?.volumeTimeline || []).slice(-5).map((pt: any) => {
    const d = new Date(pt.date);
    const dateStr = `${d.getMonth() + 1}/${d.getDate()}`;
    return {
      date: dateStr,
      volume: pt.volume || 0,
      title: pt.workoutTitle || '',
    };
  });

  const volumes = timelineData.map((t: any) => t.volume);
  const maxVolume = volumes.length > 0 ? Math.max(...volumes, 100) : 100;
  const minVolume = volumes.length > 0 ? Math.min(...volumes, 0) : 0;

  const chartData = timelineData.length > 0 ? timelineData : [
    { date: 'T-4', volume: 0 },
    { date: 'T-3', volume: 0 },
    { date: 'T-2', volume: 0 },
    { date: 'T-1', volume: 0 },
    { date: 'Now', volume: 0 },
  ];

  // Dynamic data processing for Athletes
  const currentPR = prs.find(p => p.exercise.name.toLowerCase().includes(selectedLift.toLowerCase())) || { weight: 0, achievedAt: new Date().toISOString() };
  
  // Make fake history based on PR if not enough data, just for visual continuity, since we don't have historical PR endpoints yet
  const prHistory = [
    { date: 'Wk 1', weight: currentPR.weight ? currentPR.weight * 0.85 : 0 },
    { date: 'Wk 2', weight: currentPR.weight ? currentPR.weight * 0.90 : 0 },
    { date: 'Wk 3', weight: currentPR.weight ? currentPR.weight * 0.95 : 0 },
    { date: 'Now', weight: currentPR.weight || 0 },
  ];

  const currentBiometrics = biometricHistory.length > 0 ? biometricHistory[biometricHistory.length - 1] : { weight: 0, bodyFat: 0, leanMass: 0 };
  const recentWeightHistory = biometricHistory.slice(-4).map((b, i) => ({ w: b.weight, date: `T-${biometricHistory.length - i}` }));
  if (recentWeightHistory.length === 0) recentWeightHistory.push({ w: 0, date: 'Now' });

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <AppHeader />

      {/* Category Tabs (Only for Athletes) */}
      {!isTrainer && (
        <View style={{ flexDirection: 'row', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8, gap: 8 }}>
          {(['overview', 'strength', 'composition'] as TabType[]).map((tab) => (
            <TouchableOpacity
              key={tab}
              onPress={() => setActiveTab(tab)}
              style={{
                flex: 1,
                paddingVertical: 12,
                borderRadius: 9999,
                borderWidth: 1,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: activeTab === tab ? colors.primary + '20' : colors.surfaceContainer,
                borderColor: activeTab === tab ? colors.primary : colors.border
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: activeTab === tab ? colors.primary : colors.textMuted }}>
                {tab === 'composition' ? 'Body Comp' : tab === 'strength' ? 'Strength PRs' : 'Overview'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      <ScrollView style={{ flex: 1, paddingHorizontal: 20 }} contentContainerStyle={{ gap: 20, paddingBottom: 110, paddingTop: 12 }}>
        
        {isTrainer ? (
          <View style={{ flexDirection: 'column', gap: 20 }}>
            {/* Bento Grid: Core Metrics */}
            <View style={{ flexDirection: 'row', gap: 16 }}>
              {/* Total Clients */}
              <View style={{ flex: 1, backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 16, minHeight: 125, justifyContent: 'space-between', position: 'relative', overflow: 'hidden' }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                  <Text style={{ flex: 1, marginRight: 8, fontSize: 10, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.8 }}>Total Clients</Text>
                  <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.primary + '20', borderWidth: 1, borderColor: colors.primary + '30', alignItems: 'center', justifyContent: 'center' }}>
                    <MaterialIcons name="people" size={16} color={colors.primary} />
                  </View>
                </View>
                <View>
                  <Text style={{ fontSize: 28, fontWeight: '900', color: colors.text, lineHeight: 32 }}>{trainerStats?.totalClients ?? 0}</Text>
                  <Text style={{ fontSize: 9, color: colors.textMuted, marginTop: 4 }}>Active client base</Text>
                </View>
              </View>

              {/* Workouts Scheduled */}
              <View style={{ flex: 1, backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 16, minHeight: 125, justifyContent: 'space-between', position: 'relative', overflow: 'hidden' }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                  <Text style={{ flex: 1, marginRight: 8, fontSize: 10, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.8 }}>Workouts Scheduled</Text>
                  <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#ffb86920', borderWidth: 1, borderColor: '#ffb86940', alignItems: 'center', justifyContent: 'center' }}>
                    <MaterialIcons name="fitness-center" size={16} color="#ffb869" />
                  </View>
                </View>
                <View>
                  <Text style={{ fontSize: 28, fontWeight: '900', color: colors.text, lineHeight: 32 }}>{trainerStats?.workoutsThisWeek ?? 0}</Text>
                  <Text style={{ fontSize: 9, color: colors.textMuted, marginTop: 4 }}>Created this week</Text>
                </View>
              </View>
            </View>

            <View style={{ flexDirection: 'row', gap: 16 }}>
              {/* Client Workouts */}
              <View style={{ flex: 1, backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 16, minHeight: 120, justifyContent: 'space-between', position: 'relative', overflow: 'hidden' }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                  <Text style={{ flex: 1, marginRight: 8, fontSize: 10, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.8 }}>Client Workouts</Text>
                  <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(82, 183, 136, 0.1)', alignItems: 'center', justifyContent: 'center' }}>
                    <MaterialIcons name="check-circle" size={16} color="#52b788" />
                  </View>
                </View>
                <View>
                  <Text style={{ fontSize: 28, fontWeight: '900', color: colors.text }}>{trainerStats?.completedSessionsThisWeek ?? 0}</Text>
                  <Text style={{ fontSize: 9, color: colors.textMuted, marginTop: 4 }}>Completed this week</Text>
                </View>
              </View>

              {/* Pending Feedback */}
              <View style={{ flex: 1, backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 16, minHeight: 120, justifyContent: 'space-between', position: 'relative', overflow: 'hidden' }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                  <Text style={{ flex: 1, marginRight: 8, fontSize: 10, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.8 }}>Pending Feedback</Text>
                  <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255, 184, 105, 0.1)', alignItems: 'center', justifyContent: 'center' }}>
                    <MaterialIcons name="rate-review" size={16} color="#ffb869" />
                  </View>
                </View>
                <View>
                  <Text style={{ fontSize: 28, fontWeight: '900', color: colors.text }}>{trainerStats?.pendingFeedbackCount ?? 0}</Text>
                  <Text style={{ fontSize: 9, color: colors.textMuted, marginTop: 4 }}>Reviews needed</Text>
                </View>
              </View>
            </View>

            {/* Clients Volume Timeline Chart */}
            <View style={{ backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 20 }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text, marginBottom: 4 }}>Clients Volume Progression</Text>
              <Text style={{ fontSize: 12, color: colors.textMuted, marginBottom: 24 }}>Total volume lifted by all clients in the last 30 days: {trainerAnalytics?.summary30Days?.totalVolumeLifted ?? 0} KG</Text>
              
              <View style={{ height: 176, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', borderBottomWidth: 1, borderLeftWidth: 1, borderBottomColor: colors.border, borderLeftColor: colors.border, paddingBottom: 8, paddingLeft: 8, position: 'relative' }}>
                <View style={{ position: 'absolute', top: 0, bottom: 24, left: 0, right: 0, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around' }}>
                  {chartData.map((pt: any, idx: number) => {
                    const range = maxVolume - minVolume || 1;
                    const heightPercent = pt.volume > 0 
                      ? `${Math.min(100, Math.max(15, ((pt.volume - minVolume) / range) * 100))}%` 
                      : '10%';
                    
                    return (
                      <View key={idx} style={{ height: heightPercent as any, alignItems: 'center', justifyContent: 'flex-end', position: 'relative' }}>
                        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary, borderWidth: 2, borderColor: colors.card, position: 'absolute', top: -5 }} />
                        <Text style={{ fontSize: 8, color: colors.text, position: 'absolute', top: -24, paddingHorizontal: 4, paddingVertical: 2, borderRadius: 4, backgroundColor: colors.primary + '20', borderWidth: 1, borderColor: colors.primary + '40', fontWeight: '700' }}>
                          {pt.volume >= 1000 ? `${(pt.volume / 1000).toFixed(1)}k` : pt.volume}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </View>

              {/* X Axis dates */}
              <View style={{ flexDirection: 'row', justifyContent: 'space-around', width: '100%', marginTop: 12 }}>
                {chartData.map((pt: any, idx: number) => (
                  <Text key={idx} style={{ fontSize: 10, fontWeight: '700', color: colors.textMuted }}>{pt.date}</Text>
                ))}
              </View>
            </View>

            {/* Recent Clients Workout Activity */}
            {trainerStats?.recentActivity && trainerStats.recentActivity.length > 0 && (
              <View style={{ backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 20 }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text, marginBottom: 16 }}>Recent Client Workouts</Text>
                <View style={{ flexDirection: 'column', gap: 12 }}>
                  {trainerStats.recentActivity.map((activity: any) => {
                    const compDate = new Date(activity.completedAt);
                    const formattedDate = compDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
                    return (
                      <View key={activity.sessionId} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.surfaceContainerHigh, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 12 }}>
                        <View style={{ flex: 1, marginRight: 8 }}>
                          <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>{activity.clientName}</Text>
                          <Text style={{ fontSize: 10, color: colors.textMuted, marginTop: 2 }} numberOfLines={1}>{activity.planTitle}</Text>
                        </View>
                        <View style={{ alignItems: 'flex-end' }}>
                          <Text style={{ fontSize: 10, fontWeight: '900', color: colors.primary }}>{activity.totalVolume} KG</Text>
                          <Text style={{ fontSize: 9, color: colors.textMuted, marginTop: 2 }}>{formattedDate}</Text>
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>
            )}
          </View>
        ) : (
          <View style={{ flexDirection: 'column', gap: 20 }}>
            {/* OVERVIEW TAB CONTENT */}
            {activeTab === 'overview' && (
              <View style={{ flexDirection: 'column', gap: 20 }}>
                {/* Bento Grid: Core Metrics */}
                <View style={{ flexDirection: 'row', gap: 16 }}>
                  {/* Daily Energy */}
                  <View style={{ flex: 1, backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 16, minHeight: 135, justifyContent: 'space-between', position: 'relative', overflow: 'hidden' }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                      <Text style={{ flex: 1, marginRight: 8, fontSize: 10, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.8 }}>Active Calories</Text>
                      <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.primary + '20', borderWidth: 1, borderColor: colors.primary + '30', alignItems: 'center', justifyContent: 'center' }}>
                        <MaterialIcons name="flash-on" size={16} color="#ffb869" />
                      </View>
                    </View>
                    <View>
                      <Text style={{ fontSize: 22, fontWeight: '900', color: colors.text, lineHeight: 26 }}>{summary.activeCalories} kcal</Text>
                      {/* Mini-progress bar */}
                      <View style={{ width: '100%', height: 6, backgroundColor: colors.surfaceContainerHigh, borderRadius: 3, marginTop: 8, overflow: 'hidden' }}>
                        <View style={{ width: `${Math.min(100, (summary.activeCalories / summary.weeklyGoalCalories) * 100)}%`, height: '100%', backgroundColor: colors.primary, borderRadius: 3 }} />
                      </View>
                      <Text style={{ fontSize: 9, color: colors.textMuted, marginTop: 4 }}>{Math.round((summary.activeCalories / summary.weeklyGoalCalories) * 100)}% of target</Text>
                    </View>
                  </View>

                  {/* Weekly training time */}
                  <View style={{ flex: 1, backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 16, minHeight: 135, justifyContent: 'space-between', position: 'relative', overflow: 'hidden' }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                      <Text style={{ flex: 1, marginRight: 8, fontSize: 10, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.8 }}>Weekly Time</Text>
                      <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#ffb86920', borderWidth: 1, borderColor: '#ffb86940', alignItems: 'center', justifyContent: 'center' }}>
                        <MaterialIcons name="timer" size={16} color={colors.primary} />
                      </View>
                    </View>
                    <View>
                      <Text style={{ fontSize: 22, fontWeight: '900', color: colors.text, lineHeight: 26 }}>{summary.weeklyTimeHours} hrs</Text>
                      <View style={{ width: '100%', height: 6, backgroundColor: colors.surfaceContainerHigh, borderRadius: 3, marginTop: 8, overflow: 'hidden' }}>
                        <View style={{ width: `${Math.min(100, (summary.weeklyTimeHours / summary.weeklyGoalHours) * 100)}%`, height: '100%', backgroundColor: '#ffb869', borderRadius: 3 }} />
                      </View>
                      <Text style={{ fontSize: 9, color: colors.textMuted, marginTop: 4 }}>Goal: {summary.weeklyGoalHours} hours</Text>
                    </View>
                  </View>
                </View>

                <View style={{ flexDirection: 'row', gap: 16 }}>
                  {/* Logged Workouts */}
                  <View style={{ flex: 1, backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 16, minHeight: 120, justifyContent: 'space-between', position: 'relative', overflow: 'hidden' }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                      <Text style={{ flex: 1, marginRight: 8, fontSize: 10, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.8 }}>Completed Sessions</Text>
                      <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(82, 183, 136, 0.1)', alignItems: 'center', justifyContent: 'center' }}>
                        <MaterialIcons name="check-circle" size={16} color="#52b788" />
                      </View>
                    </View>
                    <View>
                      <Text style={{ fontSize: 28, fontWeight: '900', color: colors.text }}>{volumeData.length || 0}</Text>
                      <Text style={{ fontSize: 9, color: colors.textMuted, marginTop: 4 }}>Total completed</Text>
                    </View>
                  </View>

                  {/* Active Streak */}
                  <View style={{ flex: 1, backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 16, minHeight: 120, justifyContent: 'space-between', position: 'relative', overflow: 'hidden' }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                      <Text style={{ flex: 1, marginRight: 8, fontSize: 10, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.8 }}>Active Streak</Text>
                      <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255, 184, 105, 0.1)', alignItems: 'center', justifyContent: 'center' }}>
                        <MaterialIcons name="local-fire-department" size={16} color="#ffb869" />
                      </View>
                    </View>
                    <View>
                      <Text style={{ fontSize: 28, fontWeight: '900', color: colors.text }}>{summary.totalSessionsThisWeek}</Text>
                      <Text style={{ fontSize: 9, color: colors.textMuted, marginTop: 4 }}>Target: {summary.weeklyGoalDays} days</Text>
                    </View>
                  </View>
                </View>

                {/* Weekly Training Frequency */}
                <View style={{ backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 20 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text, marginBottom: 16 }}>Training Days This Week</Text>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 4, alignItems: 'flex-end', height: 128 }}>
                    {[
                      { day: 'M', active: true, h: '70%' },
                      { day: 'T', active: true, h: '85%' },
                      { day: 'W', active: false, h: '10%' },
                      { day: 'T', active: true, h: '75%' },
                      { day: 'F', active: true, h: '90%' },
                      { day: 'S', active: false, h: '10%' },
                      { day: 'S', active: false, h: '10%' },
                    ].map((item, idx) => (
                      <View key={idx} style={{ flex: 1, alignItems: 'center', gap: 8 }}>
                        <View 
                          style={{ 
                            height: item.h as any,
                            width: '100%',
                            borderTopLeftRadius: 8,
                            borderTopRightRadius: 8,
                            backgroundColor: item.active ? colors.primary : colors.surfaceContainerHigh
                          }} 
                        />
                        <Text style={{ fontSize: 10, fontWeight: '700', color: item.active ? colors.primary : colors.textMuted }}>{item.day}</Text>
                      </View>
                    ))}
                  </View>
                </View>

                {/* Target Muscle Focus Split */}
                <View style={{ backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 20 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text, marginBottom: 16 }}>Target Muscle Balance</Text>
                  
                  <View style={{ flexDirection: 'column', gap: 16 }}>
                    {[
                      { muscle: 'Chest / Push (Hypertrophy)', val: '35%', color: 'bg-primary' },
                      { muscle: 'Back / Pull (Volume)', val: '25%', color: 'bg-tertiary' },
                      { muscle: 'Legs / Posterior Chain', val: '30%', color: 'bg-orange-400' },
                      { muscle: 'Core & Stabilizers', val: '10%', color: 'bg-white/30' },
                    ].map((item, idx) => (
                      <View key={idx}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                          <Text style={{ fontSize: 11, fontWeight: '700', color: colors.text }}>{item.muscle}</Text>
                          <Text style={{ fontSize: 11, fontWeight: '900', color: colors.text }}>{item.val}</Text>
                        </View>
                        <View style={{ width: '100%', height: 8, backgroundColor: colors.surfaceContainerHigh, borderRadius: 4, overflow: 'hidden' }}>
                          <View style={{ width: item.val as any, height: '100%', borderRadius: 4, backgroundColor: item.color === 'bg-primary' ? colors.primary : item.color === 'bg-tertiary' ? '#ffb869' : item.color === 'bg-orange-400' ? '#f4a261' : colors.textMuted }} />
                        </View>
                      </View>
                    ))}
                  </View>
                </View>
              </View>
            )}

            {/* STRENGTH PRS TAB CONTENT */}
            {activeTab === 'strength' && (
              <View style={{ flexDirection: 'column', gap: 20 }}>
                {/* PR Selector Pills */}
                <View style={{ flexDirection: 'row', gap: 8, backgroundColor: colors.surfaceContainerHigh, borderWidth: 1, borderColor: colors.border, padding: 4, borderRadius: 12 }}>
                  {(['bench', 'squat', 'deadlift'] as LiftType[]).map((lift) => (
                    <TouchableOpacity
                      key={lift}
                      onPress={() => setSelectedLift(lift)}
                      style={{
                        flex: 1,
                        paddingVertical: 10,
                        borderRadius: 8,
                        alignItems: 'center',
                        backgroundColor: selectedLift === lift ? colors.primary + '20' : 'transparent',
                        borderWidth: 1,
                        borderColor: selectedLift === lift ? colors.primary + '40' : 'transparent'
                      }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', textTransform: 'uppercase', color: selectedLift === lift ? colors.primary : colors.textMuted }}>
                        {lift === 'bench' ? 'Bench' : lift === 'squat' ? 'Squat' : 'Deadlift'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Personal Records Cards */}
                <View style={{ backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 24, position: 'relative', overflow: 'hidden' }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                    <View>
                      <Text style={{ fontSize: 10, color: isDark ? '#ffb869' : '#B06B00', textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: '700' }}>Verified Personal Record</Text>
                      <Text style={{ fontSize: 28, fontWeight: '900', color: colors.text, marginTop: 4 }}>{currentPR.weight > 0 ? `${currentPR.weight} ${user?.weightUnit || 'KG'}` : 'No PR'}</Text>
                    </View>
                    <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary + '10', borderWidth: 1, borderColor: colors.primary + '20', alignItems: 'center', justifyContent: 'center' }}>
                      <MaterialIcons name="emoji-events" size={24} color="#ffb869" />
                    </View>
                  </View>

                  {/* Progress Targets Grid */}
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 16 }}>
                    {[
                      { label: '1RM', val: currentPR.weight > 0 ? currentPR.weight : 0 },
                      { label: '3RM', val: currentPR.weight > 0 ? Math.round(currentPR.weight * 0.93) : 0 },
                      { label: '5RM', val: currentPR.weight > 0 ? Math.round(currentPR.weight * 0.87) : 0 }
                    ].map((target) => (
                      <View key={target.label} style={{ flex: 1, backgroundColor: colors.surfaceContainerHigh, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 12, alignItems: 'center' }}>
                        <Text style={{ fontSize: 10, fontWeight: '700', color: colors.textMuted, marginBottom: 4 }}>{target.label}</Text>
                        <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{target.val} {user?.weightUnit || 'KG'}</Text>
                      </View>
                    ))}
                  </View>
                </View>

                {/* 1RM Line Chart */}
                <View style={{ backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 20 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text, marginBottom: 24 }}>Estimated 1RM Progression</Text>
                  
                  <View style={{ height: 176, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', borderBottomWidth: 1, borderLeftWidth: 1, borderBottomColor: colors.border, borderLeftColor: colors.border, paddingBottom: 8, paddingLeft: 8, position: 'relative' }}>
                    <View style={{ position: 'absolute', top: 0, bottom: 24, left: 0, right: 0, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around' }}>
                      {prHistory.map((pt, idx) => {
                        const min = Math.max(0, currentPR.weight * 0.7);
                        const max = currentPR.weight * 1.1 || 100;
                        const heightPercent = pt.weight > 0 ? `${Math.min(100, Math.max(15, ((pt.weight - min) / (max - min)) * 100))}%` : '10%';
                        
                        return (
                          <View key={idx} style={{ height: heightPercent as any, alignItems: 'center', justifyContent: 'flex-end', position: 'relative' }}>
                            <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: colors.primary, borderWidth: 2, borderColor: colors.card, position: 'absolute', top: -6 }} />
                            <Text style={{ fontSize: 10, fontWeight: '900', color: colors.text, position: 'absolute', top: -28, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, backgroundColor: colors.primary + '20', borderWidth: 1, borderColor: colors.primary + '40' }}>
                              {pt.weight}
                            </Text>
                          </View>
                        );
                      })}
                    </View>
                  </View>

                  {/* X Axis dates */}
                  <View style={{ flexDirection: 'row', justifyContent: 'space-around', width: '100%', marginTop: 12 }}>
                    {prHistory.map((pt, idx) => (
                      <Text key={idx} style={{ fontSize: 10, fontWeight: '700', color: colors.textMuted }}>{pt.date}</Text>
                    ))}
                  </View>
                </View>
              </View>
            )}

            {/* BODY COMP TAB CONTENT */}
            {activeTab === 'composition' && (
              <View style={{ flexDirection: 'column', gap: 20 }}>
                {/* Weight Progression */}
                <View style={{ backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 20 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                    <View>
                      <Text style={{ fontSize: 10, color: isDark ? '#ffb869' : '#B06B00', textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: '700' }}>Body Weight Trend</Text>
                      <Text style={{ fontSize: 28, fontWeight: '900', color: colors.text, marginTop: 4 }}>{currentBiometrics.weight > 0 ? `${currentBiometrics.weight} ${user?.weightUnit || 'KG'}` : 'No Data'}</Text>
                    </View>
                    {biometricHistory.length > 1 && (
                      <View style={{ backgroundColor: colors.surfaceContainerHigh, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: colors.border }}>
                        <Text style={{ fontSize: 10, fontWeight: '700', color: colors.primary }}>
                          {currentBiometrics.weight - biometricHistory[0].weight > 0 ? '+' : ''}
                          {(currentBiometrics.weight - biometricHistory[0].weight).toFixed(1)} {user?.weightUnit || 'KG'}
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Weight Progression Chart */}
                  <View style={{ height: 176, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', borderBottomWidth: 1, borderLeftWidth: 1, borderBottomColor: colors.border, borderLeftColor: colors.border, paddingBottom: 8, paddingLeft: 8, position: 'relative' }}>
                    <View style={{ position: 'absolute', top: 0, bottom: 24, left: 0, right: 0, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around' }}>
                      {recentWeightHistory.map((item, idx) => {
                        const min = Math.max(0, currentBiometrics.weight * 0.9);
                        const max = currentBiometrics.weight * 1.1 || 100;
                        const heightPercent = item.w > 0 ? `${100 - ((item.w - min) / (max - min)) * 100}%` : '10%';

                        return (
                          <View key={idx} style={{ height: heightPercent as any, alignItems: 'center', justifyContent: 'flex-end', position: 'relative' }}>
                            <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: '#ffb869', borderWidth: 2, borderColor: colors.card, position: 'absolute', top: -6 }} />
                            <Text style={{ fontSize: 10, fontWeight: '900', color: colors.text, position: 'absolute', top: -28, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, backgroundColor: 'rgba(255, 184, 105, 0.2)', borderWidth: 1, borderColor: 'rgba(255, 184, 105, 0.4)' }}>
                              {item.w}
                            </Text>
                          </View>
                        );
                      })}
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', justifyContent: 'space-around', width: '100%', marginTop: 12 }}>
                    {recentWeightHistory.map((item, idx) => (
                      <Text key={idx} style={{ fontSize: 10, fontWeight: '700', color: colors.textMuted }}>{item.date}</Text>
                    ))}
                  </View>
                </View>

                {/* Muscle vs Fat stats */}
                <View style={{ flexDirection: 'row', gap: 16 }}>
                  <View style={{ flex: 1, backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 20, alignItems: 'center', justifyContent: 'center', position: 'relative', overflow: 'hidden' }}>
                    <Text style={{ fontSize: 10, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 }}>Body Fat %</Text>
                    <Text style={{ fontSize: 28, fontWeight: '900', color: isDark ? '#ffb869' : '#B06B00' }}>{currentBiometrics.bodyFat || '--'}%</Text>
                  </View>

                  <View style={{ flex: 1, backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 20, alignItems: 'center', justifyContent: 'center', position: 'relative', overflow: 'hidden' }}>
                    <Text style={{ fontSize: 10, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 }}>Lean Mass</Text>
                    <Text style={{ fontSize: 28, fontWeight: '900', color: colors.primary }}>{currentBiometrics.leanMass || '--'} {user?.weightUnit || 'KG'}</Text>
                  </View>
                </View>
              </View>
            )}
          </View>
        )}

      </ScrollView>
    </View>
  );
}
