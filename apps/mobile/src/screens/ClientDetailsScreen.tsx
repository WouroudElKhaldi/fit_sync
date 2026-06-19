import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp } from '@react-navigation/native';
import { useFocusEffect } from '@react-navigation/native';
import { RootStackParamList } from '../navigation/types';
import { apiService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'ClientDetails'>;
  route: RouteProp<RootStackParamList, 'ClientDetails'>;
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatDate(dateString?: string | null) {
  if (!dateString) return 'N/A';
  const d = new Date(dateString);
  if (isNaN(d.getTime())) return 'N/A';
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
}

function formatShortDate(dateString?: string | null) {
  if (!dateString) return '—';
  const d = new Date(dateString);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

// ─── Stat Pill ────────────────────────────────────────────────────────────────

function StatPill({
  label,
  value,
  icon,
  color,
}: {
  label: string;
  value: string;
  icon: keyof typeof MaterialIcons.glyphMap;
  color: string;
}) {
  const { colors } = useAppTheme();
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.surfaceContainer,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: colors.border,
        padding: 14,
        alignItems: 'center',
        gap: 6,
      }}
    >
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: 18,
          backgroundColor: color + '22',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <MaterialIcons name={icon} size={20} color={color} />
      </View>
      <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>{value}</Text>
      <Text style={{ fontSize: 11, color: colors.textMuted, textAlign: 'center' }}>{label}</Text>
    </View>
  );
}

// ─── Section Header ───────────────────────────────────────────────────────────

function SectionHeader({ title, count }: { title: string; count?: number }) {
  const { colors } = useAppTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 }}>
      <Text
        style={{
          fontSize: 12,
          fontWeight: '700',
          color: colors.textMuted,
          textTransform: 'uppercase',
          letterSpacing: 1,
          flex: 1,
        }}
      >
        {title}
      </Text>
      {count !== undefined && (
        <View
          style={{
            backgroundColor: colors.primary + '22',
            paddingHorizontal: 8,
            paddingVertical: 2,
            borderRadius: 8,
          }}
        >
          <Text style={{ fontSize: 11, fontWeight: '700', color: colors.primary }}>{count}</Text>
        </View>
      )}
    </View>
  );
}

// ─── Workout Row ──────────────────────────────────────────────────────────────

function WorkoutRow({
  planId,
  title,
  dateLabel,
  subLabel,
  iconName,
  accent,
  onPress,
}: {
  planId: string;
  title: string;
  dateLabel: string;
  subLabel?: string;
  iconName: keyof typeof MaterialIcons.glyphMap;
  accent: string;
  onPress: (planId: string) => void;
}) {
  const { colors } = useAppTheme();
  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={() => onPress(planId)}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: colors.surfaceContainer,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: 14,
        padding: 14,
        marginBottom: 10,
      }}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 20,
          backgroundColor: accent + '22',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <MaterialIcons name={iconName} size={22} color={accent} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }} numberOfLines={1}>
          {title}
        </Text>
        <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>{dateLabel}</Text>
        {subLabel ? (
          <Text style={{ fontSize: 11, color: accent, marginTop: 2, fontWeight: '600' }}>{subLabel}</Text>
        ) : null}
      </View>
      <MaterialIcons name="chevron-right" size={20} color={colors.textMuted} />
    </TouchableOpacity>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function ClientDetailsScreen({ navigation, route }: Props) {
  const { clientId, clientName } = route.params;
  const { user } = useAuth();
  const { colors, isDark } = useAppTheme();

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [removing, setRemoving] = useState(false);

  const loadData = useCallback(async () => {
    if (!user) return;
    try {
      setLoading(true);
      const res = await apiService.get(
        `/trainers/clients/${clientId}/progress?trainerId=${user.id}`,
      );
      setData(res);
    } catch (err) {
      console.error('Failed to load client details', err);
    } finally {
      setLoading(false);
    }
  }, [user, clientId]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  const handleRemoveClient = () => {
    Alert.alert(
      'Remove Client',
      `Are you sure you want to remove ${data?.client?.fullName ?? 'this athlete'} as your client? They will lose access to your training plan.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              setRemoving(true);
              await apiService.delete(`/users/${clientId}/trainer`);
              Alert.alert('Done', 'Client has been removed.');
              navigation.goBack();
            } catch (err) {
              console.error('Failed to remove client', err);
              Alert.alert('Error', 'Failed to remove client. Please try again.');
            } finally {
              setRemoving(false);
            }
          },
        },
      ],
    );
  };

  const navigateToWorkout = (planId: string) => {
    navigation.navigate('WorkoutDetails', { planId });
  };

  // ─── Derived values ──────────────────────────────────────────────────────────

  const clientInfo = data?.client;
  const biometrics: any[] = data?.biometricsTimeline ?? [];
  const completedWorkouts: any[] = data?.trainingSessions ?? [];
  const futureWorkouts: any[] = data?.futureWorkouts ?? [];

  // Latest biometric snapshot
  const latestBio = biometrics.length > 0 ? biometrics[biometrics.length - 1] : null;

  // Weight change over all biometric logs
  const weightChange =
    biometrics.length >= 2
      ? (biometrics[biometrics.length - 1].weight - biometrics[0].weight).toFixed(1)
      : null;

  // ─── Loading / Error states ───────────────────────────────────────────────────

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={{ color: colors.textMuted, marginTop: 12, fontSize: 14 }}>Loading client profile…</Text>
      </View>
    );
  }

  if (!data) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center', padding: 32 }}>
        <MaterialIcons name="error-outline" size={48} color={colors.textMuted} />
        <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700', marginTop: 16, textAlign: 'center' }}>
          Could not load client
        </Text>
        <Text style={{ color: colors.textMuted, fontSize: 14, marginTop: 8, textAlign: 'center' }}>
          The client may no longer be assigned to you.
        </Text>
        <TouchableOpacity
          style={{ marginTop: 24, paddingHorizontal: 24, paddingVertical: 12, backgroundColor: colors.primary, borderRadius: 12 }}
          onPress={() => navigation.goBack()}
        >
          <Text style={{ color: colors.onPrimary, fontWeight: '700' }}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* ── Header ── */}
      <View
        style={{
          paddingTop: 52,
          paddingBottom: 16,
          paddingHorizontal: 20,
          backgroundColor: colors.background,
          borderBottomWidth: 1,
          borderColor: colors.border,
          flexDirection: 'row',
          alignItems: 'center',
        }}
      >
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={{
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: colors.surfaceContainer,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <MaterialIcons name="arrow-back" size={22} color={colors.text} />
        </TouchableOpacity>

        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }} numberOfLines={1}>
            {clientInfo?.fullName ?? clientName ?? 'Client Profile'}
          </Text>
          <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>Athlete Details</Text>
        </View>

        <TouchableOpacity
          onPress={handleRemoveClient}
          disabled={removing}
          style={{
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: '#ff453a22',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {removing ? (
            <ActivityIndicator size="small" color="#ff453a" />
          ) : (
            <MaterialIcons name="person-remove" size={20} color="#ff453a" />
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 20, paddingBottom: 60, gap: 24 }}
        showsVerticalScrollIndicator={false}
      >

        {/* ── Avatar & Quick Info ── */}
        <View
          style={{
            backgroundColor: colors.surfaceContainer,
            borderRadius: 20,
            borderWidth: 1,
            borderColor: colors.border,
            padding: 20,
            alignItems: 'center',
            gap: 12,
          }}
        >
          {/* Avatar ring */}
          <View
            style={{
              width: 80,
              height: 80,
              borderRadius: 40,
              backgroundColor: colors.primary + '20',
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 2,
              borderColor: colors.primary + '60',
            }}
          >
            <MaterialIcons name="person" size={44} color={colors.primary} />
          </View>

          <View style={{ alignItems: 'center', gap: 4 }}>
            <Text style={{ fontSize: 22, fontWeight: '800', color: colors.text }}>
              {clientInfo?.fullName}
            </Text>
            <Text style={{ fontSize: 14, color: colors.textMuted }}>{clientInfo?.email}</Text>
          </View>

          {/* Bio */}
          {clientInfo?.bio ? (
            <View
              style={{
                backgroundColor: colors.surfaceContainerHigh,
                borderRadius: 10,
                padding: 12,
                width: '100%',
              }}
            >
              <Text style={{ fontSize: 13, color: colors.textMuted, lineHeight: 18, textAlign: 'center', fontStyle: 'italic' }}>
                "{clientInfo.bio}"
              </Text>
            </View>
          ) : null}

          {/* Date chips */}
          <View style={{ flexDirection: 'row', gap: 12, width: '100%', marginTop: 4 }}>
            <View
              style={{
                flex: 1,
                backgroundColor: colors.surfaceContainerHigh,
                borderRadius: 10,
                padding: 10,
                alignItems: 'center',
              }}
            >
              <MaterialIcons name="event" size={16} color={colors.primary} />
              <Text style={{ fontSize: 10, color: colors.textMuted, marginTop: 4, textAlign: 'center' }}>
                Joined App
              </Text>
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text, marginTop: 2, textAlign: 'center' }}>
                {formatDate(clientInfo?.createdAt)}
              </Text>
            </View>
            <View
              style={{
                flex: 1,
                backgroundColor: colors.primary + '15',
                borderRadius: 10,
                borderWidth: 1,
                borderColor: colors.primary + '40',
                padding: 10,
                alignItems: 'center',
              }}
            >
              <MaterialIcons name="handshake" size={16} color={colors.primary} />
              <Text style={{ fontSize: 10, color: colors.textMuted, marginTop: 4, textAlign: 'center' }}>
                Trainee Since
              </Text>
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary, marginTop: 2, textAlign: 'center' }}>
                {formatDate(clientInfo?.becameTraineeAt)}
              </Text>
            </View>
          </View>
        </View>

        {/* ── Quick Action Buttons ── */}
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <TouchableOpacity
            style={{
              flex: 1,
              height: 48,
              backgroundColor: colors.primary,
              borderRadius: 14,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
            onPress={() =>
              navigation.navigate('ActiveChat' as any, {
                conversationId: clientId,
                isGroup: false,
                title: clientInfo?.fullName ?? 'Client',
              })
            }
          >
            <MaterialIcons name="chat" size={18} color={colors.onPrimary} />
            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.onPrimary }}>Message</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={{
              flex: 1,
              height: 48,
              backgroundColor: colors.surfaceContainerHigh,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: colors.border,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
            onPress={() =>
              navigation.navigate('WorkoutBuilder' as any, {
                defaultDate: undefined,
                addedExercises: undefined,
                planId: undefined,
                clientId,
              })
            }
          >
            <MaterialIcons name="add-circle-outline" size={18} color={colors.text} />
            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>Assign Workout</Text>
          </TouchableOpacity>
        </View>

        {/* ── Biometrics Stats ── */}
        <View>
          <SectionHeader title="Biometrics" />
          {latestBio ? (
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <StatPill
                label={`Weight (${clientInfo?.weightUnit ?? 'KG'})`}
                value={`${latestBio.weight}`}
                icon="monitor-weight"
                color={colors.primary}
              />
              {latestBio.height ? (
                <StatPill
                  label={`Height (${clientInfo?.lengthUnit ?? 'CM'})`}
                  value={`${latestBio.height}`}
                  icon="height"
                  color="#4ecca3"
                />
              ) : null}
              {weightChange !== null ? (
                <StatPill
                  label="Net Change"
                  value={`${Number(weightChange) > 0 ? '+' : ''}${weightChange}`}
                  icon={Number(weightChange) >= 0 ? 'trending-up' : 'trending-down'}
                  color={Number(weightChange) >= 0 ? '#ff6b6b' : '#4ecca3'}
                />
              ) : null}
            </View>
          ) : (
            <View
              style={{
                backgroundColor: colors.surfaceContainer,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: colors.border,
                padding: 20,
                alignItems: 'center',
              }}
            >
              <MaterialIcons name="monitor-weight" size={32} color={colors.textMuted} />
              <Text style={{ color: colors.textMuted, marginTop: 8, fontSize: 13 }}>
                No biometric data logged yet
              </Text>
            </View>
          )}

          {/* Weight history summary */}
          {biometrics.length > 1 && (
            <View
              style={{
                marginTop: 12,
                backgroundColor: colors.surfaceContainer,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: colors.border,
                padding: 14,
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.8 }}>
                Weight History ({biometrics.length} entries)
              </Text>
              {biometrics.slice(-5).reverse().map((b: any, idx: number) => (
                <View
                  key={b.id ?? idx}
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    paddingVertical: 6,
                    borderBottomWidth: idx < Math.min(biometrics.length, 5) - 1 ? 1 : 0,
                    borderColor: colors.border,
                  }}
                >
                  <Text style={{ fontSize: 13, color: colors.textMuted }}>{formatShortDate(b.loggedAt)}</Text>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
                    {b.weight} {clientInfo?.weightUnit ?? 'kg'}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* ── Analytics Summary ── */}
        <View>
          <SectionHeader title="Training Overview" />
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <StatPill
              label="Sessions Done"
              value={`${completedWorkouts.length}`}
              icon="fitness-center"
              color={colors.primary}
            />
            <StatPill
              label="Upcoming"
              value={`${futureWorkouts.length}`}
              icon="event"
              color="#4ecca3"
            />
            <StatPill
              label="Total Volume"
              value={
                completedWorkouts.length > 0
                  ? `${completedWorkouts.reduce((acc: number, s: any) => acc + (s.totalVolume ?? 0), 0).toFixed(0)}`
                  : '0'
              }
              icon="bar-chart"
              color={isDark ? '#ffb869' : '#B06B00'}
            />
          </View>
        </View>

        {/* ── Upcoming Workouts ── */}
        <View>
          <SectionHeader title="Upcoming Workouts" count={futureWorkouts.length} />
          {futureWorkouts.length === 0 ? (
            <View
              style={{
                backgroundColor: colors.surfaceContainer,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: colors.border,
                padding: 20,
                alignItems: 'center',
              }}
            >
              <MaterialIcons name="event-available" size={32} color={colors.textMuted} />
              <Text style={{ color: colors.textMuted, marginTop: 8, fontSize: 13 }}>
                No upcoming workouts scheduled
              </Text>
            </View>
          ) : (
            futureWorkouts.map((w: any) => (
              <WorkoutRow
                key={w.planId}
                planId={w.planId}
                title={w.title}
                dateLabel={w.scheduledDate ? formatShortDate(w.scheduledDate) : 'No date set'}
                subLabel={w.exerciseCount > 0 ? `${w.exerciseCount} exercise${w.exerciseCount !== 1 ? 's' : ''}` : undefined}
                iconName="event"
                accent="#4ecca3"
                onPress={navigateToWorkout}
              />
            ))
          )}
        </View>

        {/* ── Completed Workouts ── */}
        <View>
          <SectionHeader title="Completed Sessions" count={completedWorkouts.length} />
          {completedWorkouts.length === 0 ? (
            <View
              style={{
                backgroundColor: colors.surfaceContainer,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: colors.border,
                padding: 20,
                alignItems: 'center',
              }}
            >
              <MaterialIcons name="history" size={32} color={colors.textMuted} />
              <Text style={{ color: colors.textMuted, marginTop: 8, fontSize: 13 }}>
                No completed sessions yet
              </Text>
            </View>
          ) : (
            completedWorkouts.slice().reverse().map((s: any) => (
              <WorkoutRow
                key={s.planId}
                planId={s.planId}
                title={s.title}
                dateLabel={`Completed ${formatShortDate(s.completedAt)}`}
                subLabel={s.totalVolume ? `${s.totalVolume.toFixed(0)} kg total volume` : undefined}
                iconName="check-circle"
                accent={colors.primary}
                onPress={navigateToWorkout}
              />
            ))
          )}
        </View>

        {/* ── Remove Client Button (bottom alternative) ── */}
        <TouchableOpacity
          onPress={handleRemoveClient}
          disabled={removing}
          style={{
            height: 52,
            borderRadius: 14,
            borderWidth: 1.5,
            borderColor: '#ff453a',
            backgroundColor: '#ff453a15',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            marginTop: 8,
          }}
        >
          {removing ? (
            <ActivityIndicator size="small" color="#ff453a" />
          ) : (
            <>
              <MaterialIcons name="person-remove" size={20} color="#ff453a" />
              <Text style={{ fontSize: 15, fontWeight: '700', color: '#ff453a' }}>Remove as Client</Text>
            </>
          )}
        </TouchableOpacity>

      </ScrollView>
    </View>
  );
}
