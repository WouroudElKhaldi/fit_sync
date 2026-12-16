import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, TextInput, useWindowDimensions, View, type TextInputProps } from 'react-native';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { Role } from '../lib/types';
import type { Props } from '../navigation';
import { FONT, INK, LILAC, onFloor } from '../theme';
import { Button, Icon, IconButton, PhotoFill, Text } from '../ui';
import { useClock } from '../ui/clock';
import { Drop, FILL, Glass, Page, Shine } from '../ui/glass';
import { useInsets } from '../ui/insets';
import KeyboardRoom from '../ui/KeyboardRoom';
import type { Photo } from '../ui/media';
import { Enter } from '../ui/motion';

const SLOGAN = 'Train with a plan. See it work.';

/** The name inside a lilac plate: the first thing you read, on any photo. */
const Logo: React.FC = () => (
  <Enter from={{ y: -24 }} style={{ alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 10 }}>
    <View style={{ width: 58, height: 58, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: LILAC, transform: [{ rotate: '-6deg' }] }}><Icon name="fitness-center" size={34} color={INK} /></View>
    <Text accessibilityRole="header" accessibilityLabel="FitSync" allowFontScaling={false} color="#ffffff" style={{ fontFamily: FONT.wall, fontSize: 66, lineHeight: 70, letterSpacing: -1, textTransform: 'uppercase', textShadowColor: 'rgba(0,0,0,0.55)', textShadowRadius: 18 }}>Fit<Text allowFontScaling={false} color={LILAC} style={{ fontFamily: FONT.wall, fontSize: 66, lineHeight: 70 }}>Sync</Text></Text>
  </Enter>
);

interface FormProps { title?: string; note?: string; photo?: Photo; back?: boolean; button: string; onSubmit: () => Promise<void>; children: React.ReactNode; links?: { label: string; onPress: () => unknown }[] }

/** Every screen before signing in: one photo as tall as the phone, the name on top, the form on glass in the middle. */
const Form: React.FC<FormProps> = ({ title, note, photo = 'equipment', back, button, onSubmit, children, links = [] }) => {
  const navigation = useNavigation();
  const { top, bottom } = useInsets();
  useClock('light');
  const low = useWindowDimensions().height < 700;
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
    <Page style={{ backgroundColor: onFloor.background }} over={
      <View style={FILL}>
      <KeyboardRoom>
        <ScrollView bounces={false} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, paddingTop: top + 4, paddingBottom: Math.max(bottom, 12), paddingHorizontal: 16 }}>
          {/* The same room above and below keeps the box in the middle. On a small phone it shrinks. */}
          <View style={{ flexGrow: 1, flexShrink: 0, flexBasis: 0, minHeight: back ? 138 : 98, justifyContent: back ? 'flex-start' : 'center', paddingVertical: 12 }}>
          {back ? (
            <View style={{ gap: 2 }}>
              <IconButton icon="arrow-back" label="Back" color="#ffffff" background="rgba(20,19,23,0.5)" onPress={() => navigation.goBack()} />
              <Enter from={{ x: -24 }}><Text kind="wall" color="#ffffff" accessibilityRole="header" style={{ fontSize: 60, lineHeight: 60, marginTop: 6, marginLeft: 6, textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 16 }}>{title}</Text></Enter>
            </View>
          ) : <Logo />}
          </View>
          <Enter from={{ y: 40 }} delay={160} style={{ width: '100%', maxWidth: 480, alignSelf: 'center' }}>
            <View style={{ borderRadius: 36, shadowColor: '#8f6bff', shadowOpacity: 0.55, shadowRadius: 38, shadowOffset: { width: 0, height: 14 } }}>
            <Glass dark gloss round={36} solid="rgba(27,26,30,0.96)" style={{ padding: 18, gap: 12 }}>
              <Shine run={1} delay={900} strength={0.3} />
              {!!note && !(low && note === SLOGAN) && <Text kind="strong" color="#ffffff" style={{ textAlign: 'center', marginBottom: 2 }}>{note}</Text>}
              {children}
              {!!problem && <Text color={onFloor.danger} accessibilityRole="alert">{problem}</Text>}
              <Button big ink label={button} onPress={() => run(onSubmit)} style={{ backgroundColor: LILAC, minHeight: 56 }} />
              {links.length > 0 && (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: links.length > 1 ? 'space-between' : 'center', columnGap: 12 }}>
                  {links.map((link) => (
                    <Pressable key={link.label} accessibilityRole="link" onPress={() => run(link.onPress)} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 }}>
                      <Text kind="small" color="#ffffff" style={{ fontFamily: FONT.bold }}>{link.label}</Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </Glass>
            </View>
          </Enter>
          <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0 }} />
        </ScrollView>
      </KeyboardRoom>
      </View>
    }>
      <PhotoFill photo={photo} shade={['rgba(16,13,26,0.72)', 'rgba(16,13,26,0.12)', 'rgba(16,13,26,0.9)']} />
      <LinearGradient pointerEvents="none" colors={['rgba(120,92,240,0.32)', 'rgba(120,92,240,0)']} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: '45%' }} />
    </Page>
  );
};

/** The name of the field stays inside the box, so the whole form fits under the photo. */
const Field: React.FC<TextInputProps & { label: string; hint?: string }> = ({ label, hint, style, secureTextEntry, ...input }) => {
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(false);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 58, borderRadius: 18, borderWidth: 1.5, borderColor: focused ? LILAC : 'rgba(255,255,255,0.3)', backgroundColor: 'rgba(14,10,28,0.42)' }}>
      <View style={{ flex: 1, paddingTop: 8 }}>
        <Text kind="small" color={focused ? LILAC : onFloor.quiet} style={{ fontSize: 12, lineHeight: 15, paddingHorizontal: 15 }}>{label}{hint ? ` · ${hint}` : ''}</Text>
        <TextInput accessibilityLabel={label} {...input} secureTextEntry={secureTextEntry && !shown} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={[{ color: '#ffffff', paddingHorizontal: 15, paddingTop: 1, paddingBottom: 8, fontFamily: FONT.medium, fontSize: 17, minHeight: 32 }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object), style]} />
      </View>
      {secureTextEntry && <IconButton icon={shown ? 'visibility-off' : 'visibility'} label={shown ? 'Hide password' : 'Show password'} color={onFloor.quiet} onPress={() => setShown(!shown)} />}
    </View>
  );
};
const RoleChoice: React.FC<{ value: Role; onChange: (role: Role) => void }> = ({ value, onChange }) => {
  const [width, setWidth] = useState(0);
  const options: [Role, string][] = [['USER', 'I train'], ['TRAINER', 'I coach']];
  return (
    <View accessibilityRole="radiogroup" onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', borderRadius: 24, backgroundColor: 'rgba(12,10,20,0.5)' }}>
      <Drop index={value === 'USER' ? 0 : 1} count={2} width={width} style={{ borderRadius: 24, backgroundColor: LILAC }} />
      {options.map(([role, label]) => <Pressable key={role} accessibilityRole="radio" accessibilityState={{ checked: role === value }} onPress={() => onChange(role)} style={{ flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}><Text kind="strong" color={role === value ? INK : '#ffffff'}>{label}</Text></Pressable>)}
    </View>
  );
};

interface InputProps { value: string; onChange: (value: string) => void }
const Email: React.FC<InputProps> = ({ value, onChange }) => <Field label="Email" value={value} onChangeText={onChange} keyboardType="email-address" autoCapitalize="none" autoComplete="email" autoCorrect={false} />;
const Password: React.FC<InputProps & { fresh?: boolean }> = ({ value, onChange, fresh }) => <Field label={fresh ? 'New password' : 'Password'} hint={fresh ? '8 characters or more' : undefined} value={value} onChangeText={onChange} secureTextEntry autoCapitalize="none" autoComplete={fresh ? 'new-password' : 'current-password'} />;
const Code: React.FC<InputProps> = ({ value, onChange }) => <Field label="Code from the email" value={value} onChangeText={(text) => onChange(text.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={6} autoComplete="one-time-code" style={{ fontFamily: FONT.bold, fontSize: 24, letterSpacing: 10 }} />;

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
    { label: 'Create account', onPress: () => navigation.navigate('SignUp') },
    { label: 'Forgot password?', onPress: () => navigation.navigate('Forgot', { email }) },
  ];
  return (
    <Form note={route.params?.message ?? SLOGAN} button="Sign in" onSubmit={submit} links={links}>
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
    <Form back photo="pull" title="Join" button="Create account" onSubmit={submit}>
      <RoleChoice value={form.role} onChange={(role) => setForm({ ...form, role })} />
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
    <Form back photo="full" title="Inbox" note={`We sent 6 digits to ${email}. They work for 15 minutes.`} button="Verify" onSubmit={submit} links={[{ label: sent ? 'A new code is on its way' : 'Send a new code', onPress: resend }]}>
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
    <Form back photo="deadlift" title="Reset" note="We send a code to your email." button="Send the code" onSubmit={submit}>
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
    <Form back photo="deadlift" title="Reset" note={`If ${email} has an account, the code is in its inbox.`} button="Change password" onSubmit={submit}>
      <Code value={code} onChange={setCode} />
      <Password fresh value={newPassword} onChange={setNewPassword} />
    </Form>
  );
};
