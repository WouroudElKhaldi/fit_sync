import React, { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import AuthPage from '../components/AuthPage';
import { CodeField, ResendCode } from '../components/CodeField';
import { useAuth } from '../context/AuthContext';

const ResetPassword: React.FC = () => {
  const { resetPassword, forgotPassword } = useAuth();
  const navigate = useNavigate();
  const email = (useLocation().state as { email?: string } | null)?.email;
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  if (!email) return <Navigate to="/forgot-password" replace />;

  return (
    <AuthPage
      wall={{ word: 'Reset', athlete: 'kettlebell', tone: 'chalk' }}
      title="Choose a new password"
      note={`If ${email} has an account, a code is in its inbox.`}
      button="Change password"
      onSubmit={async () => {
        await resetPassword({ email, code, newPassword });
        navigate('/login', { state: { message: 'Your password is changed. You can sign in now.' } });
      }}
      footer={<ResendCode onResend={() => forgotPassword(email)} />}
    >
      <CodeField value={code} onChange={setCode} />
      <label className="label">
        New password
        <input className="field" type="password" autoComplete="new-password" minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
        <span className="text-xs font-normal text-on-surface-variant">8 characters or more</span>
      </label>
    </AuthPage>
  );
};

export default ResetPassword;
