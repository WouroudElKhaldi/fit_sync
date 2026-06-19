import React, { useState, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Alert, RefreshControl } from 'react-native';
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

export default function MyClientsScreen({ navigation }: Props) {
  const { user } = useAuth();
  const { colors, isDark } = useAppTheme();
  const [clients, setClients] = useState<any[]>([]);
  const [pendingRequests, setPendingRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async (showIndicator = true) => {
    if (!user) return;
    try {
      if (showIndicator) setLoading(true);
      const [clientsRes, pendingRes] = await Promise.all([
        apiService.get(`/trainers/clients?trainerId=${user.id}`),
        apiService.get(`/messages/connections/pending/${user.id}`),
      ]);
      setClients(clientsRes || []);
      setPendingRequests(pendingRes || []);
    } catch (err) {
      console.error('Failed to load trainer client data', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const handleRefresh = () => {
    setRefreshing(true);
    loadData(false);
  };

  const handleRespond = async (connectionId: string, status: 'ACCEPTED' | 'REJECTED') => {
    if (!user) return;
    try {
      await apiService.patch(`/messages/connections/${connectionId}/respond`, {
        userId: user.id,
        status,
      });
      Alert.alert(
        'Success',
        status === 'ACCEPTED' ? 'Client request approved!' : 'Client request declined.'
      );
      loadData(false);
    } catch (err) {
      console.error('Failed to respond to hire request', err);
      Alert.alert('Error', 'Failed to update request status.');
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <AppHeader />

      <ScrollView
        style={{ flex: 1, paddingHorizontal: 20 }}
        contentContainerStyle={{ gap: 24, paddingBottom: 96, paddingTop: 16 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} />
        }
      >
        {/* Screen Header */}
        <View style={{ marginTop: 8 }}>
          <Text style={{ fontSize: 24, fontWeight: '700', color: colors.text }}>Client Manager</Text>
          <Text style={{ fontSize: 14, color: colors.textMuted, marginTop: 8 }}>
            Review hiring requests and oversee your active athletes.
          </Text>
        </View>

        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />
        ) : (
          <>
            {/* Pending Hiring Requests */}
            {pendingRequests.length > 0 && (
              <View style={{ flexDirection: 'column', gap: 12 }}>
                <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8 }}>
                  PENDING HIRE REQUESTS ({pendingRequests.length})
                </Text>
                {pendingRequests.map((req: any) => (
                  <View
                    key={req.id}
                    style={{ backgroundColor: colors.surfaceContainer, borderColor: '#B06B00', borderWidth: 1, borderRadius: 16, padding: 20, flexDirection: 'column', gap: 16 }}
                  >
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primary + '20', alignItems: 'center', justifyContent: 'center' }}>
                          <MaterialIcons name="person" size={24} color={colors.primary} />
                        </View>
                        <View>
                          <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
                            {req.requester?.fullName || 'Athlete'}
                          </Text>
                          <Text style={{ fontSize: 13, color: colors.textMuted, marginTop: 2 }}>
                            @{req.requester?.username || 'athlete'}
                          </Text>
                        </View>
                      </View>
                      <View style={{ backgroundColor: '#B06B0020', borderWidth: 1, borderColor: '#B06B0040', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 }}>
                        <Text style={{ fontSize: 9, fontWeight: '700', color: isDark ? '#ffb869' : '#B06B00', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                          New Request
                        </Text>
                      </View>
                    </View>

                    <View style={{ flexDirection: 'row', gap: 12 }}>
                      <TouchableOpacity
                        style={{ flex: 1, height: 44, backgroundColor: colors.primary, borderRadius: 12, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 }}
                        onPress={() => handleRespond(req.id, 'ACCEPTED')}
                      >
                        <MaterialIcons name="check" size={18} color={colors.onPrimary} />
                        <Text style={{ fontSize: 14, fontWeight: '700', color: colors.onPrimary }}>Accept Athlete</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={{ flex: 1, height: 44, backgroundColor: colors.surfaceContainerHigh, borderWidth: 1, borderColor: colors.border, borderRadius: 12, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 }}
                        onPress={() => handleRespond(req.id, 'REJECTED')}
                      >
                        <MaterialIcons name="close" size={18} color="#ffb4ab" />
                        <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>Decline</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>
            )}

            {/* Active Clients Section */}
            <View style={{ flexDirection: 'column', gap: 12 }}>
              <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8 }}>
                ACTIVE ATHLETES ({clients.length})
              </Text>
              {clients.length === 0 ? (
                <View style={{ backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 32, alignItems: 'center', justifyContent: 'center', minHeight: 160 }}>
                  <MaterialIcons name="people-outline" size={48} color={colors.textMuted} style={{ marginBottom: 16 }} />
                  <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text, textAlign: 'center', marginBottom: 8 }}>No Active Clients</Text>
                  <Text style={{ color: colors.textMuted, fontSize: 14, textAlign: 'center', maxWidth: 280 }}>
                    Once athletes hire you, they will appear here to manage.
                  </Text>
                </View>
              ) : (
                clients.map((client: any) => (
                  <TouchableOpacity
                    key={client.id}
                    activeOpacity={0.85}
                    onPress={() =>
                      navigation.navigate('ClientDetails' as any, {
                        clientId: client.id,
                        clientName: client.fullName,
                      })
                    }
                    style={{ backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, paddingRight: 8 }}>
                      <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary + '20', alignItems: 'center', justifyContent: 'center' }}>
                        <MaterialIcons name="person" size={28} color={colors.primary} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }} numberOfLines={1}>
                          {client.fullName}
                        </Text>
                        <Text style={{ fontSize: 13, color: colors.textMuted, marginTop: 2 }} numberOfLines={1}>
                          {client.email}
                        </Text>
                        <Text style={{ fontSize: 10, color: colors.textMuted, opacity: 0.7, marginTop: 4 }}>
                          Joined: {new Date(client.createdAt).toLocaleDateString()}
                        </Text>
                      </View>
                    </View>

                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      {/* View Details button */}
                      <View style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: colors.surfaceContainerHigh, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}>
                        <MaterialIcons name="chevron-right" size={22} color={colors.textMuted} />
                      </View>
                      {/* Chat button — stops propagation so it doesn't navigate to details */}
                      <TouchableOpacity
                        style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: colors.primary + '15', borderWidth: 1, borderColor: colors.primary + '30', alignItems: 'center', justifyContent: 'center' }}
                        onPress={(e) => {
                          e.stopPropagation();
                          navigation.navigate('ActiveChat' as any, {
                            conversationId: client.id,
                            isGroup: false,
                            title: client.fullName,
                          });
                        }}
                      >
                        <MaterialIcons name="chat" size={18} color={colors.primary} />
                      </TouchableOpacity>
                    </View>
                  </TouchableOpacity>
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}
