import { useLayoutEffect, useRef, useState, type ComponentRef } from 'react';
import { Image, Keyboard, type ScrollView, StyleSheet, Text, type TextInput, View } from 'react-native';
import { Button, colors, Field, focusAccessibility, Message, Page, s, Status, type FocusTarget } from '@/components/ui';
import { client, explain } from '@/data/client';
import { changePassword } from '@/data/session';
import { useSubmit } from '@/hooks/useRequest';

const labels = { login: 'Iniciar sesión', register: 'Crear cuenta', recover: 'Enviar código', reset: 'Cambiar contraseña' };
type Mode = keyof typeof labels;

export default function Access() {
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [notice, setNotice] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string; name?: string; code?: string }>({});
  const request = useSubmit();
  const login = mode === 'login';
  const register = mode === 'register';
  const reset = mode === 'reset';
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const lastField = useRef<ComponentRef<typeof TextInput>>(null);
  const headingRef = useRef<FocusTarget>(null);
  const pendingModeFocus = useRef(false);
  useLayoutEffect(() => {
    if (!pendingModeFocus.current) return;
    pendingModeFocus.current = false;
    focusAccessibility(headingRef.current);
  }, [mode]);
  // El teclado puede cambiar de altura después de que el último campo recibe el foco.
  function revealSubmit() {
    if (lastField.current?.isFocused()) scroll.current?.scrollToEnd({ animated: false });
  }
  function switchMode(next: Mode, message = '') {
    Keyboard.dismiss();
    request.clear();
    pendingModeFocus.current = true;
    setMode(next);
    setErrors({});
    setPassword('');
    setCode('');
    setNotice(message);
  }
  function send() {
    Keyboard.dismiss();
    const address = email.trim();
    const invalid: typeof errors = {};
    if (register && !name.trim()) invalid.name = 'Indica tu nombre.';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address)) invalid.email = 'Escribe un correo válido.';
    if (mode === 'reset' && !/^\d{6}$/.test(code)) invalid.code = 'Escribe los seis dígitos.';
    if (mode !== 'recover' && password.length < 8) invalid.password = 'Usa al menos 8 caracteres.';
    setErrors(invalid);
    if (Object.keys(invalid).length) return;
    void request.submit(async () => {
      const { auth } = client();
      if (mode === 'recover') {
        const { error } = await auth.resetPasswordForEmail(address);
        if (error) throw error;
        switchMode('reset');
      } else if (mode === 'reset') {
        await changePassword(address, code, password);
        switchMode('login', 'Contraseña cambiada. Inicia sesión.');
      } else {
        const credentials = { email: address, password };
        const { error, data } = register
          ? await auth.signUp({ ...credentials, options: { data: { nombre: name.trim() } } })
          : await auth.signInWithPassword(credentials);
        if (error) throw error;
        if (!data.session) switchMode('login', 'Revisa tu correo para confirmar el registro.');
      }
    });
  }
  return <Page key={mode} scrollRef={scroll} onLayout={revealSubmit}>
    <View style={[styles.form, reset && styles.resetForm]}>
      {login ? <View style={styles.cover}>
        <Image accessible={false} source={require('../assets/campus.png')} style={styles.campus} />
        <Text ref={headingRef} accessibilityRole="header" style={[s.title, styles.wordmark]}>Agenda universitaria</Text>
        <Text style={[s.body, styles.subtitle]}>Talleres y charlas de tu campus</Text>
      </View> : <>
        <View style={styles.brand}>
          <Image accessible={false} source={require('../assets/marca.png')} style={styles.logo} />
          <Text style={[s.heading, styles.brandName]}>Agenda universitaria</Text>
        </View>
        {mode === 'recover' && <Image accessible={false} source={require('../assets/correo.png')} style={styles.envelope} />}
        <View style={styles.intro}>
          {!register && <Text style={s.tag}>Paso {reset ? 2 : 1} de 2</Text>}
          <Text ref={headingRef} accessibilityRole="header" style={[s.title, styles.heading]}>
            {register ? 'Registro de estudiante' : reset ? 'Cambia tu contraseña' : 'Recupera tu acceso'}
          </Text>
          {mode === 'recover' && <Text style={s.muted}>Escribe el correo de tu cuenta. Te enviaremos un código de seis dígitos.</Text>}
          {reset && <View accessibilityLiveRegion="polite" style={styles.destination}>
            <Text style={s.muted}>Si existe la cuenta, recibirás un código en:</Text>
            <Text style={s.label}>{email.trim()}</Text>
            <Text style={s.muted}>El código vence en 10 minutos.</Text>
          </View>}
        </View>
      </>}
      {!!notice && <Status style={[s.label, styles.notice]}>{notice}</Status>}
      {register && <Field label="Nombre visible" value={name} onChangeText={setName} error={errors.name}
        editable={!request.pending} autoComplete="name" />}
      {reset ? <Field label="Código del correo" inputMode="numeric" maxLength={6} value={code} style={styles.code}
        onChangeText={setCode} error={errors.code} editable={!request.pending} autoComplete="one-time-code" />
        : <Field label="Correo electrónico" keyboardType="email-address" autoCapitalize="none" autoCorrect={false}
          autoComplete="email" value={email} onChangeText={setEmail} error={errors.email} editable={!request.pending}
          style={styles.email} ref={mode === 'recover' ? lastField : undefined} onFocus={revealSubmit}
          returnKeyType={mode === 'recover' ? 'send' : undefined} onSubmitEditing={mode === 'recover' ? send : undefined} />}
      {mode !== 'recover' && <View style={styles.password}>
        <Field ref={lastField} onFocus={revealSubmit} label={reset ? 'Nueva contraseña' : 'Contraseña'}
          value={password} onChangeText={setPassword}
          error={errors.password} secureTextEntry autoCapitalize="none" autoCorrect={false} editable={!request.pending}
          autoComplete={login ? 'current-password' : 'new-password'} hint={login ? undefined : 'Mínimo 8 caracteres'}
          returnKeyType="done" onSubmitEditing={send} />
        {login && <View style={styles.forgot}>
          <Button label="Olvidé mi contraseña" tone="plain" disabled={request.pending} onPress={() => switchMode('recover')} />
        </View>}
      </View>}
      {!!request.error && <Message>{explain(request.error)}</Message>}
      <View style={s.group}>
        <Button label={labels[mode]} onPress={send} busy={request.pending} />
        {login ? <View style={[s.inline, styles.signup]}>
          <Text style={s.muted}>¿No tienes cuenta?</Text>
          <Button label="Crear cuenta" tone="plain" disabled={request.pending} onPress={() => switchMode('register')} />
        </View> : <Button icon="volver" label="Volver al acceso" tone="plain" disabled={request.pending} onPress={() => switchMode('login')} />}
      </View>
    </View>
  </Page>;
}

const styles = StyleSheet.create({
  form: { width: '100%', maxWidth: 440, alignSelf: 'center', gap: 20 },
  resetForm: { paddingBottom: 56 },
  cover: { paddingTop: 12, alignItems: 'center', gap: 5, marginBottom: 6 },
  campus: { width: '100%', height: 'auto', maxWidth: 344, aspectRatio: 324 / 164, resizeMode: 'contain', marginBottom: 6 },
  wordmark: { fontSize: 30, textAlign: 'center' },
  subtitle: { color: colors.muted, textAlign: 'center' },
  brand: { flexDirection: 'row', gap: 10, alignItems: 'center', paddingVertical: 6 },
  brandName: { flexShrink: 1, fontSize: 20 },
  logo: { width: 40, height: 40 },
  envelope: { width: '48%', height: 'auto', maxWidth: 164, aspectRatio: 210 / 138, resizeMode: 'contain', alignSelf: 'center' },
  intro: { gap: 6 },
  heading: { fontSize: 28 },
  destination: { gap: 4, marginTop: 4 },
  email: { fontSize: 16, paddingHorizontal: 12 },
  code: { fontSize: 22, letterSpacing: 6, textAlign: 'center', fontWeight: '600', fontVariant: ['tabular-nums'] },
  notice: { color: colors.teal, backgroundColor: colors.white, padding: 14, borderRadius: 12 },
  password: { gap: 4 },
  forgot: { alignSelf: 'flex-end' },
  signup: { justifyContent: 'center', gap: 2 },
});
