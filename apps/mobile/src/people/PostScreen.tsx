import type { CommentView, PostPage } from '@fitsync/shared-types';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import Composer from '../chat/Composer';
import { api } from '../lib/api';
import { day, sameDay, time } from '../lib/format';
import { useApi } from '../lib/useApi';
import type { Props } from '../navigation';
import { FONT, useTheme } from '../theme';
import { Avatar, Empty, IconButton, Loading, Problem, Screen, Section, Text } from '../ui';
import Menu from '../ui/Menu';
import { Enter } from '../ui/motion';
import PostCard, { REASONS } from './PostCard';

const Comment: React.FC<{ comment: CommentView; small?: boolean; onReply?: () => void; onMore: () => void; onPerson: () => void }> = ({ comment, small, onReply, onMore, onPerson }) => {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 10, marginLeft: small ? 46 : 0 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${comment.user.fullName}, open profile`} onPress={onPerson}><Avatar name={comment.user.fullName} photo={comment.user.avatar} size={small ? 30 : 36} /></Pressable>
      <View style={{ flex: 1 }}>
        <View style={{ borderRadius: 20, borderTopLeftRadius: 6, paddingHorizontal: 14, paddingVertical: 9, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }}>
          <Text kind="small" style={{ fontFamily: FONT.bold }}>{comment.user.fullName}</Text>
          <Text>{comment.text}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingLeft: 14 }}>
          <Text kind="small" color="faint">{sameDay(comment.createdAt, new Date()) ? time(comment.createdAt) : day(comment.createdAt)}</Text>
          {onReply && <Pressable accessibilityRole="button" hitSlop={6} onPress={onReply} style={{ minHeight: 36, justifyContent: 'center' }}><Text kind="small" color="primary" style={{ fontFamily: FONT.bold }}>Reply</Text></Pressable>}
          <IconButton size={36} icon="more-horiz" label="More" color={colors.faint} onPress={onMore} />
        </View>
      </View>
    </View>
  );
};

const PostScreen: React.FC<Props<'Post'>> = ({ navigation, route }) => {
  const { postId } = route.params;
  const { data, error, reload, refreshing, refresh } = useApi<PostPage>(`/social/posts/${postId}`);
  const [reply, setReply] = useState<CommentView | null>(null);
  const [more, setMore] = useState<CommentView | null>(null);
  const [reporting, setReporting] = useState<CommentView | null>(null);
  const [note, setNote] = useState<string | null>(null);
  if (!data) return <Screen back title="Workout">{error ? <Problem message={error} onRetry={reload} /> : <Loading />}</Screen>;

  const run = (work: Promise<unknown>, done?: string) => work.then(() => { setNote(done ?? null); return reload(); }, (e: Error) => setNote(e.message));
  const row = (comment: CommentView, thread: CommentView, small?: boolean) => (
    <Enter key={comment.id} from={{ y: 8 }}><Comment small={small} comment={comment} onReply={data.canComment ? () => setReply(thread) : undefined} onMore={() => setMore(comment)} onPerson={() => navigation.navigate('Profile', { userId: comment.user.id })} /></Enter>
  );
  return (
    <Screen back photo="equipment" title={data.mine ? 'Your workout' : data.person.fullName.split(' ')[0]} refresh={{ refreshing, refresh }} typing footer={data.canComment ? (
      <Composer
        label="Comment" placeholder={reply ? `Answer ${reply.user.fullName.split(' ')[0]}` : 'Say something nice'} max={1000}
        above={reply && <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 14 }}><Text kind="small" color="quiet" numberOfLines={1} style={{ flex: 1 }}>Answer to {reply.user.fullName}: {reply.text}</Text><IconButton size={36} icon="close" label="No answer" onPress={() => setReply(null)} /></View>}
        onSend={async (text) => { await api('POST', `/social/posts/${postId}/comments`, { text, parentId: reply?.id }); setReply(null); await reload(); return true; }}
      />
    ) : undefined}>
      <PostCard full post={data} onGone={() => navigation.goBack()} />
      {!!note && <Text accessibilityRole="alert" color="quiet">{note}</Text>}
      <Section title="Comments">
        <View style={{ gap: 12 }}>
          {data.thread.map((comment) => <View key={comment.id} style={{ gap: 10 }}>{row(comment, comment)}{comment.replies?.map((answer) => row(answer, comment, true))}</View>)}
          {!data.thread.length && <Empty icon="chat-bubble-outline" title="No comments yet" note={data.canComment ? undefined : 'Comments are closed for this post.'} />}
        </View>
      </Section>
      <Menu open={!!more} onClose={() => setMore(null)} items={more ? [...(more.canDelete ? [{ label: 'Delete this comment', icon: 'delete-outline' as const, danger: true, onPress: () => run(api('DELETE', `/social/comments/${more.id}`)) }] : []), { label: 'Report', icon: 'outlined-flag' as const, danger: true, onPress: () => setTimeout(() => setReporting(more), 220) }] : []} />
      <Menu open={!!reporting} title="What is wrong with it?" onClose={() => setReporting(null)} items={REASONS.map((reason) => ({ label: reason, onPress: () => run(api('POST', '/social/reports', { commentId: reporting!.id, reason }), 'Thank you. We will look at it.') }))} />
    </Screen>
  );
};

export default PostScreen;
