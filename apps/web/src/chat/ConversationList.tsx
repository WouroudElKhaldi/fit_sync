import React, { useState } from 'react';
import Avatar from '../components/Avatar';
import { Empty } from '../components/Page';
import type { Conversation } from './types';

const when = (value: string) => {
  const date = new Date(value);
  if (date.getTime() < 86_400_000) return '';
  return date.toDateString() === new Date().toDateString()
    ? date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : date.toLocaleDateString([], { day: 'numeric', month: 'short' });
};

interface Props { conversations: Conversation[]; openId?: string; waiting: number; onOpen: (chat: Conversation) => void; onPeople: () => void; onNewGroup: () => void }

const ConversationList: React.FC<Props> = ({ conversations, openId, waiting, onOpen, onPeople, onNewGroup }) => {
  const [query, setQuery] = useState('');
  const shown = conversations.filter((c) => c.name.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <>
      <div className="flex flex-col gap-3 border-b border-outline-variant p-4">
        <div className="flex items-center gap-1">
          <h1 className="flex-1 !text-3xl uppercase" style={{ fontStretch: '74%', fontWeight: 800 }}>Messages</h1>
          <button type="button" className="icon-button relative" aria-label={waiting ? `People, ${waiting} waiting` : 'People'} onClick={onPeople}>
            <span className="material-symbols-outlined" aria-hidden>person_add</span>
            {waiting > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-tertiary px-1 text-[11px] font-bold text-background" aria-hidden>{waiting}</span>}
          </button>
          <button type="button" className="icon-button" aria-label="New group" onClick={onNewGroup}><span className="material-symbols-outlined" aria-hidden>group_add</span></button>
        </div>
        <input type="search" aria-label="Find a chat" placeholder="Find a chat" className="field" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <ul className="flex-1 overflow-y-auto">
        {shown.map((chat) => (
          <li key={chat.id}>
            <button type="button" aria-current={chat.id === openId} onClick={() => onOpen(chat)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-container-high aria-[current=true]:bg-primary-container aria-[current=true]:shadow-[inset_4px_0_0_var(--color-primary)]">
              <span className="relative">
                <Avatar name={chat.name} photo={chat.avatar} />
                {chat.isOnline && <span className="absolute bottom-0 right-0 size-3 rounded-full border-2 border-surface-container-low bg-good" role="img" aria-label="Online" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate font-semibold">{chat.name}</span>
                  <span className="shrink-0 text-xs text-on-surface-variant">{when(chat.rawTime)}</span>
                </span>
                <span className="flex items-center justify-between gap-2">
                  <span className={`truncate ${chat.unreadCount ? 'font-medium' : 'text-on-surface-variant'}`}>{chat.hasMessages === false ? 'Say hello' : `${chat.mine ? 'You: ' : ''}${chat.lastMessage}`}</span>
                  {chat.muted && <span className="material-symbols-outlined !text-[16px] text-on-surface-variant" role="img" aria-label="Muted">notifications_off</span>}
                  {chat.unreadCount > 0 && <span className={`flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-xs font-bold ${chat.muted ? 'bg-surface-container-high text-on-surface-variant' : 'bg-primary text-on-primary'}`}>{chat.unreadCount}</span>}
                </span>
              </span>
            </button>
          </li>
        ))}
        {!shown.length && <li><Empty icon="forum" title={query ? 'No chat found' : 'No chats yet'}>{!query && 'Connect with someone to start talking.'}</Empty></li>}
      </ul>
    </>
  );
};

export default ConversationList;
