import { ALBUM_PAGE, type PostView } from '@fitsync/shared-types';
import { useNavigation } from '@react-navigation/native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import React, { memo } from 'react';
import { Pressable, View } from 'react-native';
import { mediaUrl } from '../lib/api';
import { count as counted, day, dayInText, weight } from '../lib/format';
import { useApi } from '../lib/useApi';
import Figure from '../library/Figure';
import { FONT, INK, onFloor, TONES } from '../theme';
import { Card, Empty, Icon, Loading, Problem, Text, type IconName } from '../ui';
import { FILL } from '../ui/glass';
import Pages from '../ui/Pages';

const HEIGHT = 196;
const GAP = 12;

/** A workout as a small poster. */
const Tile = memo<{ post: PostView; onPress: () => void }>(({ post: { facts, ...post }, onPress }) => {
  const { image, move, equipment } = facts.cover;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${facts.title}, ${dayInText(post.createdAt)}, ${counted(post.likes, 'like')}. Open`} onPress={onPress} style={({ pressed }) => ({ width: '48.3%', height: HEIGHT, borderRadius: 24, overflow: 'hidden', backgroundColor: '#17131f', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      {image ? <Image source={{ uri: mediaUrl(image.url) }} contentFit="cover" transition={200} accessible={false} style={FILL} /> : (
        <View style={[FILL, { alignItems: 'center', paddingTop: 6 }]}>
          <LinearGradient start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} colors={['#5a45a8', '#2a2146']} style={FILL} />
          {move ? <Figure move={move} equipment={equipment} height={120} onTone="light" still /> : <Icon name="fitness-center" size={72} color="rgba(255,255,255,0.35)" />}
        </View>
      )}
      <LinearGradient pointerEvents="none" colors={['rgba(23,19,31,0.1)', 'rgba(23,19,31,0.1)', 'rgba(23,19,31,0.94)']} locations={[0, 0.3, 0.86]} style={FILL} />
      {facts.records.length > 0 && <View style={{ position: 'absolute', right: 10, top: 10, width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: TONES.peach }}><Icon name="emoji-events" size={19} color={INK} /></View>}
      <View style={{ position: 'absolute', left: 12, right: 12, bottom: 10 }}>
        <Text kind="wall" color="#ffffff" numberOfLines={2} style={{ fontSize: 24, lineHeight: 24 }}>{facts.title}</Text>
        <Text color={TONES.lilac} numberOfLines={1} style={{ fontFamily: FONT.bold, fontSize: 14, lineHeight: 20 }}>{facts.volume > 0 ? `${weight(facts.volume)} lifted` : `${facts.minutes} min`}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text kind="small" color={onFloor.quiet} style={{ fontSize: 12, lineHeight: 16 }}>{day(post.createdAt)}</Text>
          {post.likes > 0 && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}><Icon name="favorite" size={13} color="#ff6f91" /><Text kind="small" color="#ffffff" style={{ fontSize: 12, lineHeight: 16 }}>{post.likes}</Text></View>}
        </View>
      </View>
    </Pressable>
  );
});
Tile.displayName = 'Tile';

const Page: React.FC<{ path: string; height: number }> = ({ path, height }) => {
  const navigation = useNavigation();
  const { data, error, reload } = useApi<PostView[]>(path);
  return (
    <View style={{ minHeight: height, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignContent: 'flex-start', rowGap: GAP }}>
      {data?.map((post) => <Tile key={post.id} post={post} onPress={() => navigation.navigate('Post', { postId: post.id })} />)}
      {!data && <View style={{ width: '100%' }}>{error ? <Problem message={error} onRetry={reload} /> : <Loading />}</View>}
    </View>
  );
};

/** All posts of one person, six at a time. The page stays as long as it is, with 3 posts or with 300. */
const Album: React.FC<{ userId: string; count: number; empty: { icon: IconName; title: string; note?: string } }> = ({ userId, count, empty }) => {
  if (!count) return <Card><Empty {...empty} /></Card>;
  const rows = Math.ceil(Math.min(count, ALBUM_PAGE) / 2);
  const height = rows * HEIGHT + (rows - 1) * GAP;
  return <Pages name="Page" count={Math.ceil(count / ALBUM_PAGE)} render={(i) => <Page path={`/social/people/${userId}/posts?page=${i}`} height={height} />} />;
};

export default Album;
