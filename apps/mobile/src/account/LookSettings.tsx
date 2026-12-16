import React, { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Image, useColorScheme, View } from 'react-native';
import { BlurTargetView, BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme, type Look } from '../theme';
import { Button, Card, Choice, Section, Text } from '../ui';
import { FILL } from '../ui/glass';
import { PHOTOS } from '../ui/media';
import Slider from '../ui/Slider';

/** A small piece of the app in the look you are choosing, so nothing else has to change yet. */
const Preview: React.FC<{ look: Look; blur: number }> = ({ look, blur }) => {
  const system = useColorScheme();
  const target = useRef<ComponentRef<typeof View> | null>(null);
  const dark = (look.mode === 'system' ? system : look.mode) !== 'light';
  const glass = look.style === 'glass';
  const front = dark ? '#f4f2f0' : '#1b1a1e';
  return (
    <View accessible accessibilityLabel={`Preview: ${glass ? `glass, blur ${blur}` : 'solid'}, ${dark ? 'dark' : 'light'}`} style={{ height: 150, borderRadius: 20, overflow: 'hidden', backgroundColor: dark ? '#151417' : '#f3f1f6' }}>
      <BlurTargetView ref={target} style={FILL}><Image source={PHOTOS.equipment} resizeMode="cover" style={{ width: '100%', height: '100%' }} /></BlurTargetView>
      <View style={{ position: 'absolute', left: 16, right: 16, top: 34, bottom: 34, borderRadius: 41, overflow: 'hidden', borderWidth: 1, borderColor: glass ? 'rgba(255,255,255,0.4)' : dark ? '#37353d' : '#e0dce8', backgroundColor: glass ? 'transparent' : dark ? '#1f1e23' : '#ffffff', alignItems: 'center', justifyContent: 'center' }}>
        {glass && <BlurView intensity={Math.max(1, look.blur)} tint={dark ? 'dark' : 'light'} blurTarget={target} blurMethod="dimezisBlurViewSdk31Plus" style={FILL} />}
        {glass && <LinearGradient colors={dark ? ['rgba(255,255,255,0.22)', 'rgba(20,16,32,0.35)'] : ['rgba(255,255,255,0.8)', 'rgba(255,255,255,0.35)']} style={FILL} />}
        <Text kind="heading" color={front}>{!glass ? 'Solid' : blur === 0 ? 'Clear glass' : `Blur ${blur}`}</Text>
      </View>
    </View>
  );
};

/** Saved on this phone only. You choose first, and the app changes once, when you save. */
const LookSettings: React.FC = () => {
  const { look, setLook } = useTheme();
  const [draft, setDraft] = useState<Look>(look);
  // The number moves with the finger. The preview follows when you let go.
  const [blur, setBlur] = useState(look.blur);
  useEffect(() => {
    setDraft(look);
    setBlur(look.blur);
  }, [look]);
  const changed = draft.style !== look.style || draft.mode !== look.mode || draft.blur !== look.blur;
  const save = async () => {
    // First the button shows that it works, then everything gets its new look at once.
    await new Promise((done) => setTimeout(done, 60));
    setLook(draft);
  };
  return (
    <Section title="Look">
      <Card style={{ gap: 16 }}>
        <Preview look={draft} blur={blur} />
        <Choice options={[{ value: 'glass', label: 'Glass' }, { value: 'solid', label: 'Solid' }]} value={draft.style} onChange={(style) => setDraft({ ...draft, style: style as Look['style'] })} />
        {draft.style === 'glass' && <Slider label="Blur" value={blur} onChange={setBlur} onDone={(next) => { setBlur(next); setDraft({ ...draft, blur: next }); }} />}
        <Choice options={[{ value: 'system', label: 'Auto' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} value={draft.mode} onChange={(mode) => setDraft({ ...draft, mode: mode as Look['mode'] })} />
        <Text kind="small" color="quiet">Only for you, on this phone. Auto follows your phone.</Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {changed && <Button look="plain" label="Undo" onPress={() => { setDraft(look); setBlur(look.blur); }} style={{ flex: 1 }} />}
          <Button icon="check" label={changed ? 'Save look' : 'Saved'} disabled={!changed} onPress={save} style={{ flex: 2 }} />
        </View>
      </Card>
    </Section>
  );
};

export default LookSettings;
