import React, { useState, useEffect, useRef } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, KeyboardAvoidingView, Platform, Modal, Alert } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { RouteProp } from '@react-navigation/native';
import { apiService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../context/ThemeContext';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'ActiveChat'>;
  route: RouteProp<RootStackParamList, 'ActiveChat'>;
};

export default function ActiveChatScreen({ navigation, route }: Props) {
  const { conversationId, isGroup, title, createdById } = (route.params as any) || {};
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState<any[]>([]);
  const { user } = useAuth();
  const { colors, isDark } = useAppTheme();
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  // Options & Modals States
  const [isMenuVisible, setIsMenuVisible] = useState(false);
  const [isRenameModalVisible, setIsRenameModalVisible] = useState(false);
  const [isInviteModalVisible, setIsInviteModalVisible] = useState(false);
  
  const [chatTitle, setChatTitle] = useState(title || 'Chat');
  const [newGroupName, setNewGroupName] = useState('');
  const [candidates, setCandidates] = useState<any[]>([]);

  const loadMessages = async () => {
    if (!user || !conversationId) return;
    try {
      let data;
      if (isGroup) {
        data = await apiService.get(`/messages/conversation/${user.id}/group/${conversationId}`);
      } else {
        data = await apiService.get(`/messages/conversation/${user.id}?with=${conversationId}`);
      }
      setMessages(data || []);
      // Auto-scroll after a short delay
      setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 100);
    } catch (err) {
      console.error('Failed to load messages', err);
    }
  };

  useEffect(() => {
    loadMessages();
    
    // In a real app, you'd use websockets or polling here
    const interval = setInterval(loadMessages, 5000);
    return () => clearInterval(interval);
  }, [user, conversationId]);

  const handleSendMessage = async () => {
    if (!message.trim() || !user || !conversationId) return;
    try {
      await apiService.post(`/messages/send/${user.id}`, {
        receiverId: isGroup ? undefined : conversationId,
        groupId: isGroup ? conversationId : undefined,
        content: message
      });
      setMessage('');
      loadMessages();
    } catch (err: any) {
      console.error('Failed to send message', err);
      Alert.alert('Error', err.message || 'Failed to send message.');
    }
  };

  const handleBlockUser = async () => {
    if (!user || !conversationId) return;
    try {
      await apiService.post(`/messages/block/${conversationId}`, { blockerId: user.id });
      setIsMenuVisible(false);
      Alert.alert('Success', 'User blocked.');
      navigation.goBack();
    } catch (err: any) {
      console.error(err);
      Alert.alert('Error', err.message || 'Failed to block user.');
    }
  };

  const handleRenameGroup = async () => {
    if (!user || !conversationId || !newGroupName.trim()) return;
    try {
      await apiService.patch(`/messages/groups/${conversationId}`, {
        name: newGroupName,
        requesterId: user.id
      });
      setChatTitle(newGroupName);
      setIsRenameModalVisible(false);
      setIsMenuVisible(false);
      Alert.alert('Success', 'Group renamed.');
    } catch (err: any) {
      console.error(err);
      Alert.alert('Error', err.message || 'Failed to rename group. Only the creator can rename.');
    }
  };

  const handleDeleteGroup = async () => {
    if (!user || !conversationId) return;
    try {
      await apiService.delete(`/messages/groups/${conversationId}`, {
        requesterId: user.id
      });
      setIsMenuVisible(false);
      Alert.alert('Success', 'Group deleted.');
      navigation.goBack();
    } catch (err: any) {
      console.error(err);
      Alert.alert('Error', err.message || 'Failed to delete group. Only the creator can delete.');
    }
  };

  const loadInviteCandidates = async () => {
    if (!user) return;
    try {
      const data = await apiService.get(`/messages/candidates/${user.id}`);
      setCandidates(data || []);
      setIsInviteModalVisible(true);
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'Failed to load contacts.');
    }
  };

  const handleInviteMember = async (memberId: string) => {
    if (!user || !conversationId) return;
    try {
      await apiService.post(`/messages/groups/${conversationId}/invite`, {
        inviteeId: memberId,
        inviterId: user.id
      });
      setIsInviteModalVisible(false);
      setIsMenuVisible(false);
      Alert.alert('Success', 'Member invited to group.');
    } catch (err: any) {
      console.error(err);
      Alert.alert('Error', err.message || 'Failed to invite member.');
    }
  };

  return (
    <KeyboardAvoidingView 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      {/* Top App Bar */}
      <View style={{ width: '100%', backgroundColor: colors.surfaceContainer, borderBottomWidth: 1, borderBottomColor: colors.border, paddingTop: 48, zIndex: 50 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <TouchableOpacity onPress={() => navigation.goBack()}>
              <MaterialIcons name="arrow-back" size={24} color={colors.primary} />
            </TouchableOpacity>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surfaceContainerHigh, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border }}>
                <MaterialIcons name={isGroup ? 'group' : 'person'} size={24} color={colors.textMuted} />
              </View>
              <View>
                <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text }}>{chatTitle}</Text>
                <Text style={{ fontSize: 10, color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5 }}>{isGroup ? 'Group Chat' : 'Direct Chat'}</Text>
              </View>
            </View>
          </View>
          <TouchableOpacity onPress={() => setIsMenuVisible(true)}>
            <MaterialIcons name="more-vert" size={24} color={colors.primary} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView 
        ref={scrollViewRef}
        style={{ flex: 1, paddingHorizontal: 20 }} 
        contentContainerStyle={{ paddingTop: 16, paddingBottom: 24, gap: 16 }}
      >
        {messages.map((msg: any, idx: number) => {
          const isMine = msg.senderId === user?.id;
          return (
            <View key={idx} style={{ flexDirection: 'row', gap: 12, maxWidth: '85%', alignSelf: isMine ? 'flex-end' : 'flex-start' }}>
              {!isMine && (
                <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surfaceContainerHigh, borderWidth: 1, borderColor: colors.border, marginTop: 4, alignItems: 'center', justifyContent: 'center' }}>
                   <MaterialIcons name="person" size={20} color={colors.textMuted} />
                </View>
              )}
              <View style={{ flexDirection: 'column', gap: 4, alignItems: isMine ? 'flex-end' : 'flex-start' }}>
                <View 
                  style={{ 
                    backgroundColor: isMine ? colors.primary : colors.surfaceContainer, 
                    borderWidth: isMine ? 0 : 1,
                    borderColor: colors.border,
                    borderRadius: 16, 
                    borderTopRightRadius: isMine ? 2 : 16,
                    borderTopLeftRadius: isMine ? 16 : 2,
                    paddingHorizontal: 16, 
                    paddingVertical: 12 
                  }}
                >
                  <Text style={{ fontSize: 15, color: isMine ? colors.onPrimary : colors.text }}>
                    {msg.content}
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Text style={{ fontSize: 10, color: colors.textMuted, marginRight: isMine ? 4 : 0, marginLeft: isMine ? 0 : 4 }}>
                    {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </Text>
                  {isMine && <MaterialIcons name="done-all" size={14} color={colors.primary} />}
                </View>
              </View>
            </View>
          );
        })}
      </ScrollView>

      {/* Input Area */}
      <View style={{ backgroundColor: colors.surfaceContainer, borderTopWidth: 1, borderTopColor: colors.border, paddingHorizontal: 20, paddingVertical: 16, paddingBottom: Platform.OS === 'ios' ? 32 : 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <TouchableOpacity style={{ opacity: 0.8 }}>
          <MaterialIcons name="add-circle-outline" size={28} color={colors.textMuted} />
        </TouchableOpacity>
        <View style={{ flex: 1, position: 'relative', justifyContent: 'center' }}>
          <TextInput 
            style={{ width: '100%', height: 48, backgroundColor: colors.surfaceContainerHigh, color: colors.text, borderWidth: 1, borderColor: colors.border, borderRadius: 24, paddingLeft: 16, paddingRight: 48, fontSize: 15 }}
            placeholder="Write a message..."
            placeholderTextColor={colors.textMuted}
            value={message}
            onChangeText={setMessage}
          />
          <TouchableOpacity 
            style={{ position: 'absolute', right: 8, width: 32, height: 32, backgroundColor: colors.primary, borderRadius: 16, alignItems: 'center', justifyContent: 'center' }}
            onPress={handleSendMessage}
          >
            <MaterialIcons name="send" size={16} color={colors.onPrimary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Chat Options Menu Modal */}
      <Modal
        visible={isMenuVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsMenuVisible(false)}
      >
        <TouchableOpacity 
          style={{ flex: 1, backgroundColor: isDark ? 'rgba(9, 20, 33, 0.6)' : 'rgba(0, 0, 0, 0.4)', justifyContent: 'center', alignItems: 'center' }}
          onPress={() => setIsMenuVisible(false)}
          activeOpacity={1}
        >
          <View style={{ width: '80%', backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 20, gap: 16 }}>
            <Text style={{ fontSize: 16, fontWeight: '900', color: colors.text, textAlign: 'center', marginBottom: 8 }}>Chat Settings</Text>

            {isGroup ? (
              <>
                <TouchableOpacity 
                  onPress={() => {
                    setNewGroupName(chatTitle);
                    setIsRenameModalVisible(true);
                  }}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surfaceContainerHigh, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border }}
                >
                  <MaterialIcons name="edit" size={20} color={colors.primary} />
                  <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>Rename Group</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                  onPress={loadInviteCandidates}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surfaceContainerHigh, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border }}
                >
                  <MaterialIcons name="person-add" size={20} color={colors.primary} />
                  <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>Invite Friends</Text>
                </TouchableOpacity>

                {createdById === user?.id && (
                  <TouchableOpacity 
                    onPress={handleDeleteGroup}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: 'rgba(255, 180, 171, 0.15)', borderWidth: 1, borderColor: 'rgba(255, 180, 171, 0.3)', padding: 12, borderRadius: 12 }}
                  >
                    <MaterialIcons name="delete-forever" size={20} color="#ffb4ab" />
                    <Text style={{ fontSize: 14, fontWeight: '700', color: '#ffb4ab' }}>Delete Group Chat</Text>
                  </TouchableOpacity>
                )}
              </>
            ) : (
              <TouchableOpacity 
                onPress={handleBlockUser}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: 'rgba(255, 180, 171, 0.15)', borderWidth: 1, borderColor: 'rgba(255, 180, 171, 0.3)', padding: 12, borderRadius: 12 }}
              >
                <MaterialIcons name="block" size={20} color="#ffb4ab" />
                <Text style={{ fontSize: 14, fontWeight: '700', color: '#ffb4ab' }}>Block Contact</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity 
              onPress={() => setIsMenuVisible(false)}
              style={{ marginTop: 8, paddingVertical: 10, backgroundColor: colors.surfaceContainerHigh, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }}
            >
              <Text style={{ fontSize: 14, fontWeight: '700', color: colors.textMuted }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Rename Group Modal */}
      <Modal
        visible={isRenameModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsRenameModalVisible(false)}
      >
        <View style={{ flex: 1, backgroundColor: isDark ? 'rgba(9, 20, 33, 0.8)' : 'rgba(0, 0, 0, 0.5)', justifyContent: 'center', alignItems: 'center' }}>
          <View style={{ width: '85%', backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 24, gap: 16 }}>
            <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text }}>Rename Group</Text>
            <TextInput 
              style={{ width: '100%', height: 48, backgroundColor: colors.surfaceContainerHigh, color: colors.text, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 16, fontSize: 15 }}
              value={newGroupName}
              onChangeText={setNewGroupName}
              placeholder="New Group Name"
              placeholderTextColor={colors.textMuted}
            />
            <View style={{ flexDirection: 'row', gap: 12, marginTop: 8 }}>
              <TouchableOpacity 
                style={{ flex: 1, height: 40, backgroundColor: colors.surfaceContainerHigh, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }}
                onPress={() => setIsRenameModalVisible(false)}
              >
                <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={{ flex: 1, height: 40, backgroundColor: colors.primary, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }}
                onPress={handleRenameGroup}
              >
                <Text style={{ fontSize: 14, fontWeight: '700', color: colors.onPrimary }}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Invite Friends Modal */}
      <Modal
        visible={isInviteModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsInviteModalVisible(false)}
      >
        <View style={{ flex: 1, backgroundColor: isDark ? 'rgba(9, 20, 33, 0.8)' : 'rgba(0, 0, 0, 0.5)', justifyContent: 'center', alignItems: 'center' }}>
          <View style={{ width: '85%', height: '60%', backgroundColor: colors.surfaceContainer, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 24, gap: 16 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text }}>Invite Friends</Text>
              <TouchableOpacity onPress={() => setIsInviteModalVisible(false)}>
                <MaterialIcons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 8 }}>
              {candidates.map((candidate) => (
                <View 
                  key={candidate.id}
                  style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.surfaceContainerHigh, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 12 }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                    <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.primary + '20', alignItems: 'center', justifyContent: 'center' }}>
                      <MaterialIcons name="person" size={20} color={colors.primary} />
                    </View>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text, flex: 1 }} numberOfLines={1}>
                      {candidate.fullName}
                    </Text>
                  </View>
                  <TouchableOpacity 
                    style={{ backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 }}
                    onPress={() => handleInviteMember(candidate.id)}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '700', color: colors.onPrimary }}>Invite</Text>
                  </TouchableOpacity>
                </View>
              ))}
              {candidates.length === 0 && (
                <Text style={{ textAlign: 'center', fontSize: 14, color: colors.textMuted, marginTop: 40 }}>
                  No available contacts to invite.
                </Text>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}
