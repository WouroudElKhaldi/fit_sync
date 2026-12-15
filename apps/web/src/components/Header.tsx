import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSidebar } from '../context/SidebarContext';
import { api } from '../lib/api';
import { useClickOutside } from '../lib/useClickOutside';

interface SearchResults {
  users: { id: string; fullName: string; email: string; role: string }[];
  workouts: { id: string; title: string; client?: { fullName: string } }[];
}
interface Notice { id: string; title: string; body: string; time: string; read: boolean; icon: string }

const NOTHING: SearchResults = { users: [], workouts: [] };
const when = (time: string) => new Date(time).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

const Search: React.FC = () => {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResults | null>(null);
  const close = useCallback(() => setResults(null), []);
  const ref = useClickOutside<HTMLDivElement>(results !== null, close);

  useEffect(() => {
    const text = query.trim();
    if (!text) {
      setResults(null);
      return;
    }
    let current = true; // A slow answer to an older search must not replace a newer one.
    const timer = setTimeout(() => {
      api<SearchResults>('GET', `/users/search?q=${encodeURIComponent(text)}`)
        .catch(() => NOTHING)
        .then((found) => current && setResults(found));
    }, 250);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [query]);

  const open = (path: string) => {
    setQuery('');
    navigate(path);
  };
  const row = 'flex w-full flex-col px-4 py-2.5 text-left hover:bg-surface-container-high';

  return (
    <div className="relative w-full max-w-sm" ref={ref}>
      <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-outline" aria-hidden>search</span>
      <input type="search" aria-label="Search people and workouts" placeholder="Search people and workouts" value={query} onChange={(e) => setQuery(e.target.value)} className="field !min-h-10 !pl-10" />
      {results && (
        <div className="absolute inset-x-0 top-full z-50 mt-2 max-h-80 overflow-y-auto rounded-lg border border-outline-variant bg-surface-container py-2 shadow-xl">
          {!results.users.length && !results.workouts.length && <p className="px-4 py-3 text-on-surface-variant">Nothing found for “{query}”</p>}
          {results.users.map((u) => (
            <button key={u.id} type="button" className={row} onClick={() => open(u.role === 'USER' ? `/clients/${u.id}` : `/profile/${u.id}`)}>
              <span className="font-medium">{u.fullName}</span>
              <span className="truncate text-xs text-on-surface-variant">{u.email}</span>
            </button>
          ))}
          {results.workouts.map((w) => (
            <button key={w.id} type="button" className={row} onClick={() => open(`/workout-builder?planId=${w.id}`)}>
              <span className="font-medium">{w.title}</span>
              <span className="text-xs text-on-surface-variant">Workout{w.client && ` for ${w.client.fullName}`}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

const Notifications: React.FC<{ userId: string }> = ({ userId }) => {
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<Notice[]>([]);
  const close = useCallback(() => setOpen(false), []);
  const ref = useClickOutside<HTMLDivElement>(open, close);
  const unread = list.filter((n) => !n.read).length;

  useEffect(() => {
    const load = () => api<Notice[]>('GET', `/users/${userId}/notifications`).then(setList).catch(() => null);
    void load();
    const timer = setInterval(() => document.visibilityState === 'visible' && void load(), 30_000);
    return () => clearInterval(timer);
  }, [userId]);

  const readAll = async () => {
    await api('POST', `/notifications/${userId}/read-all`).catch(() => null);
    setList((all) => all.map((n) => ({ ...n, read: true })));
  };

  return (
    <div className="relative" ref={ref}>
      <button type="button" className="icon-button relative" aria-expanded={open} aria-label={unread ? `Notifications, ${unread} new` : 'Notifications'} onClick={() => setOpen(!open)}>
        <span className="material-symbols-outlined" aria-hidden>notifications</span>
        {unread > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-tertiary px-1 text-[11px] font-bold text-background" aria-hidden>{Math.min(unread, 99)}</span>}
      </button>
      {open && (
        <div className="fixed inset-x-4 top-16 z-50 rounded-lg border border-outline-variant bg-surface-container shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96">
          <div className="flex min-h-12 items-center justify-between border-b border-outline-variant px-4">
            <h2 className="text-h3">Notifications</h2>
            {unread > 0 && <button type="button" onClick={readAll} className="text-sm font-semibold text-primary hover:underline">Mark all as read</button>}
          </div>
          <ul className="max-h-96 overflow-y-auto">
            {!list.length && <li className="px-4 py-6 text-center text-on-surface-variant">You're all caught up.</li>}
            {list.map((n) => (
              <li key={n.id} className="flex gap-3 border-b border-outline-variant px-4 py-3 last:border-0">
                <span className={`material-symbols-outlined mt-0.5 ${n.read ? 'text-outline' : 'text-primary'}`} aria-hidden>{n.icon}</span>
                <span className="min-w-0">
                  <span className={`block ${n.read ? 'text-on-surface-variant' : 'font-semibold'}`}>{n.title}</span>
                  <span className="block text-on-surface-variant">{n.body}</span>
                  <time className="text-xs text-outline" dateTime={n.time}>{when(n.time)}</time>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

const Header: React.FC = () => {
  const { user } = useAuth();
  const { isOpen, toggle } = useSidebar();
  if (!user) return null;
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-outline-variant bg-background px-4 sm:px-6 lg:px-8">
      <button type="button" onClick={toggle} aria-expanded={isOpen} aria-controls="menu" aria-label="Menu" className="icon-button -ml-2">
        <span className="material-symbols-outlined" aria-hidden>{isOpen ? 'menu_open' : 'menu'}</span>
      </button>
      <Search />
      <div className="ml-auto flex items-center gap-2">
        {user.role !== 'USER' && (
          <Link to="/workout-builder" className="btn-primary max-sm:px-2.5" aria-label="New workout">
            <span className="material-symbols-outlined" aria-hidden>add</span>
            <span className="max-sm:hidden">New workout</span>
          </Link>
        )}
        <Notifications userId={user.id} />
        <Link to="/profile" aria-label="Your profile" className="flex size-10 items-center justify-center rounded-full bg-primary-container text-sm font-bold">
          {user.fullName.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()}
        </Link>
      </div>
    </header>
  );
};

export default Header;
