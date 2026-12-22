import { useState } from 'react';
import { Keyboard, StyleSheet, Text, View } from 'react-native';
import { Button, colors, display, Field, Message, Page, s } from '@/components/ui';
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
  const register = mode === 'register';
  function switchMode(next: Mode, message = '') {
    request.clear();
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
        switchMode('reset', 'Si existe la cuenta, recibirás un código válido por 10 minutos.');
      } else if (mode === 'reset') {
        await changePassword(address, code, password);
        switchMode('login', 'Contraseña cambiada. Inicia sesión.');
      } else {
        const login = { email: address, password };
        const { error, data } = register
          ? await auth.signUp({ ...login, options: { data: { nombre: name.trim() } } })
          : await auth.signInWithPassword(login);
        if (error) throw error;
        if (!data.session) switchMode('login', 'Revisa tu correo para confirmar el registro.');
      }
    });
  }
  return <Page>
    <View style={styles.masthead}>
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={styles.campus}>
        <View style={styles.roof} />
        <View style={{ flexDirection: 'row', gap: 5 }}>
          {[0, 1, 2, 3].map(n => <View key={n} style={styles.column} />)}
        </View>
        <View style={styles.base} />
      </View>
      <Text accessibilityRole="header" style={styles.brand}>Agenda{'\n'}universitaria</Text>
      <Text style={styles.sub}>Talleres y charlas de tu campus</Text>
    </View>
    {register && <><Text style={s.heading} accessibilityRole="header">Registro de estudiante</Text>
      <Field label="Nombre visible" value={name} onChangeText={setName} error={errors.name} editable={!request.pending} autoComplete="name" /></>}
    {(mode === 'recover' || mode === 'reset') && <Text style={s.heading} accessibilityRole="header">Recupera tu acceso</Text>}
    {!!notice && <Text accessibilityLiveRegion="polite" style={s.body}>{notice}</Text>}
    <Field label="Correo electrónico" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email"
      value={email} onChangeText={setEmail} error={errors.email} editable={!request.pending && mode !== 'reset'} />
    {mode === 'reset' && <Field label="Código del correo" inputMode="numeric" maxLength={6} value={code}
      onChangeText={setCode} error={errors.code} editable={!request.pending} />}
    {mode !== 'recover' && <Field label={mode === 'reset' ? 'Nueva contraseña' : 'Contraseña'}
      value={password} onChangeText={setPassword} error={errors.password} secureTextEntry autoCapitalize="none"
      autoComplete={mode === 'login' ? 'current-password' : 'new-password'} editable={!request.pending}
      hint={mode === 'login' ? undefined : 'Mínimo 8 caracteres'} returnKeyType="done" onSubmitEditing={send} />}
    {!!request.error && <Message>{explain(request.error)}</Message>}
    <View style={s.group}>
      <Button label={labels[mode]} onPress={send} busy={request.pending} />
      {mode === 'login' ? <>
        <Button label="Crear cuenta" tone="secondary" disabled={request.pending} onPress={() => switchMode('register')} />
        <Button label="Olvidé mi contraseña" tone="plain" disabled={request.pending} onPress={() => switchMode('recover')} />
      </> : <Button label="Volver al acceso" tone="plain" disabled={request.pending} onPress={() => switchMode('login')} />}
    </View>
  </Page>;
}

const styles = StyleSheet.create({
  masthead: { backgroundColor: colors.ink, padding: 24, gap: 8, borderRadius: 24 },
  brand: { fontSize: 38, fontFamily: display, letterSpacing: -1.4, color: colors.white },
  sub: { fontSize: 16, lineHeight: 23, color: colors.tint },
  campus: { alignSelf: 'flex-start', alignItems: 'center', gap: 3, marginBottom: 8 },
  roof: { borderLeftWidth: 22, borderRightWidth: 22, borderBottomWidth: 11, borderColor: 'transparent', borderBottomColor: colors.apricot },
  column: { width: 5, height: 16, backgroundColor: colors.apricot },
  base: { height: 4, width: 44, backgroundColor: colors.apricot },
});
