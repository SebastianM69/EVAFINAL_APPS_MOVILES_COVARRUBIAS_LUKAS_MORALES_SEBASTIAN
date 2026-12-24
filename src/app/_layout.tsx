import { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, StatusBar, Text } from 'react-native';
import { Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import { SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk/700Bold';
import { colors, Heading, Page, s } from '@/components/ui';
import { client, configured } from '@/data/client';
import { SessionId } from '@/data/session';

export default function Layout() {
  const [fonts, fontError] = useFonts({ SpaceGrotesk_700Bold });
  const [id, setId] = useState<string | null>();
  useEffect(() => {
    if (!configured) return;
    const { auth } = client();
    const { data } = auth.onAuthStateChange((_event, session) => setId(session?.user.id ?? null));
    const state = AppState.addEventListener('change', next => {
      if (next === 'active') void auth.startAutoRefresh();
      else void auth.stopAutoRefresh();
    });
    return () => { state.remove(); data.subscription.unsubscribe(); };
  }, []);
  if (!configured) return <Page><Heading>Configuración pendiente</Heading>
    <Text style={s.body}>Configura la URL y la clave publicable de Supabase local antes de abrir la agenda.</Text></Page>;
  if (id === undefined || (!fonts && !fontError)) return <Page><ActivityIndicator accessibilityLabel="Abriendo agenda" /></Page>;
  return <SessionId.Provider value={id}>
    <StatusBar barStyle="dark-content" />
    <Stack key={id ?? 'acceso'} screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.paper } }}>
      <Stack.Protected guard={!!id}>
        <Stack.Screen name="index" />
        <Stack.Screen name="eventos/[id]" />
        <Stack.Screen name="qr/[id]" />
        <Stack.Screen name="asistencia/[id]" />
        <Stack.Screen name="editor" />
      </Stack.Protected>
      <Stack.Protected guard={!id}><Stack.Screen name="acceso" /></Stack.Protected>
    </Stack>
  </SessionId.Provider>;
}
