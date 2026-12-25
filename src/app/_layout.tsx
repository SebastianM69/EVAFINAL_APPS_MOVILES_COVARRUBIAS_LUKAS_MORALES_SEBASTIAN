import { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, StatusBar, Text } from 'react-native';
import * as Network from 'expo-network';
import { Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import { SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk/700Bold';
import { colors, Heading, Page, s } from '@/components/ui';
import { client, configured } from '@/data/client';
import { initializeOfflineStore } from '@/data/offline-store';
import { syncPending } from '@/data/events';
import { SessionId } from '@/data/session';

export default function Layout() {
  const [fonts, fontError] = useFonts({ SpaceGrotesk_700Bold });
  const [id, setId] = useState<string | null>();
  const [storageError, setStorageError] = useState(false);
  useEffect(() => {
    if (!configured) return;
    let cancelled = false;
    let currentId: string | null = null;
    let authSubscription: { unsubscribe: () => void } | undefined;
    let appSubscription: ReturnType<typeof AppState.addEventListener> | undefined;
    let networkSubscription: ReturnType<typeof Network.addNetworkStateListener> | undefined;
    void (async () => {
      try {
        await initializeOfflineStore();
        if (cancelled) return;
        const { auth } = client();
        const { data } = auth.onAuthStateChange((_event, session) => {
          currentId = session?.user.id ?? null;
          setId(currentId);
          if (currentId) void syncPending(currentId).catch(() => undefined);
        });
        authSubscription = data.subscription;
        if (AppState.currentState === 'active') void auth.startAutoRefresh();
        appSubscription = AppState.addEventListener('change', next => {
          if (next === 'active') {
            void auth.startAutoRefresh();
            if (currentId) void syncPending(currentId).catch(() => undefined);
          } else void auth.stopAutoRefresh();
        });
        networkSubscription = Network.addNetworkStateListener(state => {
          if (currentId && state.isConnected !== false) {
            void syncPending(currentId).catch(() => undefined);
          }
        });
      } catch {
        if (!cancelled) setStorageError(true);
      }
    })();
    return () => {
      cancelled = true;
      appSubscription?.remove();
      networkSubscription?.remove();
      authSubscription?.unsubscribe();
    };
  }, []);
  if (!configured) return <Page><Heading>Configuración pendiente</Heading>
    <Text style={s.body}>Configura la URL y la clave publicable de Supabase local antes de abrir la agenda.</Text></Page>;
  if (storageError) return <Page><Heading>Almacenamiento cifrado no disponible</Heading>
    <Text style={s.body}>Esta compilación debe incluir SQLCipher y SecureStore. Expo Go no incluye SQLCipher.</Text></Page>;
  if (id === undefined || (!fonts && !fontError)) return <Page><ActivityIndicator accessibilityLabel="Abriendo agenda" /></Page>;
  return <SessionId.Provider value={id}>
    <StatusBar barStyle="dark-content" />
    <Stack key={id ?? 'acceso'} screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.paper } }}>
      <Stack.Protected guard={!!id}>
        <Stack.Screen name="index" />
        <Stack.Screen name="perfil" />
        <Stack.Screen name="eventos/[id]" />
        <Stack.Screen name="qr/[id]" />
        <Stack.Screen name="asistencia/[id]" />
        <Stack.Screen name="editor" />
      </Stack.Protected>
      <Stack.Protected guard={!id}><Stack.Screen name="acceso" /></Stack.Protected>
    </Stack>
  </SessionId.Provider>;
}
