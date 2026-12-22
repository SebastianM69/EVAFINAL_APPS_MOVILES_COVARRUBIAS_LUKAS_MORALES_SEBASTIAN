import { useState, type ComponentRef, type PropsWithChildren, type ReactNode, type Ref } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet,
  Text, TextInput, View, type TextInputProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { explain } from '@/data/client';

export const colors = {
  ink: '#14274D', muted: '#495A76', blue: '#3549B8', teal: '#00685F', paper: '#F3F6FF',
  white: '#FFFFFF', line: '#7786A4', tint: '#E1E7FF', apricot: '#FFB58F', red: '#A52942',
};
export const display = 'SpaceGrotesk_700Bold';
export const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  page: { paddingHorizontal: 20, paddingVertical: 16, gap: 18, width: '100%', alignSelf: 'center', maxWidth: 640 },
  title: { fontFamily: display, fontSize: 32, letterSpacing: -1, color: colors.ink },
  heading: { fontFamily: display, fontSize: 22, color: colors.ink, letterSpacing: -0.5 },
  body: { fontSize: 16, color: colors.ink, lineHeight: 23 },
  muted: { fontSize: 15, lineHeight: 21, color: colors.muted },
  label: { color: colors.ink, fontSize: 16, fontWeight: '600' },
  tag: { color: colors.teal, fontWeight: '700', letterSpacing: 0.8, fontSize: 13, textTransform: 'uppercase' },
  inline: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  group: { gap: 12 },
  panel: { padding: 16, borderRadius: 18, backgroundColor: colors.white, gap: 12 },
  input: { paddingVertical: 12, paddingHorizontal: 14, minHeight: 52, borderRadius: 12, fontSize: 17,
    borderColor: colors.line, borderWidth: 1, backgroundColor: colors.white, color: colors.ink },
  error: { color: colors.red, fontSize: 15, lineHeight: 21, fontWeight: '600' },
  button: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16,
    paddingVertical: 12, minHeight: 50, borderRadius: 14, gap: 8, maxWidth: '100%' },
  buttonText: { flexShrink: 1, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  focus: { outlineColor: colors.blue, outlineOffset: 2, outlineWidth: 3 },
});

export function Page({ children, scrollRef }: PropsWithChildren<{ scrollRef?: Ref<ComponentRef<typeof ScrollView>> }>) {
  return <SafeAreaView style={s.safe}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.safe}>
      <ScrollView ref={scrollRef} contentContainerStyle={s.page} keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

export function Heading({ children }: PropsWithChildren) {
  return <Text accessibilityRole="header" style={s.title}>{children}</Text>;
}

const tones = {
  primary: [colors.blue, colors.white], danger: [colors.red, colors.white],
  secondary: [colors.tint, colors.ink], plain: ['transparent', colors.blue],
} as const;

type ButtonProps = {
  label: string; onPress: () => void; tone?: keyof typeof tones; busy?: boolean; disabled?: boolean;
  selected?: boolean; accessibilityLabel?: string;
};
export function Button({ label, onPress, tone = 'primary', busy, disabled, selected, accessibilityLabel }: ButtonProps) {
  const [focused, setFocused] = useState(false);
  const [backgroundColor, color] = tones[tone];
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label}
    accessibilityState={{ disabled: !!(busy || disabled), busy: !!busy, selected }}
    disabled={busy || disabled} onPress={onPress} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
    style={({ pressed }) => [s.button, { backgroundColor, opacity: pressed ? 0.75 : 1 },
      tone === 'plain' && { paddingHorizontal: 4 }, disabled && !busy && { backgroundColor: colors.tint }, focused && s.focus]}>
    {busy && <ActivityIndicator color={color} />}
    <Text style={[s.buttonText, { color: disabled && !busy ? colors.muted : color }]}>{label}</Text>
  </Pressable>;
}

export function Message({ children }: PropsWithChildren) {
  return <Text accessibilityRole="alert" accessibilityLiveRegion="assertive" style={s.error}>{children}</Text>;
}

export function Field({ label, hint, error, ...props }: TextInputProps & {
  label: string; hint?: string; error?: string;
}) {
  const [focused, setFocused] = useState(false);
  return <View style={{ gap: 6 }}>
    <Text style={s.label}>{label}</Text>
    {hint && <Text style={s.muted}>{hint}</Text>}
    <TextInput accessibilityLabel={label} accessibilityHint={error || hint}
      placeholderTextColor={colors.muted} selectionColor={colors.blue} {...props}
      onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      style={[s.input, props.multiline && { minHeight: 90, textAlignVertical: 'top' },
        !!error && { borderColor: colors.red }, focused && s.focus]} />
    {error && <Message>{error}</Message>}
  </View>;
}

export function Request({ pending, error, reload, children }: {
  pending: boolean; error?: unknown; reload: () => void; children?: ReactNode;
}) {
  if (pending) return <View style={s.inline} accessibilityLiveRegion="polite">
    <ActivityIndicator color={colors.blue} /><Text style={s.muted}>Cargando…</Text>
  </View>;
  if (error) return <View style={s.group}>
    <Message>{explain(error)}</Message><Button label="Reintentar" tone="secondary" onPress={reload} />
  </View>;
  return children;
}
