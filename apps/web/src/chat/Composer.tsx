import { EMOJI } from '@fitsync/shared-types';
import React, { useCallback, useRef, useState } from 'react';
import { api, upload } from '../lib/api';
import { shortDate } from '../lib/format';
import type { Plan } from '../lib/types';
import { useClickOutside } from '../lib/useClickOutside';
import type { ChatMessage, OpenChat, SentFile } from './types';

/** Text, emojis, photos, files and workouts. A picture can also be pasted or dropped. */
const Composer: React.FC<{ chat: OpenChat; userId: string; coach: boolean; onSent: (message: ChatMessage) => void }> = ({ chat, userId, coach, onSent }) => {
  const [text, setText] = useState('');
  const [popup, setPopup] = useState<'plans' | 'emoji' | null>(null);
  const [group, setGroup] = useState(0);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const close = useCallback(() => setPopup(null), []);
  const ref = useClickOutside<HTMLFormElement>(popup !== null, close);

  const work = async (job: () => Promise<unknown>) => {
    setBusy(true);
    setProblem('');
    try {
      await job();
    } catch (error) {
      setProblem((error as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const post = async (message: object) => onSent(await api<ChatMessage>('POST', `/messages/send/${userId}`, { [chat.isGroup ? 'groupId' : 'receiverId']: chat.id, ...message }));
  const send = (e?: React.FormEvent) => {
    e?.preventDefault();
    const content = text.trim() || plan?.title;
    if (!content || busy) return;
    // The text stays in the box until the server has it.
    void work(async () => {
      await post({ content, workoutPlanId: plan?.id });
      setText('');
      setPlan(null);
      close();
    });
  };
  const sendFiles = (files: Iterable<File>) => void work(async () => {
    for (const one of files) await post({ content: '', uploadId: (await upload<SentFile>('/uploads', one)).id });
  });
  const add = (emoji: string) => {
    const at = box.current?.selectionStart ?? text.length;
    setText(text.slice(0, at) + emoji + text.slice(box.current?.selectionEnd ?? at));
    requestAnimationFrame(() => { box.current?.focus(); box.current?.setSelectionRange(at + emoji.length, at + emoji.length); });
  };
  const openPlans = () => (popup === 'plans' ? close() : void work(async () => { setPlans(await api<Plan[]>('GET', `/workouts/plans/trainer/${userId}`)); setPopup('plans'); }));

  return (
    <form
      ref={ref}
      onSubmit={send}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); sendFiles(e.dataTransfer.files); }}
      className="relative p-3"
    >
      {problem && <p role="alert" className="pb-2 text-error">{problem}</p>}
      {plan && (
        <p className="pill mb-2 !py-1 !pr-1">
          <span className="material-symbols-outlined !text-[16px]" aria-hidden>exercise</span>{plan.title}
          <button type="button" aria-label="Remove the workout" className="flex size-6 items-center justify-center rounded-full hover:bg-surface-bright" onClick={() => setPlan(null)}><span className="material-symbols-outlined !text-[16px]" aria-hidden>close</span></button>
        </p>
      )}
      {popup === 'plans' && (
        <ul className="pop absolute bottom-full left-3 max-h-72 w-72 overflow-y-auto rounded-2xl border border-outline-variant bg-surface-container py-1 shadow-xl">
          {plans.slice(0, 50).map((p) => (
            <li key={p.id}>
              <button type="button" className="w-full px-4 py-2 text-left hover:bg-surface-container-high" onClick={() => { setPlan(p); close(); }}>
                <span className="block font-medium">{p.title}</span>
                <span className="block text-xs text-on-surface-variant">{p.client?.fullName}{p.scheduledDate && `, ${shortDate(p.scheduledDate)}`}</span>
              </button>
            </li>
          ))}
          {!plans.length && <li className="px-4 py-3 text-on-surface-variant">No workouts yet</li>}
        </ul>
      )}
      {popup === 'emoji' && (
        <div className="pop absolute bottom-full right-3 w-[min(22rem,calc(100%-1.5rem))] rounded-2xl border border-outline-variant bg-surface-container p-3 shadow-xl">
          <div className="mb-2 flex gap-1 overflow-x-auto">{EMOJI.map(([name], i) => <button key={name} type="button" aria-pressed={i === group} onClick={() => setGroup(i)} className="rounded-full px-3 py-1.5 text-xs font-semibold text-on-surface-variant aria-pressed:bg-fill aria-pressed:text-on-fill">{name}</button>)}</div>
          <div className="grid max-h-56 grid-cols-8 overflow-y-auto">{EMOJI[group][1].split(' ').map((one) => <button key={one} type="button" onClick={() => add(one)} className="aspect-square rounded-lg text-2xl transition-transform hover:scale-125">{one}</button>)}</div>
        </div>
      )}
      <div className={`flex items-end gap-1 rounded-[1.75rem] border bg-surface-container p-1.5 ${over ? 'border-primary' : 'border-outline-variant'}`}>
        <button type="button" className="icon-button" aria-label="Send a photo or file" disabled={busy} onClick={() => file.current?.click()}><span className="material-symbols-outlined" aria-hidden>attach_file</span></button>
        <input ref={file} type="file" multiple hidden onChange={(e) => { sendFiles([...(e.target.files ?? [])]); e.target.value = ''; }} />
        {coach && <button type="button" className="icon-button" aria-label="Attach a workout" aria-expanded={popup === 'plans'} onClick={openPlans}><span className="material-symbols-outlined" aria-hidden>assignment_add</span></button>}
        <textarea
          ref={box}
          aria-label={`Message to ${chat.name}`}
          placeholder={over ? 'Drop it here' : 'Write a message'}
          className="field-sizing-content max-h-40 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 outline-none"
          rows={1}
          maxLength={5000}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onPaste={(e) => { if (e.clipboardData.files.length) { e.preventDefault(); sendFiles([...e.clipboardData.files]); } }}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            send();
          }}
        />
        <button type="button" className="icon-button" aria-label="Emojis" aria-expanded={popup === 'emoji'} onClick={() => setPopup(popup === 'emoji' ? null : 'emoji')}><span className="material-symbols-outlined" aria-hidden>mood</span></button>
        <button type="submit" className="btn-primary !size-10 !min-h-10 !p-0" aria-label="Send" disabled={busy || (!text.trim() && !plan)}><span className={`material-symbols-outlined ${busy ? 'animate-spin' : ''}`} aria-hidden>{busy ? 'progress_activity' : 'arrow_upward'}</span></button>
      </div>
    </form>
  );
};

export default Composer;
