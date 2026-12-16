import React, { useState } from 'react';
import Dialog from '../components/Dialog';
import NotificationModal from '../components/NotificationModal';
import { Empty, Loading, PageHeader, Problem } from '../components/Page';
import { api } from '../lib/api';
import { count } from '../lib/format';
import { useApi } from '../lib/useApi';

interface Equipment { id: string; name: string }

const EquipmentForm: React.FC<{ item?: Equipment; onClose: () => void; onSaved: () => void }> = ({ item, onClose, onSaved }) => {
  const [name, setName] = useState(item?.name ?? '');
  const [problem, setProblem] = useState('');
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await (item ? api('PATCH', `/equipment/${item.id}`, { name }) : api('POST', '/equipment', { name }));
      onSaved();
    } catch (error) {
      setProblem((error as Error).message);
    }
  };
  return (
    <Dialog title={item ? 'Rename equipment' : 'New equipment'} onClose={onClose}>
      <form onSubmit={save} className="flex flex-col gap-4">
        <label className="label">Name<input className="field" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} required autoFocus /></label>
        {problem && <p role="alert" className="text-error">{problem}</p>}
        <button type="submit" className="btn-primary mt-2">Save</button>
      </form>
    </Dialog>
  );
};

const EquipmentManagement: React.FC = () => {
  const { data, error, reload } = useApi<Equipment[]>('/equipment');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Equipment | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Equipment | null>(null);
  const [problem, setProblem] = useState('');

  const remove = async (item: Equipment) => {
    setDeleting(null);
    setProblem('');
    try {
      await api('DELETE', `/equipment/${item.id}`);
      reload();
    } catch (e) {
      setProblem((e as Error).message);
    }
  };

  if (error) return <Problem message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const shown = data.filter((item) => item.name.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <>
      <PageHeader athlete="kettlebell" tone="peach" title="Equipment" note={count(data.length, 'item')}>
        <button type="button" className="btn-primary" onClick={() => setEditing('new')}><span className="material-symbols-outlined" aria-hidden>add</span>New equipment</button>
      </PageHeader>
      {problem && <div className="mb-4"><Problem message={problem} /></div>}
      <section className="card !p-0">
        <div className="border-b border-outline-variant p-4"><input type="search" aria-label="Find equipment" placeholder="Find equipment" className="field max-w-xs" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
        <ul className="divide-y divide-outline-variant">
          {shown.map((item) => (
            <li key={item.id} className="flex items-center gap-2 px-4 py-1.5">
              <span className="min-w-0 flex-1 font-medium">{item.name}</span>
              <button type="button" className="icon-button" aria-label={`Rename ${item.name}`} onClick={() => setEditing(item)}><span className="material-symbols-outlined" aria-hidden>edit</span></button>
              <button type="button" className="icon-button" aria-label={`Delete ${item.name}`} onClick={() => setDeleting(item)}><span className="material-symbols-outlined" aria-hidden>delete</span></button>
            </li>
          ))}
          {!shown.length && <li><Empty icon="search_off" title="Nothing found" /></li>}
        </ul>
      </section>
      {editing && <EquipmentForm item={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      <NotificationModal isOpen={!!deleting} type="danger" title={`Delete ${deleting?.name}?`} message="Exercises that use it stay, without equipment." confirmLabel="Delete equipment" onConfirm={() => deleting && remove(deleting)} onCancel={() => setDeleting(null)} />
    </>
  );
};

export default EquipmentManagement;
