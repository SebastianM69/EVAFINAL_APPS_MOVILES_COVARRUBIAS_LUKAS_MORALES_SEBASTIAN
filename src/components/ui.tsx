import { Children, useEffect, useState, type ComponentRef, type PropsWithChildren, type ReactNode, type Ref } from 'react';
import {
  AccessibilityInfo, ActivityIndicator, codegenNativeCommands, Image, KeyboardAvoidingView, Platform, Pressable,
  ScrollView, StyleSheet, Text, TextInput, View, type HostInstance, type StyleProp, type TextInputProps, type TextStyle,
  type ViewStyle,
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
  status: { color: colors.teal, fontSize: 15, lineHeight: 21, fontWeight: '600' },
  button: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16,
    paddingVertical: 12, minHeight: 50, borderRadius: 14, gap: 8, maxWidth: '100%' },
  buttonText: { flexShrink: 1, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  focus: { outlineColor: colors.blue, outlineOffset: 2, outlineWidth: 3 },
});

export function Page({ children, scrollRef, onLayout, footer }: PropsWithChildren<{
  scrollRef?: Ref<ComponentRef<typeof ScrollView>>; onLayout?: () => void; footer?: ReactNode;
}>) {
  return <SafeAreaView style={s.safe}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.safe}>
      <ScrollView ref={scrollRef} onLayout={onLayout} contentContainerStyle={s.page} keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets>
        {children}
      </ScrollView>
      {footer}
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

const icons = {
  buscar: require('../assets/buscar.png'),
  actualizar: require('../assets/actualizar.png'),
  crear: require('../assets/crear.png'),
  volver: require('../assets/volver.png'),
};

type ButtonProps = {
  label: string; onPress: () => void; tone?: keyof typeof tones; busy?: boolean; disabled?: boolean;
  selected?: boolean; expanded?: boolean; accessibilityLabel?: string; icon?: keyof typeof icons; style?: StyleProp<ViewStyle>;
  ref?: Ref<ComponentRef<typeof Pressable>>; accessibilityHint?: string; takeFocus?: boolean;
};
export function Button({ label, onPress, tone = 'primary', busy, disabled, selected, expanded, accessibilityLabel, accessibilityHint, icon, style, ref, takeFocus }: ButtonProps) {
  const [focused, setFocused] = useState(false);
  const [backgroundColor, color] = tones[tone];
  const foreground = disabled && !busy ? colors.muted : color;
  // En Android, focusable permite tabular pero no transfiere el foco al desmontar el formulario.
  // Sin esa transferencia, Gboard conserva el último campo y se reabre al pulsar Tab.
  return <Pressable ref={ref} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} accessibilityHint={accessibilityHint}
    accessibilityState={{ disabled: !!(busy || disabled), busy: !!busy, selected, expanded }}
    hasTVPreferredFocus={Platform.OS === 'android' && takeFocus}
    disabled={busy || disabled} onPress={onPress} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
    style={({ pressed }) => [s.button, { backgroundColor, opacity: pressed ? 0.75 : 1 },
      tone === 'plain' && { paddingHorizontal: 4 }, style, disabled && !busy && { backgroundColor: colors.tint }, focused && s.focus]}>
    {busy && <ActivityIndicator color={color} />}
    {!busy && icon && <Image accessible={false} source={icons[icon]} tintColor={foreground} style={{ width: 20, height: 20 }} />}
    <Text style={[s.buttonText, { color: foreground }]}>{label}</Text>
  </Pressable>;
}

export type FocusTarget = HostInstance;

export function focusAccessibility(target: FocusTarget | null | undefined) {
  if (!target) return;
  requestAnimationFrame(() => {
    if (target.isConnected) AccessibilityInfo.sendAccessibilityEvent(target, 'focus');
  });
}

function useAnnouncement(children: ReactNode) {
  const text = Children.toArray(children)
    .filter((child): child is string | number => typeof child === 'string' || typeof child === 'number')
    .map(String).join(' ').trim();
  useEffect(() => {
    if (Platform.OS === 'ios' && text) AccessibilityInfo.announceForAccessibility(text);
  }, [text]);
}

export function Message({ children }: PropsWithChildren) {
  useAnnouncement(children);
  return <Text accessibilityRole="alert" accessibilityLiveRegion="assertive" style={s.error}>{children}</Text>;
}

export function Status({ children, style }: PropsWithChildren<{ style?: StyleProp<TextStyle> }>) {
  useAnnouncement(children);
  return <Text accessibilityRole="status" accessibilityLiveRegion="polite" style={[s.status, style]}>{children}</Text>;
}

// Al salir con Tab, React Native ya olvidó el campo y Keyboard.dismiss() no llega a Android.
const androidInput = codegenNativeCommands<{ blur(input: HostInstance): void }>({ supportedCommands: ['blur'] });

function closeKeyboardAfterBlur(input: HostInstance | number) {
  if (Platform.OS !== 'android' || typeof input === 'number') return;
  requestAnimationFrame(() => {
    // De un campo a otro, mantener el teclado del nuevo destino.
    if (input.isConnected && !TextInput.State.currentlyFocusedInput()) androidInput.blur(input);
  });
}

type InputProps = TextInputProps & { error?: string; ref?: Ref<ComponentRef<typeof TextInput>> };

export function Input({ error, ...props }: InputProps) {
  const [focused, setFocused] = useState(false);
  return <TextInput placeholderTextColor={colors.muted} selectionColor={colors.blue} {...props}
    accessibilityHint={error || props.accessibilityHint}
    onFocus={event => { setFocused(true); props.onFocus?.(event); }}
    onBlur={event => {
      setFocused(false);
      closeKeyboardAfterBlur(event.currentTarget);
      props.onBlur?.(event);
    }}
    style={[s.input, props.style, props.multiline && { minHeight: 90, textAlignVertical: 'top' },
      !!error && { borderColor: colors.red }, focused && s.focus]} />;
}

export function Field({ label, hint, ...props }: InputProps & { label: string; hint?: string }) {
  return <View style={{ gap: 6 }}>
    <Text style={s.label}>{label}</Text>
    {hint && <Text style={s.muted}>{hint}</Text>}
    <Input accessibilityLabel={label} accessibilityHint={hint} {...props} />
    {props.error && <Message>{props.error}</Message>}
  </View>;
}

export function Request({ pending, error, reload, children }: {
  pending: boolean; error?: unknown; reload: () => void; children?: ReactNode;
}) {
  if (pending) return <View style={s.inline}>
    <ActivityIndicator color={colors.blue} accessibilityLabel="Cargando" /><Status>Cargando…</Status>
  </View>;
  if (error) return <View style={s.group}>
    <Message>{explain(error)}</Message><Button label="Reintentar" tone="secondary" onPress={reload} />
  </View>;
  return children;
}
