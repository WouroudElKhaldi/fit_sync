import { variantsOf, videoSearchUrl, type Credit, type Library, type LibraryItem } from '@fitsync/shared-types';
import React from 'react';
import { mediaUrl } from '../lib/api';
import BodyMap from './BodyMap';
import { equipmentOf, namesOf, Picture } from './ExerciseCard';
import FigureStage from './FigureStage';

const CreditLine: React.FC<{ what: string; credit: Credit }> = ({ what, credit }) => (
  <p className="mt-1.5 text-xs text-on-surface-variant">{what}: {credit.author}, <a className="underline" href={credit.source} target="_blank" rel="noreferrer">{new URL(credit.source).host.replace('www.', '')}</a>, {credit.license}</p>
);

export const musclesOnMap = (library: Library, item: LibraryItem) => {
  const levels: Record<string, number> = {};
  for (const [ids, level] of [[item.secondary, 0.3], [item.primary, 1]] as const) for (const id of ids) for (const part of library.muscles.find((m) => m.id === id)?.map ?? []) levels[part] = level;
  return levels;
};

/** Everything about one exercise: how it looks, how to do it, what it trains, and with what else you can do it. */
const ExerciseDetails: React.FC<{ library: Library; item: LibraryItem; onSwitch: (item: LibraryItem) => void; action?: React.ReactNode }> = ({ library, item, onSwitch, action }) => {
  const equipment = equipmentOf(library, item);
  const variants = variantsOf(library, item);
  const primary = library.muscles.filter((m) => item.primary.includes(m.id));
  return (
    <div className="grid gap-6 md:grid-cols-[19rem_1fr]">
      <div className="flex flex-col gap-4">
        <div>
          {item.move ? <FigureStage key={item.id} move={item.move} equipment={equipment?.slug} /> : <Picture library={library} item={item} className="h-64 w-full rounded-lg" />}
          {item.move && <p className="mt-1.5 text-xs text-on-surface-variant">The figure shows the movement in general. Follow the steps for the details.</p>}
        </div>
        {item.video && <div><video src={item.video.url} controls preload="none" poster={item.image ? mediaUrl(item.image.small) : undefined} className="w-full rounded-lg bg-black" /><CreditLine what="Video" credit={item.video} /></div>}
        {item.image && item.move && <div><img src={mediaUrl(item.image.url)} alt={item.name} loading="lazy" className="max-h-56 w-full rounded-lg object-cover" /><CreditLine what="Picture" credit={item.image} /></div>}
        {item.image && !item.move && <CreditLine what="Picture" credit={item.image} />}
        <a href={videoSearchUrl(item.name)} target="_blank" rel="noreferrer" className="btn-secondary"><span className="material-symbols-outlined" aria-hidden>smart_display</span>Find videos on YouTube</a>
      </div>
      <div className="flex min-w-0 flex-col gap-6">
        <div className="flex flex-wrap gap-1.5">{[item.category, item.level, item.mechanic && item.mechanic[0].toUpperCase() + item.mechanic.slice(1), item.force === 'push' ? 'Push' : item.force === 'pull' ? 'Pull' : null].filter(Boolean).map((label) => <span key={label} className="pill">{label}</span>)}</div>
        <section>
          <h3 className="mb-2">With what</h3>
          <div className="flex flex-wrap gap-2">
            {variants.map((v) => (
              <button key={v.id} type="button" aria-pressed={v.id === item.id} onClick={() => onSwitch(v)} className="choice">{equipmentOf(library, v)?.name ?? 'No equipment'}</button>
            ))}
          </div>
          {equipment?.about && <p className="mt-2 text-on-surface-variant">{equipment.about}</p>}
          {item.needs.length > 0 && <p className="mt-2"><span className="font-semibold">You also need:</span> {item.needs.join(', ').toLowerCase()}</p>}
        </section>
        {action}
        <section>
          <h3 className="mb-2">How to do it</h3>
          <ol className="flex flex-col gap-2.5">{item.steps.map((step, i) => <li key={i} className="flex gap-3"><span className="step-number">{i + 1}</span><span className="pt-0.5">{step}</span></li>)}</ol>
          {item.credit && <CreditLine what="Text" credit={item.credit} />}
        </section>
        <section>
          <h3 className="mb-2">What it trains</h3>
          <div className="grid items-center gap-5 sm:grid-cols-[auto_1fr]">
            <BodyMap levels={musclesOnMap(library, item)} label={`Trains ${namesOf(library, item.primary).join(', ')}`} className="h-60" />
            <div className="flex flex-col gap-3">
              {primary.map((m) => <p key={m.id}><span className="font-semibold">{m.name}</span> <span className="text-on-surface-variant">{m.latin}</span><br />{m.does}</p>)}
              {item.secondary.length > 0 && <p className="text-on-surface-variant">Also helps: {namesOf(library, item.secondary).join(', ').toLowerCase()}</p>}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default ExerciseDetails;
