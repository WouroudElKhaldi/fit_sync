import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AuthPage, { AUTH_LINK } from '../components/AuthPage';
import { useAuth } from '../context/AuthContext';

const Login: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const message = (useLocation().state as { message?: string } | null)?.message;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  return (
    <AuthPage
      wall={{ word: 'Stronger', athlete: 'press', tone: 'lilac' }}
      title="Sign in"
      note={message}
      button="Sign in"
      onSubmit={() => login(email, password)}
      onProblem={(problem) => {
        if (problem.code !== 'ACCOUNT_NOT_VERIFIED') return false;
        navigate('/verify-email', { state: { email } });
        return true;
      }}
      footer={<>New here? <Link to="/signup" className={AUTH_LINK}>Create an account</Link></>}
    >
      <label className="label">Email<input className="field" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
      <div className="flex flex-col gap-1.5">
        <label className="label">Password<input className="field" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
        <Link to="/forgot-password" state={{ email }} className={`self-end ${AUTH_LINK}`}>Forgot your password?</Link>
      </div>
    </AuthPage>
  );
};

export default Login;
