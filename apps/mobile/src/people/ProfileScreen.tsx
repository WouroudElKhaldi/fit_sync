import { daysOf, type Profile } from '@fitsync/shared-types';
import { useIsFocused } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../lib/api';
import { useUser } from '../lib/auth';
import { count, day } from '../lib/format';
import { useApi } from '../lib/useApi';
import { useWork } from '../lib/useWork';
import type { Props } from '../navigation';
import { FONT, INK, LILAC, onFloor } from '../theme';
import Squares from '../training/Squares';
import { Avatar, BackButton, Button, Card, confirm, Empty, Icon, IconButton, Line, Loading, Note, PhotoFill, Problem, Screen, Section, Text, Veil } from '../ui';
import Menu, { type MenuItem } from '../ui/Menu';
import { Enter } from '../ui/motion';
import FollowButton from './FollowButton';
import Posts from './Posts';

const Count: React.FC<{ value: number | null; label: string; onPress?: () => void }> = ({ value, label, onPress }) => (
  <Pressable accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={`${value ?? 'Hidden'} ${label}`} disabled={!onPress} onPress={onPress} style={({ pressed }) => ({ flex: 1, alignItems: 'center', minHeight: 52, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
    <Text color="#ffffff" style={{ fontFamily: FONT.wall, fontSize: 30, lineHeight: 32 }}>{value ?? '–'}</Text>
    <Text kind="small" color={onFloor.quiet}>{label}</Text>
  </Pressable>
);

const Badge: React.FC<{ icon: 'verified' | 'lock-outline'; label: string }> = ({ icon, label }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 14, paddingLeft: 7, paddingRight: 10, paddingVertical: 3, backgroundColor: icon === 'verified' ? LILAC : 'rgba(255,255,255,0.16)' }}>
    <Icon name={icon} size={16} color={icon === 'verified' ? INK : '#ffffff'} /><Text kind="small" color={icon === 'verified' ? INK : '#ffffff'} style={{ fontFamily: FONT.bold, fontSize: 13, lineHeight: 17 }}>{label}</Text>
  </View>
);

/** Yours, or somebody else's. What you see of others depends on what they allow. */
const ProfileScreen: React.FC<Props<'Profile'>> = ({ navigation, route }) => {
  const user = useUser();
  const userId = route.params?.userId ?? user.id;
  const { top } = useSafeAreaInsets();
  const focused = useIsFocused();
  const { data, error, reload, refreshing, refresh } = useApi<Profile>(`/social/people/${userId}`);
  const [menu, setMenu] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const { note, run } = useWork();
  const days = useMemo(() => daysOf(data?.own?.days ?? []), [data]);
  if (!data) return <Screen back title="Profile">{error ? <Problem message={error} onRetry={reload} /> : <Loading />}</Screen>;

  const { person, counts, relation: r, own } = data;
  const first = person.fullName.split(' ')[0];
  const coach = person.role === 'TRAINER';
  const change = (method: 'POST' | 'DELETE', path: string, done: string) => run(async () => { await api(method, path); await reload(); }, done);
  const list = (which: 'followers' | 'following') => (r.canSee ? () => navigation.navigate('PeopleList', { userId, which }) : undefined);
  const block = async () => {
    if (r.blocked) return change('DELETE', `/messages/block/${userId}`, `${first} is unblocked.`);
    if (await confirm(`Block ${person.fullName}?`, 'You no longer see each other, and you cannot write to each other.', 'Block')) await change('POST', `/messages/block/${userId}`, `${first} is blocked.`);
  };
  const items: MenuItem[] = [
    ...(coach ? [{ label: 'See coach page', icon: 'workspace-premium' as const, onPress: () => navigation.navigate('CoachProfile', { userId }) }] : []),
    ...(r.followsMe === 'ACCEPTED' ? [{ label: 'Remove from my followers', icon: 'person-remove' as const, onPress: () => change('DELETE', `/social/followers/${userId}`, `${first} no longer follows you.`) }] : []),
    { label: r.restricted ? 'Stop restricting' : 'Restrict', note: r.restricted ? undefined : 'They cannot comment, write or challenge you. They are not told.', icon: 'visibility-off', onPress: () => change(r.restricted ? 'DELETE' : 'POST', `/social/restrict/${userId}`, r.restricted ? `${first} is no longer restricted.` : `${first} is restricted.`) },
    { label: r.blocked ? 'Unblock' : 'Block', icon: 'block', danger: !r.blocked, onPress: () => setTimeout(() => void block(), 250) },
  ];

  const header = (
    <View style={{ paddingTop: top + 4, paddingHorizontal: 18, paddingBottom: 18, gap: 14, backgroundColor: onFloor.background, overflow: 'hidden', borderBottomLeftRadius: 34, borderBottomRightRadius: 34 }}>
      {focused && <StatusBar style="light" />}
      <PhotoFill photo={coach ? 'coach' : 'equipment'} shade={['rgba(40,28,78,0.62)', 'rgba(30,24,50,0.68)', 'rgba(20,18,28,0.97)']} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginHorizontal: -8 }}>
        <Veil><BackButton color="#ffffff" /></Veil>
        <Veil>{r.self ? <IconButton icon="settings" label="Settings" color="#ffffff" onPress={() => navigation.navigate('Settings')} /> : <IconButton icon="more-horiz" label="More" color="#ffffff" onPress={() => setMenu(true)} />}</Veil>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <Enter from={{ y: 20 }}><View style={{ padding: 4, borderRadius: 60, borderWidth: 3, borderColor: LILAC }}><Avatar name={person.fullName} photo={person.avatar} size={100} /></View></Enter>
        <View style={{ flex: 1, gap: 6 }}>
          <Text kind="wall" color="#ffffff" accessibilityRole="header" numberOfLines={2} style={{ fontSize: 38, lineHeight: 38 }}>{person.fullName}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
            <Text color={onFloor.quiet} numberOfLines={1}>@{person.username}</Text>
            {coach && <Badge icon="verified" label="Coach" />}
            {!person.isPublic && <Badge icon="lock-outline" label="Private" />}
          </View>
        </View>
      </View>
      {!!person.bio && <Text color="#ffffff">{person.bio}</Text>}
      <View style={{ flexDirection: 'row', borderRadius: 22, paddingVertical: 8, backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)' }}>
        <Count value={counts.followers} label="followers" onPress={list('followers')} />
        <Count value={counts.following} label="following" onPress={list('following')} />
        <Count value={counts.workouts} label="workouts" />
      </View>
      {r.self ? <Button icon="edit" label="Edit profile" onPress={() => navigation.navigate('EditProfile')} /> : r.blocked ? <Button look="plain" label="Unblock" onPress={block} style={{ backgroundColor: '#ffffff' }} /> : (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {(r.canFollow || r.following) && <FollowButton id={userId} name={first} isPublic={person.isPublic} following={r.following} onChange={() => void reload()} onProblem={(text) => void run(() => Promise.reject(new Error(text)))} style={{ flex: 1 }} />}
          {r.canMessage && <Button look="plain" icon="chat-bubble-outline" label="Message" onPress={() => navigation.navigate('Thread', { id: userId, name: person.fullName, photo: person.avatar })} style={{ flex: 1 }} />}
          {r.following === 'ACCEPTED' && <IconButton size={50} icon="emoji-events" label={`Challenge ${first}`} color={INK} background={LILAC} onPress={() => navigation.navigate('NewChallenge', { userId })} />}
        </View>
      )}
    </View>
  );

  return (
    <Screen title={person.fullName} top={header} refresh={{ refreshing, refresh }}>
      <Note note={note} />
      {r.followsMe === 'PENDING' && (
        <Card tone="peach" style={{ gap: 12 }}>
          <Text kind="strong" color={INK}>{first} wants to follow you</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}><Button look="plain" ink label="Decline" onPress={() => change('DELETE', `/social/requests/${userId}`, 'Declined.')} style={{ flex: 1, backgroundColor: 'rgba(31,26,43,0.1)' }} /><Button look="ink" label="Accept" onPress={() => change('POST', `/social/requests/${userId}`, `${first} follows you now.`)} style={{ flex: 1 }} /></View>
        </Card>
      )}
      {own && (
        <Section title={own.streak > 1 ? `${own.streak} weeks in a row` : 'Your year'}>
          <Card><Squares days={days} chosen={chosen} onChoose={setChosen} /></Card>
        </Section>
      )}
      {!!own?.lifts.length && (
        <Section title="Best lifts">
          <Card style={{ paddingVertical: 6 }}>
            {own.lifts.map((lift, i) => (
              <View key={lift.exercise.id}>
                {i > 0 && <Line />}
                <Pressable accessibilityRole="button" onPress={() => navigation.navigate('Exercise', { exerciseId: lift.exercise.id })} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60 }}>
                  <View style={{ flex: 1 }}><Text kind="strong" numberOfLines={1}>{lift.exercise.name}</Text><Text kind="small" color="quiet">{[lift.reps && count(lift.reps, 'rep'), day(lift.achievedAt)].filter(Boolean).join(', ')}</Text></View>
                  <Text style={{ fontFamily: FONT.wall, fontSize: 28, lineHeight: 32 }}>{lift.weight} kg</Text>
                </Pressable>
              </View>
            ))}
          </Card>
          <Text kind="small" color="quiet">Only you see your year and your lifts.</Text>
        </Section>
      )}
      {r.canSee ? (
        <Section title="Workouts"><Posts path={`/social/people/${userId}/posts`} empty={{ icon: 'fitness-center', title: r.self ? 'No finished workouts yet' : `${first} has nothing to show yet`, note: r.self ? 'Finish a planned workout, and it shows up here by itself.' : undefined }} /></Section>
      ) : !r.blocked && <Card><Empty icon="lock-outline" title="This profile is private" note={r.following === 'PENDING' ? `You see the workouts when ${first} accepts.` : 'Follow to see the workouts.'} /></Card>}
      <Menu open={menu} title={person.fullName} items={items} onClose={() => setMenu(false)} />
    </Screen>
  );
};

export default ProfileScreen;
