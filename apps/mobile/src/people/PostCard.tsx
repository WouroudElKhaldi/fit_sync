import { levelsOf, type PostView } from '@fitsync/shared-types';
import { useNavigation } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import React, { memo, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, View } from 'react-native';
import { api, mediaUrl } from '../lib/api';
import { clock, count, day, dayInText, time, weight } from '../lib/format';
import BodyMap from '../library/BodyMap';
import Figure from '../library/Figure';
import { FONT, INK, ON_TONE, onFloor, TONES, useTheme } from '../theme';
import { Avatar, Card, confirm, Icon, IconButton, Text } from '../ui';
import { FILL, Shine } from '../ui/glass';
import Menu from '../ui/Menu';
import { useCalm } from '../ui/motion';

const BIG = { fontFamily: FONT.wall, letterSpacing: -0.5 } as const;
export const REASONS = ['It is rude or bullying', 'It is spam', 'It is dangerous advice', 'Something else'];

const Fact: React.FC<{ value: string; label: string }> = ({ value, label }) => (
  <View style={{ flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.08)' }}>
    <Text color="#ffffff" numberOfLines={1} style={{ ...BIG, fontSize: 26, lineHeight: 28 }}>{value}</Text>
    <Text kind="small" color={onFloor.quiet} style={{ fontSize: 12, lineHeight: 15 }}>{label}</Text>
  </View>
);

/** The heart jumps once and leaves a ring behind. */
const Heart: React.FC<{ on: boolean; likes: number; onPress: () => void }> = ({ on, likes, onPress }) => {
  const { colors } = useTheme();
  const calm = useCalm();
  const jump = useRef(new Animated.Value(1)).current;
  const ring = useRef(new Animated.Value(1)).current;
  const press = () => {
    onPress();
    if (on || calm) return;
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    jump.setValue(0.6);
    ring.setValue(0);
    Animated.parallel([Animated.spring(jump, { toValue: 1, stiffness: 260, damping: 9, mass: 0.7, useNativeDriver: true }), Animated.timing(ring, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true })]).start();
  };
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`Like, ${count(likes, 'like')}`} onPress={press} style={{ flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 48, paddingHorizontal: 12 }}>
      <View>
        <Animated.View pointerEvents="none" style={{ position: 'absolute', left: -8, top: -8, width: 40, height: 40, borderRadius: 20, borderWidth: 3, borderColor: '#ff6f91', opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.8, 0] }), transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.25] }) }] }} />
        <Animated.View style={{ transform: [{ scale: jump }] }}><Icon name={on ? 'favorite' : 'favorite-border'} color={on ? '#ff6f91' : colors.text} /></Animated.View>
      </View>
      <Text kind="strong">{likes}</Text>
    </Pressable>
  );
};

/** A finished workout as a poster: one exercise of it on top, then the numbers and the muscles. */
export const Poster: React.FC<{ post: PostView; full?: boolean }> = ({ post: { facts }, full }) => {
  const steps = levelsOf(Object.fromEntries(facts.muscles.map((m) => [m.id, m.sets])));
  const levels: Record<string, number> = {};
  for (const m of facts.muscles) for (const part of m.map) levels[part] = Math.max(levels[part] ?? 0, steps[m.id]);
  const lifted = facts.volume > 0;
  const record = facts.records[0];
  const tone = record ? TONES.peach : lifted ? TONES.lilac : TONES.mint;
  const { image, move, equipment } = facts.cover;
  return (
    <View style={{ borderRadius: 26, overflow: 'hidden', backgroundColor: '#17131f' }}>
      <LinearGradient start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} colors={['#3b2c70', '#1c1728', '#17131f']} locations={[0, 0.6, 1]} style={FILL} />
      <View style={{ height: 190, overflow: 'hidden' }}>
        {image ? <Image source={{ uri: mediaUrl(image.url) }} contentFit="cover" transition={220} accessible={false} style={FILL} /> : (
          <View style={[FILL, { alignItems: 'flex-end', justifyContent: 'center', paddingRight: 8 }]}>
            <LinearGradient start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} colors={['#5a45a8', '#2a2146']} style={FILL} />
            {move ? <Figure move={move} equipment={equipment} height={186} onTone="light" still={!full} /> : <Icon name="fitness-center" size={96} color="rgba(255,255,255,0.35)" />}
          </View>
        )}
        <LinearGradient colors={['rgba(23,19,31,0.35)', 'rgba(23,19,31,0)', 'rgba(23,19,31,0.96)']} locations={[0, 0.35, 1]} style={FILL} />
        <Shine run={1} delay={500} strength={0.3} />
        <View style={{ position: 'absolute', left: 16, top: 14, flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 10, paddingRight: 14, paddingVertical: 5, borderRadius: 18, backgroundColor: tone }}>
          <Icon name={record ? 'emoji-events' : 'check-circle'} size={18} color={INK} />
          <Text kind="small" color={INK} style={{ fontFamily: FONT.bold }}>{record ? (facts.records.length > 1 ? `${facts.records.length} new records` : 'New record') : 'Workout done'}</Text>
        </View>
        <Text kind="wall" color="#ffffff" numberOfLines={2} style={{ position: 'absolute', left: 16, right: 16, bottom: 4, fontSize: 40, lineHeight: 40 }}>{facts.title}</Text>
      </View>
      <View style={{ padding: 16, paddingTop: 8, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text color={tone} numberOfLines={1} adjustsFontSizeToFit style={{ ...BIG, fontSize: 64, lineHeight: 64 }}>{lifted ? weight(facts.volume) : `${facts.minutes} min`}</Text>
            <Text color="#ffffff">{lifted ? 'lifted' : 'of training'}</Text>
            {!!facts.since && facts.since.volume !== 0 && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
                <Icon name={facts.since.volume > 0 ? 'trending-up' : 'trending-down'} size={18} color={facts.since.volume > 0 ? TONES.mint : onFloor.quiet} />
                <Text kind="small" color={facts.since.volume > 0 ? TONES.mint : onFloor.quiet} style={{ flex: 1 }}>{Math.abs(facts.since.volume)}% {facts.since.volume > 0 ? 'more' : 'less'} than last time</Text>
              </View>
            )}
          </View>
          <BodyMap onDark height={168} levels={levels} label={`Trained: ${facts.muscles.slice(0, 4).map((m) => m.name).join(', ')}`} />
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Fact value={String(facts.sets)} label="sets" />
          {facts.reps > 0 && <Fact value={String(facts.reps)} label="reps" />}
          {lifted && <Fact value={String(facts.minutes)} label="minutes" />}
          <Fact value={`~${facts.calories}`} label="kcal" />
        </View>
        {facts.records.slice(0, full ? 9 : 1).map((r) => (
          <View key={r.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18, backgroundColor: TONES.peach }}>
            <Icon name="emoji-events" color={INK} />
            <Text kind="small" color={INK} numberOfLines={2} style={{ flex: 1, fontFamily: FONT.bold }}>{r.name}</Text>
            <View style={{ alignItems: 'flex-end' }}><Text color={INK} style={{ ...BIG, fontSize: 26, lineHeight: 27 }}>{r.weight} kg</Text><Text kind="small" color={ON_TONE.quiet} style={{ fontSize: 12, lineHeight: 14 }}>was {r.before} kg</Text></View>
          </View>
        ))}
        {full && (
          <View style={{ gap: 12, marginTop: 4 }}>
            {(facts.workSec > 0 || facts.restSec > 0) && <View style={{ flexDirection: 'row', gap: 8 }}><Fact value={clock(facts.workSec)} label="working" /><Fact value={clock(facts.restSec)} label="resting" /><Fact value={String(Math.round(facts.points))} label="points" /></View>}
            {facts.strongest && <Text color="#ffffff">Strongest: {facts.strongest.name}, {facts.strongest.weight} kg × {facts.strongest.reps}.<Text color={onFloor.quiet}> About {Math.round(facts.strongest.oneRepMax)} kg once{facts.relative ? `, ${facts.relative} × body weight` : ''}.</Text></Text>}
            {facts.exercises.map((e, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 10, borderTopWidth: 1, borderColor: 'rgba(255,255,255,0.12)', paddingTop: 10 }}>
                <Text color="#ffffff" style={{ flex: 1 }}>{e.name}</Text>
                <Text color={onFloor.quiet}>{count(e.sets, 'set')} · {e.seconds ? clock(e.seconds) : e.weight ? `${e.weight} kg × ${e.reps}` : `${e.reps} reps`}</Text>
              </View>
            ))}
            <Text kind="small" color={onFloor.quiet}>Calories and the strongest lift are estimates.</Text>
          </View>
        )}
      </View>
    </View>
  );
};

/** One post in a list, or the whole page of it with `full`. */
const PostCard: React.FC<{ post: PostView; full?: boolean; onGone?: (id: string) => void }> = ({ post: first, full, onGone }) => {
  const navigation = useNavigation();
  const { colors } = useTheme();
  const [liked, setLiked] = useState({ on: first.liked, likes: first.likes, from: first });
  // A newer answer from the server wins.
  if (liked.from !== first) setLiked({ on: first.liked, likes: first.likes, from: first });
  const [menu, setMenu] = useState<'menu' | 'report' | null>(null);
  const [note, setNote] = useState('');
  const post = first;
  const { person } = post;

  const like = async () => {
    const before = liked;
    setLiked({ ...before, on: !before.on, likes: before.likes + (before.on ? -1 : 1) });
    try {
      const answer = await api<{ liked: boolean; likes: number }>(before.on ? 'DELETE' : 'POST', `/social/posts/${post.id}/like`);
      setLiked({ on: answer.liked, likes: answer.likes, from: before.from });
    } catch {
      setLiked(before);
    }
  };
  const remove = async () => {
    if (!(await confirm('Delete this post?', 'Your workout stays in your progress.', 'Delete'))) return;
    await api('DELETE', `/social/posts/${post.id}`).then(() => onGone?.(post.id), (e: Error) => setNote(e.message));
  };
  const report = (reason: string) => api('POST', '/social/reports', { postId: post.id, reason }).then(() => setNote('Thank you. We will look at it.'), (e: Error) => setNote(e.message));
  const poster = <Poster post={post} full={full} />;

  return (
    <Card style={{ padding: 10, gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 4, paddingBottom: 6 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${person.fullName}, open profile`} onPress={() => navigation.navigate('Profile', { userId: person.id })} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Avatar name={person.fullName} photo={person.avatar} size={42} />
          <View style={{ flex: 1 }}><Text kind="strong" numberOfLines={1}>{post.mine ? 'You' : person.fullName}</Text><Text kind="small" color="quiet">{day(post.createdAt)}, {time(post.createdAt)}</Text></View>
        </Pressable>
        <IconButton icon="more-horiz" label="More" onPress={() => setMenu('menu')} />
      </View>
      {full ? poster : <Pressable accessibilityRole="button" accessibilityLabel={`${post.facts.title}, ${dayInText(post.createdAt)}. Open`} onPress={() => navigation.navigate('Post', { postId: post.id })} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.985 : 1 }] })}>{poster}</Pressable>}
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Heart on={liked.on} likes={liked.likes} onPress={() => void like()} />
        <Pressable accessibilityRole="button" accessibilityLabel={count(post.comments, 'comment')} disabled={full} onPress={() => navigation.navigate('Post', { postId: post.id })} style={{ flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 48, paddingHorizontal: 12 }}>
          <Icon name="chat-bubble-outline" color={colors.text} /><Text kind="strong">{post.comments}</Text>
        </Pressable>
        {!!note && <Text kind="small" color="quiet" accessibilityRole="alert" style={{ flex: 1 }}>{note}</Text>}
      </View>
      <Menu open={menu === 'menu'} onClose={() => setMenu(null)} items={post.mine ? [{ label: 'Delete this post', icon: 'delete-outline', danger: true, onPress: remove }] : [{ label: `See ${person.fullName.split(' ')[0]}'s profile`, icon: 'person-outline', onPress: () => navigation.navigate('Profile', { userId: person.id }) }, { label: 'Report', icon: 'outlined-flag', danger: true, onPress: () => setTimeout(() => setMenu('report'), 220) }]} />
      <Menu open={menu === 'report'} title="What is wrong with it?" onClose={() => setMenu(null)} items={REASONS.map((reason) => ({ label: reason, onPress: () => report(reason) }))} />
    </Card>
  );
};

export default memo(PostCard);
