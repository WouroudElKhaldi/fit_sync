import { onlyEmoji } from '@fitsync/shared-types';
import React from 'react';
import { Link } from 'react-router-dom';
import Avatar from '../components/Avatar';
import { mediaUrl } from '../lib/api';
import { time } from '../lib/format';
import type { ChatMessage } from './types';

const size = (bytes: number) => (bytes >= 1_000_000 ? `${(bytes / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1000))} KB`);
const iconOf = (type: string) => (type.startsWith('video/') ? 'movie' : type.startsWith('audio/') ? 'music_note' : type === 'application/pdf' ? 'picture_as_pdf' : 'draft');

/** One message. Several in a row by one person hang together: `first` and `last` of such a row. */
const Bubble: React.FC<{ message: ChatMessage; own: boolean; group: boolean; first: boolean; last: boolean; onDelete: () => void }> = ({ message, own, group, first, last, onDelete }) => {
  const { upload, workoutPlan, content, sender } = message;
  const url = upload && mediaUrl(`/files/${upload.file}`);
  const bare = !upload && !workoutPlan && onlyEmoji(content);
  return (
    <li className={`group flex max-w-[min(85%,36rem)] items-end gap-2 ${first ? 'mt-3' : 'mt-0.5'} ${own ? 'flex-row-reverse self-end' : 'self-start'}`}>
      {group && !own && (last ? <Avatar name={sender.fullName} photo={sender.avatar} /> : <span className="w-10 shrink-0" />)}
      <div className={`flex min-w-0 flex-col ${own ? 'items-end' : 'items-start'}`}>
        {group && !own && first && <span className="mb-0.5 px-3 text-xs font-semibold text-on-surface-variant">{sender.fullName}</span>}
        <div className={bare ? 'text-5xl leading-tight' : `chat-bubble overflow-hidden rounded-[1.35rem] ${own ? `bg-fill text-on-fill ${last ? 'rounded-br-md' : ''}` : `border border-outline-variant bg-surface-container-high ${last ? 'rounded-bl-md' : ''}`}`}>
          {url && upload.type.startsWith('image/') && <a href={url} target="_blank" rel="noreferrer" aria-label={`Photo ${upload.name}, open`}><img src={url} alt="" loading="lazy" className="max-h-80 min-h-24 w-full max-w-sm object-cover" /></a>}
          {url && !upload.type.startsWith('image/') && (
            <a href={url} target="_blank" rel="noreferrer" className="flex items-center gap-3 p-3 pr-5 hover:underline">
              <span className="flex size-11 items-center justify-center rounded-xl bg-current/10"><span className="material-symbols-outlined" aria-hidden>{iconOf(upload.type)}</span></span>
              <span className="min-w-0"><span className="block truncate font-semibold">{upload.name}</span><span className="block text-xs opacity-75">{size(upload.size)}</span></span>
            </a>
          )}
          {workoutPlan && <Link to={`/workout-builder?planId=${workoutPlan.id}`} className="flex items-center gap-2 px-4 pt-3 font-semibold hover:underline"><span className="material-symbols-outlined" aria-hidden>exercise</span>{workoutPlan.title}</Link>}
          {content && <p className={bare ? '' : 'whitespace-pre-wrap break-words px-4 py-2'}>{content}</p>}
        </div>
        {last && <span className="mt-0.5 px-2 text-xs text-on-surface-variant">{time(message.createdAt)}</span>}
      </div>
      {own && <button type="button" aria-label="Delete this message" onClick={onDelete} className="icon-button opacity-0 focus-visible:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-60"><span className="material-symbols-outlined !text-[18px]" aria-hidden>delete</span></button>}
    </li>
  );
};

export default Bubble;
