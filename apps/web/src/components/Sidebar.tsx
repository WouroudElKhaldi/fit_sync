import React, { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSidebar } from '../context/SidebarContext';
import { api } from '../lib/api';
import { isLight, toggleTheme } from '../lib/theme';
import Dialog from './Dialog';

type Role = 'USER' | 'TRAINER' | 'ADMIN';
interface NewAccount { email: string; temporaryPassword: string }

const WORKSPACE: Record<Role, string> = { ADMIN: 'Admin', TRAINER: 'Coach', USER: 'Athlete' };

const MENU: { heading: string; items: { icon: string; label: string; path: string; roles?: Role[] }[] }[] = [
  {
    heading: 'Coaching',
    items: [
      { icon: 'space_dashboard', label: 'Overview', path: '/' },
      { icon: 'group', label: 'Clients', path: '/clients', roles: ['TRAINER', 'ADMIN'] },
      { icon: 'rate_review', label: 'Session review', path: '/session-review', roles: ['TRAINER', 'ADMIN'] },
      { icon: 'leaderboard', label: 'Ranking', path: '/ranking' },
      { icon: 'chat', label: 'Messages', path: '/chat' },
    ],
  },
  {
    heading: 'Training',
    items: [
      { icon: 'calendar_month', label: 'Planner', path: '/planner' },
      { icon: 'assignment', label: 'Workouts', path: '/workouts' },
      { icon: 'menu_book', label: 'Library', path: '/library' },
      { icon: 'exercise', label: 'Edit exercises', path: '/exercises', roles: ['ADMIN'] },
      { icon: 'fitness_center', label: 'Edit equipment', path: '/equipment', roles: ['ADMIN'] },
      { icon: 'flag', label: 'Reports', path: '/reports', roles: ['ADMIN'] },
    ],
  },
  {
    heading: 'Account',
    items: [
      { icon: 'badge', label: 'Profile', path: '/profile' },
      { icon: 'settings', label: 'Settings', path: '/settings' },
      { icon: 'help', label: 'Support', path: '/support' },
    ],
  },
];

const NewUserDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [form, setForm] = useState({ fullName: '', email: '', username: '', role: 'USER' });
  const [created, setCreated] = useState<NewAccount | null>(null);
  const [problem, setProblem] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm({ ...form, [key]: e.target.value });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setProblem('');
    try {
      setCreated(await api<NewAccount>('POST', '/users/admin-create', form));
      window.dispatchEvent(new CustomEvent('user-added'));
    } catch (error) {
      setProblem((error as Error).message);
    } finally {
      setSaving(false);
    }
  };

  if (created) {
    return (
      <Dialog title="Account created" onClose={onClose}>
        <p className="mb-4 text-on-surface-variant">
          Send this password to {created.email}. It is shown only once, and they can change it in Settings.
        </p>
        <p className="field mb-6 select-all text-center text-lg font-semibold tracking-wide">{created.temporaryPassword}</p>
        <button type="button" onClick={onClose} className="btn-primary w-full">Done</button>
      </Dialog>
    );
  }
  return (
    <Dialog title="New user" onClose={onClose}>
      <form onSubmit={save} className="flex flex-col gap-4">
        <label className="label">Full name<input className="field" value={form.fullName} onChange={set('fullName')} minLength={2} required autoFocus /></label>
        <label className="label">Email<input className="field" type="email" value={form.email} onChange={set('email')} required /></label>
        <label className="label">Username<input className="field" value={form.username} onChange={set('username')} minLength={3} required /></label>
        <label className="label">
          Role
          <select className="field" value={form.role} onChange={set('role')}>
            <option value="USER">Athlete</option>
            <option value="TRAINER">Coach</option>
            <option value="ADMIN">Admin</option>
          </select>
        </label>
        {problem && <p role="alert" className="text-error">{problem}</p>}
        <button type="submit" disabled={saving} className="btn-primary mt-2">{saving ? 'Creating…' : 'Create user'}</button>
      </form>
    </Dialog>
  );
};

const Sidebar: React.FC = () => {
  const { user, logout } = useAuth();
  const { isOpen, close } = useSidebar();
  const { pathname } = useLocation();
  const [light, setLight] = useState(isLight);
  const [addingUser, setAddingUser] = useState(false);

  // On a phone the menu covers the page, so it closes once you have chosen something.
  useEffect(() => {
    if (matchMedia('(max-width: 1023px)').matches) close();
  }, [pathname, close]);

  if (!user) return null;
  return (
    <>
      {isOpen && <button type="button" aria-label="Close menu" onClick={close} className="fixed inset-0 z-40 bg-black/50 lg:hidden" />}
      <aside
        id="menu"
        inert={!isOpen}
        className={`floor fixed inset-y-0 left-0 z-50 flex w-64 flex-col transition-transform duration-200 max-lg:rounded-r-2xl lg:inset-y-3 lg:left-3 lg:rounded-2xl ${isOpen ? 'translate-x-0' : '-translate-x-[110%]'}`}
      >
        <div className="flex items-center gap-3 px-5 pb-5 pt-6">
          <span className="brand-mark" aria-hidden><i /><i /><i /></span>
          <span>
            <span className="block text-2xl font-extrabold uppercase leading-none" style={{ fontStretch: '74%' }}>FitSync</span>
            <span className="block text-xs text-on-surface-variant">{WORKSPACE[user.role]} workspace</span>
          </span>
        </div>

        {user.role === 'ADMIN' && (
          <div className="px-4 pb-4">
            <button type="button" onClick={() => setAddingUser(true)} className="btn-primary w-full">
              <span className="material-symbols-outlined" aria-hidden>person_add</span>New user
            </button>
          </div>
        )}

        <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 pb-4">
          {MENU.map(({ heading, items }) => (
            <div key={heading} className="mb-5">
              <p className="px-3 pb-1.5 text-xs font-semibold text-on-surface-variant">{heading}</p>
              {items
                .filter((item) => !item.roles || item.roles.includes(user.role))
                .map((item) => (
                  <NavLink key={item.path} to={item.path} end={item.path === '/'} className="nav-item">
                    <span className="material-symbols-outlined" aria-hidden>{item.icon}</span>
                    {item.label}
                  </NavLink>
                ))}
            </div>
          ))}
        </nav>

        <div className="border-t border-outline-variant p-3">
          <button type="button" onClick={() => setLight(toggleTheme())} className="nav-item w-full">
            <span className="material-symbols-outlined" aria-hidden>{light ? 'dark_mode' : 'light_mode'}</span>
            {light ? 'Dark theme' : 'Light theme'}
          </button>
          <button type="button" onClick={logout} className="nav-item w-full">
            <span className="material-symbols-outlined" aria-hidden>logout</span>Sign out
          </button>
        </div>
      </aside>
      {addingUser && <NewUserDialog onClose={() => setAddingUser(false)} />}
    </>
  );
};

export default Sidebar;
