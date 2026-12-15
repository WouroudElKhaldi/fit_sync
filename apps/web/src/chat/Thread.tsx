import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Avatar from '../components/Avatar';
import { Empty } from '../components/Page';
import { api } from '../lib/api';
import { shortDate, time } from '../lib/format';
import type { Plan } from '../lib/types';
import { useClickOutside } from '../lib/useClickOutside';
import type { ChatMessage, OpenChat } from './types';

interface Props {
  chat: OpenChat;
  userId: string;
  coach: boolean;
  messages: ChatMessage[] | null;
  onBack: () => void;
  onSent: (message: ChatMessage) => void;
  actions: { label: string; icon: string; danger?: boolean; run: () => void }[];
}

const Bubble: React.FC<{ message: ChatMessage; own: boolean; group: boolean }> = ({ message, own, group }) => (
  <li className={`flex max-w-[min(80%,34rem)] flex-col ${own ? 'self-end' : 'self-start'}`}>
    {group && !own && <span className="mb-0.5 px-1 text-xs font-semibold text-on-surface-variant">{message.sender.fullName}</span>}
    <span className={`whitespace-pre-wrap break-words rounded-2xl px-4 py-2 ${own ? 'bg-primary text-on-primary' : 'bg-surface-container-high'}`}>
      {message.content}
      {message.workoutPlan && (
        <Link to={`/workout-builder?planId=${message.workoutPlan.id}`} className="mt-2 flex items-center gap-2 border-t border-current/20 pt-2 font-semibold hover:underline">
          <span className="material-symbols-outlined" aria-hidden>assignment</span>{message.workoutPlan.title}
        </Link>
      )}
    </span>
    <span className={`mt-0.5 px-1 text-xs text-on-surface-variant ${own ? 'text-right' : ''}`}>{time(message.createdAt)}</span>
  </li>
);

const Composer: React.FC<Pick<Props, 'chat' | 'userId' | 'coach' | 'onSent'>> = ({ chat, userId, coach, onSent }) => {
  const [text, setText] = useState('');
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [problem, setProblem] = useState('');
  const [sending, setSending] = useState(false);
  const closePlans = useCallback(() => setPlans(null), []);
  const ref = useClickOutside<HTMLDivElement>(plans !== null, closePlans);

  const send = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const content = text.trim() || plan?.title;
    if (!content || sending) return;
    setSending(true);
    setProblem('');
    try {
      // The text stays in the box until the server has it.
      onSent(await api<ChatMessage>('POST', `/messages/send/${userId}`, { [chat.isGroup ? 'groupId' : 'receiverId']: chat.id, content, workoutPlanId: plan?.id }));
      setText('');
      setPlan(null);
    } catch (error) {
      setProblem((error as Error).message);
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={send} className="border-t border-outline-variant p-3">
      {problem && <p role="alert" className="pb-2 text-error">{problem}</p>}
      {plan && (
        <p className="pill mb-2 !py-1 !pr-1">
          <span className="material-symbols-outlined !text-[16px]" aria-hidden>assignment</span>{plan.title}
          <button type="button" aria-label="Remove the workout" className="flex size-6 items-center justify-center rounded-full hover:bg-surface-bright" onClick={() => setPlan(null)}><span className="material-symbols-outlined !text-[16px]" aria-hidden>close</span></button>
        </p>
      )}
      <div className="flex items-end gap-2">
        {coach && (
          <div className="relative" ref={ref}>
            <button type="button" className="icon-button" aria-label="Attach a workout" aria-expanded={plans !== null} onClick={() => (plans ? closePlans() : api<Plan[]>('GET', `/workouts/plans/trainer/${userId}`).then(setPlans, (error: Error) => setProblem(error.message)))}>
              <span className="material-symbols-outlined" aria-hidden>assignment_add</span>
            </button>
            {plans && (
              <ul className="absolute bottom-full left-0 mb-2 max-h-72 w-72 overflow-y-auto rounded-lg border border-outline-variant bg-surface-container py-1 shadow-xl">
                {plans.slice(0, 50).map((p) => (
                  <li key={p.id}>
                    <button type="button" className="w-full px-4 py-2 text-left hover:bg-surface-container-high" onClick={() => { setPlan(p); closePlans(); }}>
                      <span className="block font-medium">{p.title}</span>
                      <span className="block text-xs text-on-surface-variant">{p.client?.fullName}{p.scheduledDate && `, ${shortDate(p.scheduledDate)}`}</span>
                    </button>
                  </li>
                ))}
                {!plans.length && <li className="px-4 py-3 text-on-surface-variant">No workouts yet</li>}
              </ul>
            )}
          </div>
        )}
        <textarea
          aria-label={`Message to ${chat.name}`}
          placeholder="Write a message"
          className="field field-sizing-content max-h-40 resize-none"
          rows={1}
          maxLength={5000}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            void send();
          }}
        />
        <button type="submit" className="btn-primary !size-11 !p-0" aria-label="Send" disabled={sending || (!text.trim() && !plan)}><span className="material-symbols-outlined" aria-hidden>send</span></button>
      </div>
    </form>
  );
};

const Thread: React.FC<Props> = ({ chat, userId, coach, messages, onBack, onSent, actions }) => {
  const [menu, setMenu] = useState(false);
  const closeMenu = useCallback(() => setMenu(false), []);
  const menuRef = useClickOutside<HTMLDivElement>(menu, closeMenu);
  const end = useRef<HTMLLIElement>(null);
  useEffect(() => {
    void end.current?.scrollIntoView({ block: 'nearest' });
  }, [messages]);

  let status = 'Group';
  if (!chat.isGroup) status = chat.isOnline ? 'Online' : chat.lastActiveAt ? `Last seen ${shortDate(chat.lastActiveAt)}, ${time(chat.lastActiveAt)}` : '';

  return (
    <>
      <header className="flex items-center gap-3 border-b border-outline-variant p-3">
        <button type="button" className="icon-button lg:hidden" aria-label="All chats" onClick={onBack}><span className="material-symbols-outlined" aria-hidden>arrow_back</span></button>
        <Avatar name={chat.name} />
        <div className="min-w-0 flex-1"><h2 className="truncate !text-base">{chat.name}</h2><p className="text-xs text-on-surface-variant">{status}</p></div>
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
      <ul className="flex flex-1 flex-col gap-2.5 overflow-y-auto p-4" aria-live="polite">
        {messages?.map((message, i) => (
          <React.Fragment key={message.id}>
            {(i === 0 || new Date(messages[i - 1].createdAt).toDateString() !== new Date(message.createdAt).toDateString()) && <li className="my-2 self-center text-xs font-medium text-on-surface-variant">{shortDate(message.createdAt)}</li>}
            <Bubble message={message} own={message.senderId === userId} group={chat.isGroup} />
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
