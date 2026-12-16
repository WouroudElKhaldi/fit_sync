import React, { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import AuthPage from '../components/AuthPage';
import { CodeField, ResendCode } from '../components/CodeField';
import { useAuth } from '../context/AuthContext';

const EmailVerification: React.FC = () => {
  const { verifyEmail, sendVerificationCode } = useAuth();
  const navigate = useNavigate();
  const email = (useLocation().state as { email?: string } | null)?.email;
  const [code, setCode] = useState('');
  if (!email) return <Navigate to="/login" replace />;

  return (
    <AuthPage
      wall={{ word: 'Inbox', athlete: 'curls', tone: 'mint' }}
      title="Check your email"
      note={`We sent 6 digits to ${email}. They work for 15 minutes.`}
      button="Verify"
      onSubmit={async () => {
        await verifyEmail(email, code);
        navigate('/login', { state: { message: 'Your email is verified. You can sign in now.' } });
      }}
      footer={<ResendCode onResend={() => sendVerificationCode(email)} />}
    >
      <CodeField value={code} onChange={setCode} />
    </AuthPage>
  );
};

export default EmailVerification;
