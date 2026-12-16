import React, { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Image, View } from 'react-native';
import { BlurTargetView, BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme, type Look } from '../theme';
import { Card, Choice, Section, Text } from '../ui';
import { FILL } from '../ui/glass';
import { PHOTOS } from '../ui/media';
import Slider from '../ui/Slider';

/** A photo with a piece of glass on it, so you see what the slider does. */
const Preview: React.FC<{ blur: number }> = ({ blur }) => {
  const { colors } = useTheme();
  const target = useRef<ComponentRef<typeof View> | null>(null);
  return (
    <View accessible accessibilityLabel="Preview of the glass" style={{ height: 150, borderRadius: 20, overflow: 'hidden' }}>
      <BlurTargetView ref={target} style={FILL}><Image source={PHOTOS.equipment} resizeMode="cover" style={{ width: '100%', height: '100%' }} /></BlurTargetView>
      <View style={{ position: 'absolute', left: 16, right: 16, top: 34, bottom: 34, borderRadius: 41, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)', alignItems: 'center', justifyContent: 'center' }}>
        <BlurView intensity={Math.max(1, blur)} tint={colors.isDark ? 'dark' : 'light'} blurTarget={target} blurMethod="dimezisBlurViewSdk31Plus" style={FILL} />
        <LinearGradient colors={colors.isDark ? ['rgba(255,255,255,0.22)', 'rgba(20,16,32,0.35)'] : ['rgba(255,255,255,0.8)', 'rgba(255,255,255,0.35)']} style={FILL} />
        <Text kind="heading">{blur === 0 ? 'Clear glass' : `Blur ${blur}`}</Text>
      </View>
    </View>
  );
};

/** Saved on this phone only. */
const LookSettings: React.FC = () => {
  const { look, setLook } = useTheme();
  // The preview moves with the finger. The rest of the app follows when you let go.
  const [blur, setBlur] = useState(look.blur);
  useEffect(() => setBlur(look.blur), [look.blur]);
  return (
    <Section title="Look">
      <Card style={{ gap: 16 }}>
        <Choice options={[{ value: 'glass', label: 'Glass' }, { value: 'solid', label: 'Solid' }]} value={look.style} onChange={(style) => setLook({ style: style as Look['style'] })} />
        {look.style === 'glass' && (
          <View style={{ gap: 8 }}>
            <Preview blur={blur} />
            <Slider label="Blur" value={blur} onChange={setBlur} onDone={(next) => setLook({ blur: next })} />
          </View>
        )}
        <Choice options={[{ value: 'system', label: 'Auto' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} value={look.mode} onChange={(mode) => setLook({ mode: mode as Look['mode'] })} />
        <Text kind="small" color="quiet">Only for you, on this phone. Auto follows your phone.</Text>
      </Card>
    </Section>
  );
};

export default LookSettings;
