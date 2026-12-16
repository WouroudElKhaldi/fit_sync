import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthPage, { AUTH_LINK } from '../components/AuthPage';
import { useAuth } from '../context/AuthContext';

const ROLES = [
  { value: 'TRAINER', label: 'I coach people' },
  { value: 'USER', label: 'I train' },
];

const SignUp: React.FC = () => {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ fullName: '', username: '', email: '', password: '', role: 'TRAINER' });
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: e.target.value });

  return (
    <AuthPage
      wall={{ word: 'Join', athlete: 'hammer', tone: 'peach' }}
      title="Create an account"
      button="Create account"
      onSubmit={async () => {
        await register(form);
        navigate('/verify-email', { state: { email: form.email } });
      }}
      footer={<>Already have one? <Link to="/login" className={AUTH_LINK}>Sign in</Link></>}
    >
      <fieldset className="grid grid-cols-2 gap-2">
        <legend className="sr-only">What do you do?</legend>
        {ROLES.map(({ value, label }) => (
          <label key={value} className="flex min-h-11 items-center justify-center rounded-md border border-outline-variant font-semibold has-checked:border-primary has-checked:bg-primary-container has-focus-visible:outline-2 has-focus-visible:outline-primary">
            <input type="radio" name="role" value={value} checked={form.role === value} onChange={set('role')} className="sr-only" />{label}
          </label>
        ))}
      </fieldset>
      <label className="label">Full name<input className="field" autoComplete="name" minLength={2} value={form.fullName} onChange={set('fullName')} required /></label>
      <label className="label">Username<input className="field" autoComplete="username" minLength={3} value={form.username} onChange={set('username')} required /></label>
      <label className="label">Email<input className="field" type="email" autoComplete="email" value={form.email} onChange={set('email')} required /></label>
      <label className="label">
        Password
        <input className="field" type="password" autoComplete="new-password" minLength={8} value={form.password} onChange={set('password')} required />
        <span className="text-xs font-normal text-on-surface-variant">8 characters or more</span>
      </label>
    </AuthPage>
  );
};

export default SignUp;
