export interface Conversation {
  id: string;
  name: string;
  isGroup: boolean;
  createdById?: string;
  lastMessage: string;
  rawTime: string;
  unreadCount: number;
  isOnline?: boolean;
  lastActiveAt?: string | null;
  avatar?: string | null;
  muted?: boolean;
  hasMessages?: boolean;
  mine?: boolean;
  members?: number;
}
export interface SentFile { id: string; file: string; name: string; type: string; size: number }
export interface ChatMessage {
  id: string;
  senderId: string;
  receiverId: string | null;
  groupId: string | null;
  content: string;
  createdAt: string;
  sender: { fullName: string; avatar?: string | null };
  upload?: SentFile | null;
  workoutPlan: { id: string; title: string } | null;
}
export interface Candidate { id: string; fullName: string; role: string; avatar?: string | null; isOnline: boolean }
/** What the open chat needs. A person you never wrote to has no conversation yet. */
export type OpenChat = Pick<Conversation, 'id' | 'name' | 'isGroup' | 'createdById' | 'isOnline' | 'lastActiveAt' | 'avatar' | 'muted' | 'members'>;

export const belongsTo = (message: ChatMessage, chat: OpenChat) =>
  chat.isGroup ? message.groupId === chat.id : !message.groupId && (message.senderId === chat.id || message.receiverId === chat.id);
