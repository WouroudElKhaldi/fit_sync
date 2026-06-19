import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { apiService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';
import { AppHeader } from '../components/ui/AppHeader';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Notifications'>;
};

export default function NotificationsScreen({ navigation }: Props) {
  const { user } = useAuth();
  const { colors } = useAppTheme();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadNotifications() {
      try {
        if (!user) return;
        const res = await apiService.get(`/notifications/${user.id}`);
        setNotifications(res || []);

        // Mark all as read when viewing
        await apiService.post(`/notifications/${user.id}/read-all`);
        setNotifications(prev => (prev || []).map(n => ({ ...n, isRead: true })));
      } catch (error) {
        console.error('Failed to load notifications:', error);
      } finally {
        setLoading(false);
      }
    }
    loadNotifications();
  }, [user]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <AppHeader title="Notifications" showBack={true} />

      <ScrollView style={{ flex: 1, paddingHorizontal: 20 }} contentContainerStyle={{ paddingBottom: 40, gap: 12, paddingTop: 16 }}>
        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />
        ) : notifications.length === 0 ? (
          <View style={{ backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 32, alignItems: 'center', justifyContent: 'center', marginTop: 40 }}>
            <MaterialIcons name="notifications-off" size={48} color={colors.textMuted} style={{ marginBottom: 16 }} />
            <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text, textAlign: 'center', marginBottom: 8 }}>You're all caught up!</Text>
            <Text style={{ color: colors.textMuted, fontSize: 14, textAlign: 'center' }}>
              There are no new notifications at the moment.
            </Text>
          </View>
        ) : (
          notifications.map((notif: any, index: number) => (
            <TouchableOpacity 
              key={notif.id || index}
              style={{ backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 16, flexDirection: 'row', alignItems: 'flex-start', gap: 16 }}
            >
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primary + '20', alignItems: 'center', justifyContent: 'center' }}>
                <MaterialIcons name="notifications" size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: 4 }}>{notif.title || 'Notification'}</Text>
                <Text style={{ fontSize: 14, color: colors.textMuted }}>{notif.message}</Text>
                {notif.createdAt && (
                  <Text style={{ fontSize: 10, color: colors.textMuted, opacity: 0.7, marginTop: 8 }}>
                    {new Date(notif.createdAt).toLocaleDateString()} {new Date(notif.createdAt).toLocaleTimeString()}
                  </Text>
                )}
              </View>
              {!notif.isRead && (
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary, marginTop: 8 }} />
              )}
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </View>
  );
}

