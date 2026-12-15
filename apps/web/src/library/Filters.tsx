import { categoriesOf, type Library, type LibraryFilter } from '@fitsync/shared-types';
import React from 'react';

const Filters: React.FC<{ library: Library; value: LibraryFilter; onChange: (value: LibraryFilter) => void; stacked?: boolean }> = ({ library, value, onChange, stacked }) => {
  const select = (key: keyof LibraryFilter, label: string, options: { value: string; label: string; group?: string }[]) => {
    const groups = [...new Set(options.map((o) => o.group))];
    const list = (group?: string) => options.filter((o) => o.group === group).map((o) => <option key={o.value} value={o.value}>{o.label}</option>);
    return (
      <select aria-label={label} className={`field ${stacked ? '' : 'sm:!w-auto'}`} value={value[key] ?? ''} onChange={(e) => onChange({ ...value, [key]: e.target.value || undefined })}>
        <option value="">{label}</option>
        {groups.map((group) => (group ? <optgroup key={group} label={group}>{list(group)}</optgroup> : list(group)))}
      </select>
    );
  };
  return (
    <div className={`grid gap-2 ${stacked ? 'grid-cols-2' : 'grid-cols-2 sm:flex sm:flex-wrap'}`}>
      <input type="search" aria-label="Find an exercise" placeholder="Find an exercise" className={`field col-span-2 ${stacked ? '' : 'sm:!w-72'}`} value={value.text ?? ''} onChange={(e) => onChange({ ...value, text: e.target.value })} />
      {select('muscleId', 'Any muscle', library.muscles.map((m) => ({ value: m.id, label: m.name, group: m.category })))}
      {select('equipmentId', 'Any equipment', library.equipment.map((e) => ({ value: e.id, label: e.name, group: e.kind ?? 'Other' })))}
      {select('category', 'Any kind', categoriesOf(library).map((c) => ({ value: c, label: c })))}
      {select('level', 'Any level', ['Beginner', 'Intermediate', 'Expert'].map((l) => ({ value: l, label: l })))}
    </div>
  );
};

export default Filters;
