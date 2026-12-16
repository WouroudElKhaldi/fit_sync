import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AuthPage, { AUTH_LINK } from '../components/AuthPage';
import { useAuth } from '../context/AuthContext';

const ForgotPassword: React.FC = () => {
  const { forgotPassword } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState((useLocation().state as { email?: string } | null)?.email ?? '');
  return (
    <AuthPage
      wall={{ word: 'Reset', athlete: 'kettlebell', tone: 'chalk' }}
      title="Forgot your password?"
      note="We send a code to your email so you can choose a new one."
      button="Send the code"
      onSubmit={async () => {
        await forgotPassword(email);
        navigate('/reset-password', { state: { email } });
      }}
      footer={<Link to="/login" className={AUTH_LINK}>Back to sign in</Link>}
    >
      <label className="label">Email<input className="field" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
    </AuthPage>
  );
};

export default ForgotPassword;
