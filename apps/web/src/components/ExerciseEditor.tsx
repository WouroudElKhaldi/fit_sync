import React from 'react';

export interface SetRow { reps: string; weight: string }
export interface ExerciseRow { key: string; exerciseId: string; name: string; rest: string; notes: string; sets: SetRow[] }

interface ExerciseEditorProps {
  row: ExerciseRow;
  first: boolean;
  last: boolean;
  locked: boolean;
  onChange: (row: ExerciseRow) => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
}

const COLUMNS = 'grid max-w-md grid-cols-[2rem_1fr_1fr_2.5rem] items-center gap-2';

/** One exercise of a workout: its sets, rest and note. */
const ExerciseEditor: React.FC<ExerciseEditorProps> = ({ row, first, last, locked, onChange, onMove, onRemove }) => {
  const changeSet = (index: number, change: Partial<SetRow>) =>
    onChange({ ...row, sets: row.sets.map((s, i) => (i === index ? { ...s, ...change } : s)) });

  return (
    <li className="card">
      <div className="mb-4 flex items-center gap-1">
        <h3 className="min-w-0 flex-1 truncate">{row.name}</h3>
        {!locked && (
          <>
            <button type="button" className="icon-button disabled:opacity-30" disabled={first} aria-label={`Move ${row.name} up`} onClick={() => onMove(-1)}><span className="material-symbols-outlined" aria-hidden>arrow_upward</span></button>
            <button type="button" className="icon-button disabled:opacity-30" disabled={last} aria-label={`Move ${row.name} down`} onClick={() => onMove(1)}><span className="material-symbols-outlined" aria-hidden>arrow_downward</span></button>
            <button type="button" className="icon-button" aria-label={`Remove ${row.name}`} onClick={onRemove}><span className="material-symbols-outlined" aria-hidden>delete</span></button>
          </>
        )}
      </div>
      <fieldset disabled={locked}>
        <div className={`${COLUMNS} text-xs font-medium text-on-surface-variant`} aria-hidden><span>Set</span><span>Reps</span><span>Weight (kg)</span></div>
        {row.sets.map((set, i) => (
          <div key={i} className={`${COLUMNS} mt-2`}>
            <span className="font-semibold tabular-nums">{i + 1}</span>
            <input className="field" type="number" min={1} max={1000} required aria-label={`Set ${i + 1}, repetitions`} value={set.reps} onChange={(e) => changeSet(i, { reps: e.target.value })} />
            <input className="field" type="number" min={0} max={10000} step={0.25} required aria-label={`Set ${i + 1}, weight in kilograms`} value={set.weight} onChange={(e) => changeSet(i, { weight: e.target.value })} />
            {row.sets.length > 1 && !locked && (
              <button type="button" className="icon-button" aria-label={`Remove set ${i + 1}`} onClick={() => onChange({ ...row, sets: row.sets.filter((_, n) => n !== i) })}><span className="material-symbols-outlined" aria-hidden>close</span></button>
            )}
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
