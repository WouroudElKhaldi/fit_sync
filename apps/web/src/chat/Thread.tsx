import React, { useCallback, useEffect, useRef, useState } from 'react';
import Avatar from '../components/Avatar';
import { Empty } from '../components/Page';
import { count, shortDate, time } from '../lib/format';
import { useClickOutside } from '../lib/useClickOutside';
import Bubble from './Bubble';
import Composer from './Composer';
import type { ChatMessage, OpenChat } from './types';

interface Props {
  chat: OpenChat;
  userId: string;
  coach: boolean;
  messages: ChatMessage[] | null;
  onBack: () => void;
  onSent: (message: ChatMessage) => void;
  onDelete: (message: ChatMessage) => void;
  actions: { label: string; icon: string; danger?: boolean; run: () => void }[];
}

/** Written by the same person within five minutes */
const together = (a: ChatMessage | undefined, b: ChatMessage | undefined) => !!a && !!b && a.senderId === b.senderId && Math.abs(new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) < 300_000;

const Thread: React.FC<Props> = ({ chat, userId, coach, messages, onBack, onSent, onDelete, actions }) => {
  const [menu, setMenu] = useState(false);
  const closeMenu = useCallback(() => setMenu(false), []);
  const menuRef = useClickOutside<HTMLDivElement>(menu, closeMenu);
  const end = useRef<HTMLLIElement>(null);
  useEffect(() => {
    void end.current?.scrollIntoView({ block: 'nearest' });
  }, [messages]);

  let status = chat.members ? count(chat.members, 'member') : 'Group';
  if (!chat.isGroup) status = chat.isOnline ? 'Online' : chat.lastActiveAt ? `Last seen ${shortDate(chat.lastActiveAt)}, ${time(chat.lastActiveAt)}` : '';

  return (
    <>
      <header className="flex items-center gap-3 border-b border-outline-variant p-3">
        <button type="button" className="icon-button lg:hidden" aria-label="All chats" onClick={onBack}><span className="material-symbols-outlined" aria-hidden>arrow_back</span></button>
        <Avatar name={chat.name} photo={chat.avatar} />
        <div className="min-w-0 flex-1"><h2 className="truncate !text-base">{chat.name}</h2><p className="text-xs text-on-surface-variant">{status}</p></div>
        {chat.muted && <span className="material-symbols-outlined text-on-surface-variant" role="img" aria-label="Muted">notifications_off</span>}
        <div className="relative" ref={menuRef}>
          <button type="button" className="icon-button" aria-label="Chat options" aria-expanded={menu} onClick={() => setMenu(!menu)}><span className="material-symbols-outlined" aria-hidden>more_vert</span></button>
          {menu && (
            <ul className="absolute right-0 top-full z-20 mt-1 w-52 rounded-lg border border-outline-variant bg-surface-container py-1 shadow-xl">
              {actions.map((action) => (
                <li key={action.label}><button type="button" className={`flex min-h-10 w-full items-center gap-3 px-4 text-left hover:bg-surface-container-high ${action.danger ? 'text-error' : ''}`} onClick={() => { closeMenu(); action.run(); }}><span className="material-symbols-outlined" aria-hidden>{action.icon}</span>{action.label}</button></li>
              ))}
            </ul>
          )}
        </div>
      </header>
      <ul className="chat-floor flex flex-1 flex-col overflow-y-auto p-4" aria-live="polite">
        {messages?.map((message, i) => (
          <React.Fragment key={message.id}>
            {(i === 0 || new Date(messages[i - 1].createdAt).toDateString() !== new Date(message.createdAt).toDateString()) && <li className="my-3 self-center rounded-full bg-surface-container px-3 py-1 text-xs font-semibold text-on-surface-variant">{shortDate(message.createdAt)}</li>}
            <Bubble message={message} own={message.senderId === userId} group={chat.isGroup} first={!together(messages[i - 1], message)} last={!together(message, messages[i + 1])} onDelete={() => onDelete(message)} />
          </React.Fragment>
        ))}
        {messages?.length === 0 && <li className="m-auto"><Empty icon="waving_hand" title="Say hello">Nothing written here yet.</Empty></li>}
        <li ref={end} aria-hidden />
      </ul>
      <Composer key={chat.id} chat={chat} userId={userId} coach={coach} onSent={onSent} />
    </>
  );
};

export default Thread;
