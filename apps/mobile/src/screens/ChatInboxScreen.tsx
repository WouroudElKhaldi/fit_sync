import React, { useState, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, Image, Modal, Alert } from 'react-native';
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

export default function ChatInboxScreen({ navigation }: Props) {
  const { user } = useAuth();
  const { colors, isDark } = useAppTheme();

  const getInitials = (name?: string) => {
    if (!name) return 'U';
    return name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
  };

  const [conversations, setConversations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Social Modal States
  const [isSocialModalVisible, setSocialModalVisible] = useState(false);
  const [socialTab, setSocialTab] = useState<'discover' | 'newGroup' | 'requests'>('discover');
  const [searchQuery, setSearchQuery] = useState('');
  const [discoveryUsers, setDiscoveryUsers] = useState<any[]>([]);
  const [newGroupName, setNewGroupName] = useState('');
  const [selectedGroupMembers, setSelectedGroupMembers] = useState<string[]>([]);
  const [pendingRequests, setPendingRequests] = useState<any[]>([]);
  const [pendingGroupInvites, setPendingGroupInvites] = useState<any[]>([]);
  const [contactsList, setContactsList] = useState<any[]>([]);

  const isTrainer = user?.role === 'TRAINER';

  const loadInbox = async () => {
    if (!user) return;
    try {
      setLoading(true);
      // Fetch candidates (connected users) and active conversations
      const [candidates, activeConvs] = await Promise.all([
        apiService.get(`/messages/candidates/${user.id}`),
        apiService.get(`/messages/conversations/${user.id}`)
      ]);
      setContactsList(candidates || []);
      
      // Merge them. Show all candidates, and use activeConvs for last message info
      const convMap = new Map();
      
      (candidates || []).forEach((c: any) => {
        convMap.set(c.id, {
          ...c,
          isGroup: false,
          otherUser: c,
          lastMessage: 'No messages yet',
          lastMessageTime: '',
          unreadCount: 0,
        });
      });

      (activeConvs || []).forEach((conv: any) => {
        const key = conv.isGroup ? conv.id : conv.id;
        if (convMap.has(key)) {
          // update existing
          const existing = convMap.get(key);
          existing.lastMessage = conv.lastMessage;
          existing.lastMessageTime = conv.lastMessageTime;
          existing.unreadCount = conv.unreadCount;
          existing.createdById = conv.createdById;
        } else {
          convMap.set(key, conv);
        }
      });

      // Convert back to array
      setConversations(Array.from(convMap.values()));
    } catch (err) {
      console.error('Failed to load inbox data', err);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadInbox();
    }, [user])
  );

  const fetchDiscovery = async (query = '') => {
    if (!user) return;
    try {
      const res = await apiService.get(`/messages/connections/discovery/${user.id}?search=${query}`);
      setDiscoveryUsers(res || []);
    } catch (err) {
      console.error('Failed to fetch discovery users', err);
    }
  };

  const fetchPendingRequests = async () => {
    if (!user) return;
    try {
      const [connectionsRes, groupsRes] = await Promise.all([
        apiService.get(`/messages/connections/pending/${user.id}`),
        apiService.get(`/messages/invitations/${user.id}`)
      ]);
      setPendingRequests(connectionsRes || []);
      setPendingGroupInvites(groupsRes || []);
    } catch (err) {
      console.error('Failed to fetch pending requests', err);
    }
  };

  const handleSendConnectionRequest = async (trainerId: string) => {
    if (!user) return;
    try {
      await apiService.post('/messages/connections/request', {
        requesterId: user.id,
        addresseeId: trainerId
      });
      Alert.alert('Success', 'Friend request sent!');
      fetchDiscovery(searchQuery);
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'Failed to send connection request.');
    }
  };

  const handleRespondToRequest = async (connectionId: string, status: 'ACCEPTED' | 'REJECTED') => {
    if (!user) return;
    try {
      await apiService.patch(`/messages/connections/${connectionId}/respond`, {
        userId: user.id,
        status
      });
      Alert.alert('Success', `Request ${status.toLowerCase()}!`);
      fetchPendingRequests();
      loadInbox();
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'Failed to respond to request.');
    }
  };

  const handleRespondToGroupInvitation = async (membershipId: string, status: 'ACCEPTED' | 'REJECTED') => {
    if (!user) return;
    try {
      await apiService.patch(`/messages/invitations/${membershipId}/respond`, {
        userId: user.id,
        status
      });
      Alert.alert('Success', `Invitation ${status.toLowerCase()}!`);
      fetchPendingRequests();
      loadInbox();
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'Failed to respond to group invitation.');
    }
  };

  const handleCreateGroup = async () => {
    if (!user || !newGroupName.trim()) return;
    try {
      const group = await apiService.post('/messages/groups', {
        name: newGroupName,
        creatorId: user.id
      });
      
      // Invite selected members
      await Promise.all(
        selectedGroupMembers.map(memberId => 
          apiService.post(`/messages/groups/${group.id}/invite`, {
            inviteeId: memberId,
            inviterId: user.id
          })
        )
      );
      
      setSocialModalVisible(false);
      setNewGroupName('');
      setSelectedGroupMembers([]);
      loadInbox();
      
      // Navigate straight to the new group
      navigation.navigate('ActiveChat' as any, { 
        conversationId: group.id,
        isGroup: true,
        title: group.name,
        createdById: group.createdById || user.id
      });
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'Failed to create group.');
    }
  };

  const recentConversations = conversations.filter((conv: any) => 
    conv.isGroup || (conv.lastMessage && conv.lastMessage !== 'No messages yet')
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <AppHeader />

      <ScrollView style={{ flex: 1, paddingHorizontal: 20 }} contentContainerStyle={{ gap: 24, paddingBottom: 96, paddingTop: 16 }}>
        {/* Header Section */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 8 }}>
          <View style={{ flex: 1, marginRight: 16 }}>
            <Text style={{ fontSize: 24, fontWeight: '700', color: colors.text }}>Messages</Text>
            <Text style={{ fontSize: 14, color: colors.textMuted, marginTop: 8 }}>
              {isTrainer ? 'Connect with your clients and community.' : 'Connect with your trainers and community.'}
            </Text>
          </View>
          <TouchableOpacity 
            onPress={() => {
              setSocialModalVisible(true);
              fetchDiscovery('');
              fetchPendingRequests();
            }}
            style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}
          >
            <MaterialIcons name="edit" size={24} color={colors.primary} />
          </TouchableOpacity>
        </View>

        {/* Search Bar */}
        <View style={{ flexDirection: 'row', alignItems: 'center', width: '100%', height: 56, borderRadius: 12, backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 16 }}>
          <MaterialIcons name="search" size={24} color={colors.textMuted} />
          <TextInput 
            style={{ flex: 1, fontSize: 15, color: colors.text, paddingLeft: 12 }}
            placeholder="Search conversations..."
            placeholderTextColor={colors.textMuted}
          />
        </View>

        {/* Active Trainers/Clients */}
        <View style={{ flexDirection: 'column', gap: 12 }}>
          <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8 }}>
            {isTrainer ? 'ONLINE CLIENTS' : 'ONLINE TRAINERS'}
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 16 }}>
            {conversations.filter(c => isTrainer ? c.role === 'USER' : c.role === 'TRAINER').length > 0 ? (
              conversations.filter(c => isTrainer ? c.role === 'USER' : c.role === 'TRAINER').map((item: any, idx: number) => (
                <TouchableOpacity 
                  key={idx} 
                  style={{ alignItems: 'center', gap: 8 }}
                  onPress={() => navigation.navigate('ActiveChat' as any, { 
                    conversationId: item.id,
                    isGroup: false,
                    title: item.fullName || item.name
                  })}
                >
                  <View style={{ width: 64, height: 64, borderRadius: 32, borderWidth: 2, borderColor: item.isOnline ? colors.primary : 'transparent', padding: 2, position: 'relative' }}>
                    <View style={{ width: '100%', height: '100%', borderRadius: 28, backgroundColor: colors.primary + '15', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                      <Text style={{ color: colors.primary, fontSize: 16, fontWeight: 'bold' }}>
                        {getInitials(item.fullName || item.name)}
                      </Text>
                    </View>
                    {item.isOnline && (
                      <View style={{ position: 'absolute', bottom: 0, right: 0, width: 16, height: 16, backgroundColor: '#52b788', borderRadius: 8, borderWidth: 2, borderColor: colors.background }} />
                    )}
                  </View>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: colors.text }}>
                    {item.fullName ? item.fullName.split(' ')[0] : item.name.split(' ')[0]}
                  </Text>
                </TouchableOpacity>
              ))
            ) : (
              <Text style={{ color: colors.textMuted, fontSize: 14 }}>
                {isTrainer ? 'No clients connected yet.' : 'No trainers connected yet.'}
              </Text>
            )}
          </ScrollView>
        </View>

        {/* Chat List */}
        <View style={{ flexDirection: 'column', gap: 12 }}>
          <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 16 }}>RECENT CONVERSATIONS</Text>
          
          {recentConversations.map((conv: any, idx: number) => {
            const isGroup = conv.isGroup;
            const title = conv.name || conv.fullName || (isGroup ? 'Group Chat' : conv.otherUser?.fullName);
            const lastMessage = conv.lastMessage;
            const lastMessageTime = conv.lastMessageTime;
            
            return (
              <TouchableOpacity 
                key={idx}
                style={{ backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 16 }}
                onPress={() => navigation.navigate('ActiveChat' as any, { 
                  conversationId: conv.id,
                  isGroup,
                  title,
                  createdById: conv.createdById
                })}
                onLongPress={() => {
                  Alert.alert(
                    'Clear Conversation',
                    `Are you sure you want to clear the conversation history with ${title}? This will hide all past messages.`,
                    [
                      { text: 'Cancel', style: 'cancel' },
                      { 
                        text: 'Clear Chat', 
                        style: 'destructive',
                        onPress: async () => {
                          if (!user) return;
                          try {
                            await apiService.post('/messages/clear', {
                              userId: user.id,
                              otherUserId: isGroup ? undefined : conv.id,
                              groupId: isGroup ? conv.id : undefined,
                            });
                            Alert.alert('Success', 'Conversation history cleared.');
                            loadInbox();
                          } catch (err: any) {
                            console.error(err);
                            Alert.alert('Error', err.message || 'Failed to clear chat.');
                          }
                        }
                      }
                    ]
                  );
                }}
              >
                <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: colors.surfaceContainerHigh, alignItems: 'center', justifyContent: 'center' }}>
                   <MaterialIcons name={isGroup ? 'group' : 'person'} size={28} color={colors.textMuted} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 4 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>{title}</Text>
                      {!isGroup && conv.otherUser?.role === 'TRAINER' && (
                        <View style={{ marginLeft: 8, backgroundColor: colors.primary + '15', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 }}>
                          <Text style={{ fontSize: 9, fontWeight: '700', color: colors.primary, textTransform: 'uppercase' }}>TRAINER</Text>
                        </View>
                      )}
                      {!isGroup && isTrainer && conv.otherUser?.role === 'USER' && (
                        <View style={{ marginLeft: 8, backgroundColor: 'rgba(82, 183, 136, 0.15)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 }}>
                          <Text style={{ fontSize: 9, fontWeight: '700', color: '#52b788', textTransform: 'uppercase' }}>CLIENT</Text>
                        </View>
                      )}
                    </View>
                    {lastMessageTime ? (
                      <Text style={{ fontSize: 10, fontWeight: '700', color: colors.primary }}>
                        {lastMessageTime}
                      </Text>
                    ) : null}
                  </View>
                  <Text style={{ fontSize: 14, color: colors.textMuted }} numberOfLines={1}>
                    {lastMessage}
                  </Text>
                </View>
                {conv.unreadCount > 0 && (
                  <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: colors.primary }} />
                )}
              </TouchableOpacity>
            );
          })}
          
          {!loading && recentConversations.length === 0 && (
            <Text style={{ color: colors.textMuted, textAlign: 'center', paddingVertical: 16 }}>No recent conversations.</Text>
          )}
        </View>
      </ScrollView>

      {/* Social and Group Management Modal */}
      <Modal
        visible={isSocialModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setSocialModalVisible(false)}
      >
        <View style={{ flex: 1, backgroundColor: isDark ? 'rgba(9, 20, 33, 0.95)' : 'rgba(244, 245, 247, 0.95)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: colors.surfaceContainer, borderTopWidth: 1, borderTopColor: colors.border, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, height: '80%' }}>
            {/* Header */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
              <Text style={{ fontSize: 20, fontWeight: '700', color: colors.text }}>Community & Groups</Text>
              <TouchableOpacity onPress={() => setSocialModalVisible(false)}>
                <MaterialIcons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>

            {/* Tab selector */}
            <View style={{ flexDirection: 'row', backgroundColor: colors.surfaceContainerHigh, borderWidth: 1, borderColor: colors.border, padding: 4, borderRadius: 12, marginBottom: 24 }}>
              {([
                { id: 'discover', label: 'Find Trainers' },
                { id: 'newGroup', label: 'New Group' },
                { id: 'requests', label: `Requests (${pendingRequests.length + pendingGroupInvites.length})` }
              ] as const).map((tab) => (
                <TouchableOpacity
                  key={tab.id}
                  onPress={() => setSocialTab(tab.id)}
                  style={{
                    flex: 1,
                    paddingVertical: 10,
                    borderRadius: 8,
                    alignItems: 'center',
                    backgroundColor: socialTab === tab.id ? colors.primary + '20' : 'transparent',
                    borderWidth: 1,
                    borderColor: socialTab === tab.id ? colors.primary + '40' : 'transparent'
                  }}
                >
                  <Text style={{ fontSize: 11, fontWeight: '700', textTransform: 'uppercase', color: socialTab === tab.id ? colors.primary : colors.textMuted }}>
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Tab contents */}
            {socialTab === 'discover' && (
              <View style={{ flex: 1 }}>
                {/* Search Bar */}
                <View style={{ flexDirection: 'row', alignItems: 'center', width: '100%', height: 48, borderRadius: 12, backgroundColor: colors.surfaceContainerHigh, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 16, marginBottom: 16 }}>
                  <MaterialIcons name="search" size={20} color={colors.textMuted} />
                  <TextInput 
                    style={{ flex: 1, fontSize: 13, color: colors.text, paddingLeft: 8 }}
                    placeholder="Search by name or username..."
                    placeholderTextColor={colors.textMuted}
                    value={searchQuery}
                    onChangeText={(val) => {
                      setSearchQuery(val);
                      fetchDiscovery(val);
                    }}
                  />
                </View>

                <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 12 }}>
                  {discoveryUsers.map((item: any) => (
                    <View key={item.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.surfaceContainerHigh, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 12 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' }}>
                          <MaterialIcons name={item.role === 'ADMIN' ? 'admin-panel-settings' : 'person'} size={20} color={colors.textMuted} />
                        </View>
                        <View>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>{item.fullName}</Text>
                            {item.role === 'ADMIN' && (
                              <View style={{ backgroundColor: 'rgba(82, 183, 136, 0.15)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 }}>
                                <Text style={{ fontSize: 9, fontWeight: '700', color: '#52b788' }}>Admin</Text>
                              </View>
                            )}
                          </View>
                          <Text style={{ fontSize: 10, color: colors.textMuted }}>@{item.username}</Text>
                        </View>
                      </View>
                      
                      {item.connectionStatus === 'CONNECTED' ? (
                        <View style={{ backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 }}>
                          <Text style={{ fontSize: 10, fontWeight: '700', color: colors.textMuted }}>Connected</Text>
                        </View>
                      ) : item.connectionStatus === 'PENDING_SENT' ? (
                        <View style={{ backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 }}>
                          <Text style={{ fontSize: 10, fontWeight: '700', color: colors.primary }}>Pending</Text>
                        </View>
                      ) : item.connectionStatus === 'PENDING_RECEIVED' ? (
                        <TouchableOpacity
                          onPress={() => handleRespondToRequest(item.connectionId, 'ACCEPTED')}
                          style={{ backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 }}
                        >
                          <Text style={{ fontSize: 10, fontWeight: '900', color: colors.onPrimary }}>Accept</Text>
                        </TouchableOpacity>
                      ) : (
                        <TouchableOpacity
                          onPress={() => handleSendConnectionRequest(item.id)}
                          style={{ backgroundColor: colors.primary + '15', borderWidth: 1, borderColor: colors.primary + '30', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 }}
                        >
                          <Text style={{ fontSize: 10, fontWeight: '700', color: colors.primary }}>Connect</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  ))}
                  {discoveryUsers.length === 0 && (
                    <Text style={{ textAlign: 'center', fontSize: 13, color: colors.textMuted, paddingVertical: 32 }}>No other trainers found.</Text>
                  )}
                </ScrollView>
              </View>
            )}

            {socialTab === 'newGroup' && (
              <View style={{ flex: 1 }}>
                {/* Group Name */}
                <TextInput 
                  style={{ width: '100%', height: 48, backgroundColor: colors.surfaceContainerHigh, color: colors.text, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 16, marginBottom: 16, fontSize: 13 }}
                  placeholder="Group Name"
                  placeholderTextColor={colors.textMuted}
                  value={newGroupName}
                  onChangeText={setNewGroupName}
                />

                <Text style={{ fontSize: 10, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 }}>Select Members</Text>
                <ScrollView style={{ flex: 1, marginBottom: 16 }} contentContainerStyle={{ gap: 8 }}>
                  {contactsList.map((item: any) => {
                    const isSelected = selectedGroupMembers.includes(item.id);
                    return (
                      <TouchableOpacity 
                        key={item.id}
                        onPress={() => {
                          if (isSelected) {
                            setSelectedGroupMembers(selectedGroupMembers.filter(id => id !== item.id));
                          } else {
                            setSelectedGroupMembers([...selectedGroupMembers, item.id]);
                          }
                        }}
                        style={{ 
                          flexDirection: 'row', 
                          justifyContent: 'space-between', 
                          alignItems: 'center', 
                          backgroundColor: colors.surfaceContainerHigh, 
                          borderWidth: 1, 
                          borderColor: isSelected ? colors.primary + '50' : colors.border, 
                          borderRadius: 12, 
                          padding: 12 
                        }}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                          <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' }}>
                            <MaterialIcons name="person" size={16} color={colors.textMuted} />
                          </View>
                          <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>{item.fullName || item.name}</Text>
                        </View>
                        <MaterialIcons 
                          name={isSelected ? 'check-box' : 'check-box-outline-blank'} 
                          size={20} 
                          color={isSelected ? colors.primary : colors.textMuted} 
                        />
                      </TouchableOpacity>
                    );
                  })}
                  {contactsList.length === 0 && (
                    <Text style={{ textAlign: 'center', fontSize: 13, color: colors.textMuted, paddingVertical: 32 }}>No contacts available to add.</Text>
                  )}
                </ScrollView>

                <TouchableOpacity
                  onPress={handleCreateGroup}
                  disabled={!newGroupName.trim()}
                  style={{ width: '100%', paddingVertical: 14, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: newGroupName.trim() ? colors.primary : colors.surfaceContainerHigh }}
                >
                  <Text style={{ fontSize: 13, fontWeight: '900', color: newGroupName.trim() ? colors.onPrimary : colors.textMuted }}>Create Group ({selectedGroupMembers.length} selected)</Text>
                </TouchableOpacity>
              </View>
            )}

            {socialTab === 'requests' && (
              <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 12 }}>
                {/* Friend Requests */}
                <Text style={{ fontSize: 10, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 }}>Friend Requests ({pendingRequests.length})</Text>
                {pendingRequests.map((item: any) => (
                  <View key={item.id} style={{ backgroundColor: colors.surfaceContainerHigh, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 16, marginBottom: 8 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' }}>
                        <MaterialIcons name="person" size={20} color={colors.textMuted} />
                      </View>
                      <View>
                        <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>{item.requester?.fullName}</Text>
                        <Text style={{ fontSize: 10, color: colors.textMuted }}>@{item.requester?.username}</Text>
                      </View>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TouchableOpacity
                        onPress={() => handleRespondToRequest(item.id, 'ACCEPTED')}
                        style={{ flex: 1, backgroundColor: colors.primary, paddingVertical: 8, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: '900', color: colors.onPrimary }}>Accept</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => handleRespondToRequest(item.id, 'REJECTED')}
                        style={{ flex: 1, backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, paddingVertical: 8, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: '700', color: colors.text }}>Decline</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
                {pendingRequests.length === 0 && (
                  <Text style={{ fontSize: 13, color: colors.textMuted, paddingVertical: 8, marginBottom: 16 }}>No pending friend requests.</Text>
                )}

                {/* Group Invitations */}
                <Text style={{ fontSize: 10, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4, marginTop: 8 }}>Group Invitations ({pendingGroupInvites.length})</Text>
                {pendingGroupInvites.map((item: any) => (
                  <View key={item.id} style={{ backgroundColor: colors.surfaceContainerHigh, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 16, marginBottom: 8 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' }}>
                        <MaterialIcons name="group" size={20} color={colors.textMuted} />
                      </View>
                      <View>
                        <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>{item.group?.name}</Text>
                        <Text style={{ fontSize: 10, color: colors.textMuted }}>Invited by {item.group?.createdBy?.fullName}</Text>
                      </View>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TouchableOpacity
                        onPress={() => handleRespondToGroupInvitation(item.id, 'ACCEPTED')}
                        style={{ flex: 1, backgroundColor: colors.primary, paddingVertical: 8, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: '900', color: colors.onPrimary }}>Accept</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => handleRespondToGroupInvitation(item.id, 'REJECTED')}
                        style={{ flex: 1, backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, paddingVertical: 8, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: '700', color: colors.text }}>Decline</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
                {pendingGroupInvites.length === 0 && (
                  <Text style={{ fontSize: 13, color: colors.textMuted, paddingVertical: 8 }}>No pending group invitations.</Text>
                )}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}
