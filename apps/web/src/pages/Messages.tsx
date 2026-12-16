import React, { useCallback, useEffect, useState } from 'react';
import ConversationList from '../chat/ConversationList';
import { GroupNameDialog, InviteDialog, MembersDialog } from '../chat/GroupDialogs';
import PeopleDialog, { type PendingConnection, type PendingInvitation } from '../chat/PeopleDialog';
import Thread from '../chat/Thread';
import { belongsTo, type ChatMessage, type Conversation, type OpenChat } from '../chat/types';
import { useLiveChat } from '../chat/useLiveChat';
import NotificationModal from '../components/NotificationModal';
import { Empty, Loading, Problem } from '../components/Page';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';

type Popup = 'people' | 'new-group' | 'rename' | 'invite' | 'clear' | 'block' | 'delete' | 'members' | 'leave';

const Messages: React.FC<{ userId: string; coach: boolean }> = ({ userId, coach }) => {
  const conversations = useApi<Conversation[]>(`/messages/conversations/${userId}`);
  const connections = useApi<PendingConnection[]>(`/messages/connections/pending/${userId}`);
  const invitations = useApi<PendingInvitation[]>(`/messages/invitations/${userId}`);
  const [chat, setChat] = useState<OpenChat | null>(null);
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [popup, setPopup] = useState<Popup | null>(null);
  const [problem, setProblem] = useState('');
  const { reload: reloadChats } = conversations;
  const { reload: reloadConnections } = connections;
  const { reload: reloadInvitations } = invitations;

  const refresh = useCallback(() => {
    reloadChats();
    reloadConnections();
    reloadInvitations();
  }, [reloadChats, reloadConnections, reloadInvitations]);

  const markRead = useCallback(
    (open: OpenChat) => api('PATCH', `/messages/read-all/${userId}`, open.isGroup ? { groupId: open.id } : { senderId: open.id }),
    [userId],
  );

  useEffect(() => {
    if (!chat) return;
    let current = true;
    setMessages(null);
    api<ChatMessage[]>('GET', chat.isGroup ? `/messages/conversation/${userId}/group/${chat.id}` : `/messages/conversation/${userId}?with=${chat.id}`)
      .then((all) => {
        if (!current) return;
        setMessages(all);
        return markRead(chat).then(reloadChats);
      })
      .catch((error: Error) => current && setProblem(error.message));
    return () => {
      current = false;
    };
    // Only another chat loads another history. Its online status may change without that.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chat?.id, userId]);

  const add = (message: ChatMessage) => {
    if (chat && belongsTo(message, chat)) {
      // My own message arrives twice: as the answer to sending it, and live.
      setMessages((all) => (all?.some((m) => m.id === message.id) ? all : [...(all ?? []), message]));
      if (message.senderId !== userId) void markRead(chat).then(reloadChats, () => null);
    }
    reloadChats();
  };
  useLiveChat({ onMessage: add, onChange: refresh });

  const close = () => setPopup(null);
  const finish = async (job: Promise<unknown>, leave: boolean) => {
    close();
    setProblem('');
    try {
      await job;
      if (leave) setChat(null);
      else setMessages([]);
      reloadChats();
    } catch (error) {
      setProblem((error as Error).message);
    }
  };

  if (conversations.error) return <Problem message={conversations.error} onRetry={reloadChats} />;
  if (!conversations.data) return <Loading />;
  const open = chat && { ...chat, ...conversations.data.find((c) => c.id === chat.id) };
  const mute = () => void api('POST', '/messages/mute', { ...(open?.isGroup ? { groupId: open.id } : { otherUserId: open?.id }), on: !open?.muted }).then(reloadChats, (error: Error) => setProblem(error.message));
  const remove = (message: ChatMessage) => void api('DELETE', `/messages/${message.id}`).then(() => { setMessages((all) => all?.filter((m) => m.id !== message.id) ?? null); reloadChats(); }, (error: Error) => setProblem(error.message));
  const actions = open
    ? [
        ...(open.isGroup ? [{ label: 'Members', icon: 'groups', run: () => setPopup('members') }] : []),
        ...(open.isGroup ? [{ label: 'Invite people', icon: 'person_add', run: () => setPopup('invite') }] : []),
        ...(open.createdById === userId ? [{ label: 'Rename group', icon: 'edit', run: () => setPopup('rename') }] : []),
        { label: open.muted ? 'Turn sound on' : 'Mute', icon: open.muted ? 'notifications' : 'notifications_off', run: mute },
        { label: 'Clear chat', icon: 'delete_sweep', run: () => setPopup('clear') },
        ...(open.isGroup ? [] : [{ label: 'Block', icon: 'block', danger: true, run: () => setPopup('block') }]),
        ...(open.createdById === userId ? [{ label: 'Delete group', icon: 'delete', danger: true, run: () => setPopup('delete') }] : open.isGroup ? [{ label: 'Leave group', icon: 'logout', danger: true, run: () => setPopup('leave') }] : []),
      ]
    : [];

  return (
    <>
      {problem && <div className="mb-4"><Problem message={problem} /></div>}
      <div className="grid h-[calc(100dvh-8rem)] min-h-96 overflow-hidden rounded-3xl border border-outline-variant bg-surface-container-low lg:grid-cols-[21rem_1fr]">
        <div className={`flex min-h-0 flex-col border-outline-variant lg:border-r ${open ? 'max-lg:hidden' : ''}`}>
          <ConversationList conversations={conversations.data} openId={open?.id} waiting={(connections.data?.length ?? 0) + (invitations.data?.length ?? 0)} onOpen={setChat} onPeople={() => setPopup('people')} onNewGroup={() => setPopup('new-group')} />
        </div>
        <div className={`flex min-h-0 min-w-0 flex-col ${open ? '' : 'max-lg:hidden'}`}>
          {open ? <Thread chat={open} userId={userId} coach={coach} messages={messages} onBack={() => setChat(null)} onSent={add} onDelete={remove} actions={actions} /> : <div className="m-auto"><Empty icon="forum" title="Choose a chat" /></div>}
        </div>
      </div>

      {popup === 'people' && <PeopleDialog userId={userId} connections={connections.data ?? []} invitations={invitations.data ?? []} onChange={refresh} onChat={(next) => { setChat(next); close(); }} onClose={close} />}
      {popup === 'new-group' && (
        <GroupNameDialog title="New group" button="Create group" onClose={close} onSave={async (name) => {
          const group = await api<{ id: string; name: string }>('POST', '/messages/groups', { name });
          setChat({ id: group.id, name: group.name, isGroup: true, createdById: userId });
          reloadChats();
          setPopup('invite');
        }} />
      )}
      {open && popup === 'rename' && (
        <GroupNameDialog title="Rename group" button="Save" name={open.name} onClose={close} onSave={async (name) => {
          await api('PATCH', `/messages/groups/${open.id}`, { name });
          reloadChats();
          close();
        }} />
      )}
      {open && popup === 'members' && <MembersDialog groupId={open.id} userId={userId} onClose={close} />}
      {open && popup === 'invite' && <InviteDialog groupId={open.id} userId={userId} onClose={close} />}
      {open && (
        <>
          <NotificationModal isOpen={popup === 'clear'} title="Clear this chat?" message="It becomes empty for you. The other side keeps their messages." confirmLabel="Clear chat" onCancel={close} onConfirm={() => finish(api('POST', '/messages/clear', open.isGroup ? { groupId: open.id } : { otherUserId: open.id }), false)} />
          <NotificationModal isOpen={popup === 'leave'} type="danger" title={`Leave “${open.name}”?`} message="You have to be invited to come back." confirmLabel="Leave group" onCancel={close} onConfirm={() => finish(api('DELETE', `/messages/groups/${open.id}/members/${userId}`), true)} />
          <NotificationModal isOpen={popup === 'block'} type="danger" title={`Block ${open.name}?`} message="You can no longer write to each other." confirmLabel="Block" onCancel={close} onConfirm={() => finish(api('POST', `/messages/block/${open.id}`), true)} />
          <NotificationModal isOpen={popup === 'delete'} type="danger" title={`Delete “${open.name}”?`} message="The group and all its messages are deleted for everyone." confirmLabel="Delete group" onCancel={close} onConfirm={() => finish(api('DELETE', `/messages/groups/${open.id}`), true)} />
        </>
      )}
    </>
  );
};

const MessagesPage: React.FC = () => {
  const { user } = useAuth();
  return user && <Messages key={user.id} userId={user.id} coach={user.role !== 'USER'} />;
};

export default MessagesPage;
