import { startWeight, variantsOf, type Library, type LibraryItem } from '@fitsync/shared-types';
import React from 'react';
import { equipmentOf, Picture } from '../library/ExerciseCard';

export interface SetRow { reps: string; weight: string; seconds: string }
export interface ExerciseRow {
  key: string;
  exerciseId: string;
  name: string;
  timed: boolean;
  /** Only when it is done with something else than the exercise says */
  equipmentId: string | null;
  rest: string;
  notes: string;
  sets: SetRow[];
}
interface ExerciseEditorProps {
  library: Library;
  row: ExerciseRow;
  first: boolean;
  last: boolean;
  locked: boolean;
  onChange: (row: ExerciseRow) => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
}

const COLUMNS = 'grid max-w-md grid-cols-[2rem_1fr_1fr_2.5rem] items-center gap-2';

/** The same exercise with other equipment changes the exercise. Anything else is a note for this workout only. */
const EquipmentSelect: React.FC<{ library: Library; row: ExerciseRow; item: LibraryItem; onChange: (row: ExerciseRow) => void }> = ({ library, row, item, onChange }) => {
  const variants = variantsOf(library, item);
  const known = new Set(variants.map((v) => v.equipmentId));
  const choose = (value: string) => {
    const [kind, id] = value.split(':');
    const next = library.exercises.find((e) => e.id === id);
    // 60 kg on a barbell says nothing about dumbbells.
    const gear = library.equipment.find((e) => e.id === (kind === 'other' ? id : next?.equipmentId));
    const sets = row.sets.map((s) => ({ ...s, weight: String(startWeight(gear?.weights ?? [])) }));
    if (kind === 'other') onChange({ ...row, sets, equipmentId: id });
    else if (next) onChange({ ...row, sets, exerciseId: next.id, name: next.name, equipmentId: null });
  };
  return (
    <label className="label">
      Equipment
      <select className="field" value={row.equipmentId ? `other:${row.equipmentId}` : `same:${item.id}`} onChange={(e) => choose(e.target.value)}>
        <optgroup label="This exercise with">{variants.map((v) => <option key={v.id} value={`same:${v.id}`}>{equipmentOf(library, v)?.name ?? 'No equipment'}</option>)}</optgroup>
        <optgroup label="Something else">{library.equipment.filter((e) => !known.has(e.id)).map((e) => <option key={e.id} value={`other:${e.id}`}>{e.name}</option>)}</optgroup>
      </select>
    </label>
  );
};

/** One exercise of a workout: what you lift, its sets, rest and note. */
const ExerciseEditor: React.FC<ExerciseEditorProps> = ({ library, row, first, last, locked, onChange, onMove, onRemove }) => {
  const item = library.exercises.find((e) => e.id === row.exerciseId);
  const equipment = library.equipment.find((e) => e.id === (row.equipmentId ?? item?.equipmentId));
  const weighed = !equipment || equipment.weights.length > 0;
  const changeSet = (index: number, change: Partial<SetRow>) => onChange({ ...row, sets: row.sets.map((s, i) => (i === index ? { ...s, ...change } : s)) });
  const list = `weights-${row.key}`;

  return (
    <li className="card">
      <div className="mb-4 flex items-center gap-3">
        {item && <Picture library={library} item={item} moving className="size-20 shrink-0 rounded-lg" />}
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2">{row.name}</h3>
          <p className="text-on-surface-variant">{equipment?.name ?? 'No equipment'}</p>
        </div>
        {!locked && (
          <span className="flex shrink-0">
            <button type="button" className="icon-button disabled:opacity-30" disabled={first} aria-label={`Move ${row.name} up`} onClick={() => onMove(-1)}><span className="material-symbols-outlined" aria-hidden>arrow_upward</span></button>
            <button type="button" className="icon-button disabled:opacity-30" disabled={last} aria-label={`Move ${row.name} down`} onClick={() => onMove(1)}><span className="material-symbols-outlined" aria-hidden>arrow_downward</span></button>
            <button type="button" className="icon-button" aria-label={`Remove ${row.name}`} onClick={onRemove}><span className="material-symbols-outlined" aria-hidden>delete</span></button>
          </span>
        )}
      </div>
      <fieldset disabled={locked}>
        <div className="mb-4 grid max-w-md gap-4 sm:grid-cols-2">
          {item && <EquipmentSelect library={library} row={row} item={item} onChange={onChange} />}
          <label className="label">Count by<select className="field" value={row.timed ? 'time' : 'reps'} onChange={(e) => onChange({ ...row, timed: e.target.value === 'time' })}><option value="reps">Repetitions</option><option value="time">Time</option></select></label>
        </div>
        <datalist id={list}>{equipment?.weights.map((w) => <option key={w} value={w} />)}</datalist>
        <div className={`${COLUMNS} text-xs font-medium text-on-surface-variant`} aria-hidden><span>Set</span><span>{row.timed ? 'Seconds' : 'Reps'}</span><span>{weighed && 'Weight (kg)'}</span></div>
        {row.sets.map((set, i) => (
          <div key={i} className={`${COLUMNS} mt-2`}>
            <span className="font-semibold tabular-nums">{i + 1}</span>
            {row.timed ? <input className="field" type="number" min={1} max={21600} required aria-label={`Set ${i + 1}, seconds`} value={set.seconds} onChange={(e) => changeSet(i, { seconds: e.target.value })} /> : <input className="field" type="number" min={1} max={1000} required aria-label={`Set ${i + 1}, repetitions`} value={set.reps} onChange={(e) => changeSet(i, { reps: e.target.value })} />}
            {weighed ? <input className="field" type="number" list={list} min={0} max={10000} step="any" required aria-label={`Set ${i + 1}, weight in kilograms`} value={set.weight} onChange={(e) => changeSet(i, { weight: e.target.value })} /> : <span />}
            {row.sets.length > 1 && !locked && <button type="button" className="icon-button" aria-label={`Remove set ${i + 1}`} onClick={() => onChange({ ...row, sets: row.sets.filter((_, n) => n !== i) })}><span className="material-symbols-outlined" aria-hidden>close</span></button>}
          </div>
        ))}
        {!locked && <button type="button" className="mt-3 font-semibold text-primary hover:underline" onClick={() => onChange({ ...row, sets: [...row.sets, { ...row.sets[row.sets.length - 1] }] })}>Add a set</button>}
        <div className="mt-4 grid gap-4 sm:grid-cols-[8rem_1fr]">
          <label className="label">Rest (seconds)<input className="field" type="number" min={0} max={3600} value={row.rest} onChange={(e) => onChange({ ...row, rest: e.target.value })} /></label>
          <label className="label">Note for your client<input className="field" maxLength={2000} value={row.notes} onChange={(e) => onChange({ ...row, notes: e.target.value })} /></label>
        </div>
      </fieldset>
    </li>
  );
};

export default ExerciseEditor;
