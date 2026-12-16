import React, { useRef, useState } from 'react';
import { FlatList, View } from 'react-native';
import { useTheme } from '../theme';
import { IconButton, Text } from './index';
import { useCalm } from './motion';

interface Props {
  count: number;
  /** What is on page i. Only the pages near the one you see are there. */
  render: (i: number) => React.ReactElement;
  /** What one page is called, like "Page" or "Post" */
  name: string;
  /** There is more than this, it comes when you get near the end */
  more?: boolean;
  onNearEnd?: () => void;
  /** Room between this and the edge of the screen. The pages slide through to the edge. */
  edge?: number;
}
/** Pages you swipe sideways, or go through with the arrows. The place you are stays above them, so it never jumps. */
const Pages: React.FC<Props> = ({ count, render, name, more, onNearEnd, edge = 18 }) => {
  const { colors } = useTheme();
  const calm = useCalm();
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState(0);
  const list = useRef<FlatList<number>>(null);
  const here = Math.min(at, count - 1);
  const arrive = (i: number) => {
    if (i === at) return;
    setAt(i);
    if (more && i >= count - 3) onNearEnd?.();
  };
  const go = (i: number) => {
    list.current?.scrollToOffset({ offset: i * width, animated: !calm });
    arrive(i);
  };
  return (
    <View style={{ gap: 10 }}>
      {count > 1 && (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <IconButton size={44} icon="chevron-left" label={`${name} before`} background={colors.raised} disabled={here === 0} onPress={() => go(here - 1)} />
          <View accessible accessibilityLiveRegion="polite" accessibilityLabel={`${name} ${here + 1} of ${count}${more ? ' or more' : ''}`} style={{ alignItems: 'center', gap: 6 }}>
            <Text kind="small" color="quiet"><Text kind="strong">{here + 1}</Text> of {count}{more ? '+' : ''}</Text>
            <View style={{ width: 120, height: 4, borderRadius: 2, backgroundColor: colors.raised, overflow: 'hidden' }}><View style={{ height: 4, borderRadius: 2, width: `${((here + 1) / count) * 100}%`, backgroundColor: colors.primary }} /></View>
          </View>
          <IconButton size={44} icon="chevron-right" label={`Next ${name.toLowerCase()}`} background={colors.raised} disabled={here >= count - 1} onPress={() => go(here + 1)} />
        </View>
      )}
      <View style={{ marginHorizontal: -edge }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 && (
          <FlatList
            ref={list}
            horizontal
            pagingEnabled
            data={Array.from({ length: count }, (_, i) => i)}
            keyExtractor={String}
            getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
            initialNumToRender={1}
            maxToRenderPerBatch={1}
            windowSize={3}
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => arrive(Math.max(0, Math.min(count - 1, Math.round(e.nativeEvent.contentOffset.x / width))))}
            renderItem={({ item }) => <View style={{ width, paddingHorizontal: edge }}>{render(item)}</View>}
          />
        )}
      </View>
    </View>
  );
};

export default Pages;
