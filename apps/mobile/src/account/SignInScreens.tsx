import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { Role } from '../lib/types';
import type { Props } from '../navigation';
import { FONT } from '../theme';
import type { Tone } from '../theme';
import { Button, Choice, Field, Screen, Text } from '../ui';
import type { Athlete } from '../ui/media';

interface FormProps { title: string; note?: string; athlete?: Athlete; tone?: Tone; back?: boolean; button: string; onSubmit: () => Promise<void>; children: React.ReactNode; links?: { label: string; onPress: () => unknown }[] }

/** Every screen before signing in: some fields, one button, one place for problems. */
const Form: React.FC<FormProps> = ({ title, note, athlete = 'press', tone = 'lilac', back, button, onSubmit, children, links = [] }) => {
  const [problem, setProblem] = useState('');
  const run = async (work: () => unknown) => {
    setProblem('');
    try {
      await work();
    } catch (error) {
      setProblem((error as Error).message);
    }
  };
  return (
    <Screen title={title} athlete={athlete} tone={tone} tall={!back} back={back}>
      <View style={{ gap: 16 }}>
        {!!note && <Text kind="heading">{note}</Text>}
        {children}
        {!!problem && <Text color="danger" accessibilityRole="alert">{problem}</Text>}
        <Button big label={button} onPress={() => run(onSubmit)} />
        {links.map((link) => (
          <Pressable key={link.label} accessibilityRole="link" onPress={() => run(link.onPress)} style={{ minHeight: 44, justifyContent: 'center', alignItems: 'center' }}>
            <Text color="primary" style={{ fontFamily: FONT.bold }}>{link.label}</Text>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
};

interface InputProps { value: string; onChange: (value: string) => void }
const Email: React.FC<InputProps> = ({ value, onChange }) => <Field label="Email" value={value} onChangeText={onChange} keyboardType="email-address" autoCapitalize="none" autoComplete="email" autoCorrect={false} />;
const Password: React.FC<InputProps & { fresh?: boolean }> = ({ value, onChange, fresh }) => <Field label={fresh ? 'New password' : 'Password'} hint={fresh ? '8 characters or more' : undefined} value={value} onChangeText={onChange} secureTextEntry autoCapitalize="none" autoComplete={fresh ? 'new-password' : 'current-password'} />;
const Code: React.FC<InputProps> = ({ value, onChange }) => <Field label="Code from the email" value={value} onChangeText={(text) => onChange(text.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={6} autoComplete="one-time-code" style={{ fontFamily: FONT.bold, fontSize: 24, letterSpacing: 10, textAlign: 'center' }} />;

export const SignInScreen: React.FC<Props<'SignIn'>> = ({ navigation, route }) => {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const submit = () =>
    signIn(email, password).catch((error: ApiError) => {
      if (error.code !== 'ACCOUNT_NOT_VERIFIED') throw error;
      navigation.navigate('Verify', { email: email.trim() });
    });
  const links = [
    { label: 'Create an account', onPress: () => navigation.navigate('SignUp') },
    { label: 'Forgot your password?', onPress: () => navigation.navigate('Forgot', { email }) },
  ];
  return (
    <Form title="FitSync" note={route.params?.message ?? 'Train with a plan. See it work.'} button="Sign in" onSubmit={submit} links={links}>
      <Email value={email} onChange={setEmail} />
      <Password value={password} onChange={setPassword} />
    </Form>
  );
};

export const SignUpScreen: React.FC<Props<'SignUp'>> = ({ navigation }) => {
  const [form, setForm] = useState<{ role: Role; fullName: string; username: string; email: string; password: string }>({ role: 'USER', fullName: '', username: '', email: '', password: '' });
  const submit = async () => {
    await api('POST', '/auth/register', form);
    navigation.replace('Verify', { email: form.email.trim() });
  };
  return (
    <Form back athlete="hammer" tone="peach" title="Join" button="Create account" onSubmit={submit}>
      <Choice options={[{ value: 'USER', label: 'I train' }, { value: 'TRAINER', label: 'I coach people' }]} value={form.role} onChange={(role) => setForm({ ...form, role: role as Role })} />
      <Field label="Full name" value={form.fullName} onChangeText={(fullName) => setForm({ ...form, fullName })} autoComplete="name" />
      <Field label="Username" value={form.username} onChangeText={(username) => setForm({ ...form, username })} autoCapitalize="none" autoCorrect={false} />
      <Email value={form.email} onChange={(email) => setForm({ ...form, email })} />
      <Password fresh value={form.password} onChange={(password) => setForm({ ...form, password })} />
    </Form>
  );
};

export const VerifyScreen: React.FC<Props<'Verify'>> = ({ navigation, route }) => {
  const { email } = route.params;
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const submit = async () => {
    await api('POST', '/auth/verify', { email, code });
    navigation.popTo('SignIn', { message: 'Your email is verified. Sign in to start.' });
  };
  const resend = () => api('POST', '/auth/send-verification', { email }).then(() => setSent(true));
  return (
    <Form back athlete="curls" tone="mint" title="Inbox" note={`We sent 6 digits to ${email}. They work for 15 minutes.`} button="Verify" onSubmit={submit} links={[{ label: sent ? 'A new code is on its way' : 'Send a new code', onPress: resend }]}>
      <Code value={code} onChange={setCode} />
    </Form>
  );
};

export const ForgotScreen: React.FC<Props<'Forgot'>> = ({ navigation, route }) => {
  const [email, setEmail] = useState(route.params?.email ?? '');
  const submit = async () => {
    await api('POST', '/auth/forgot-password', { email: email.trim() });
    navigation.navigate('Reset', { email: email.trim() });
  };
  return (
    <Form back athlete="kettlebell" tone="chalk" title="Reset" note="We send a code to your email." button="Send the code" onSubmit={submit}>
      <Email value={email} onChange={setEmail} />
    </Form>
  );
};

export const ResetScreen: React.FC<Props<'Reset'>> = ({ navigation, route }) => {
  const { email } = route.params;
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const submit = async () => {
    await api('POST', '/auth/reset-password', { email, code, newPassword });
    navigation.popTo('SignIn', { message: 'Your password is changed. Sign in with the new one.' });
  };
  return (
    <Form back athlete="kettlebell" tone="chalk" title="Reset" note={`If ${email} has an account, the code is in its inbox.`} button="Change password" onSubmit={submit}>
      <Code value={code} onChange={setCode} />
      <Password fresh value={newPassword} onChange={setNewPassword} />
    </Form>
  );
};
