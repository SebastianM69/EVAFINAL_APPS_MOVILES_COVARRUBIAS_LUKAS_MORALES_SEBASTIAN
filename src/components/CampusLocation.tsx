import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import * as Location from 'expo-location';
import { Button, Field, Message, s } from '@/components/ui';

type Suggestion = { sede: string | null; lugar: string | null };
type Props = { disabled?: boolean; onSuggestion: (suggestion: Suggestion) => void };
type AddressDraft = { sede: string; lugar: string };
type LocationIssue = 'permission' | 'services' | 'empty';

const REQUEST_TIMEOUT_MS = 30_000;

class LocationLookupError extends Error {
  constructor(readonly issue: LocationIssue) {
    super(issue);
  }
}

function clean(value: string | null | undefined) {
  return value?.trim() ?? '';
}

function distinct(parts: string[]) {
  const seen = new Set<string>();
  return parts.filter(part => {
    const normalized = part.toLowerCase();
    if (!part || seen.has(normalized)) return false;
    seen.add(normalized);
    return true;
  });
}

async function lookupLocation(isCurrent: () => boolean): Promise<Suggestion | null> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!isCurrent()) return null;
  if (permission.status !== 'granted') throw new LocationLookupError('permission');

  const servicesEnabled = await Location.hasServicesEnabledAsync();
  if (!isCurrent()) return null;
  if (!servicesEnabled) throw new LocationLookupError('services');

  const position = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
    mayShowUserSettingsDialog: false,
  });
  if (!isCurrent()) return null;

  const [address] = await Location.reverseGeocodeAsync({
    latitude: position.coords.latitude,
    longitude: position.coords.longitude,
  });
  if (!isCurrent()) return null;

  const sede = distinct([
    clean(address?.city),
    clean(address?.district),
    clean(address?.region),
  ]).join(', ');

  if (!sede) throw new LocationLookupError('empty');
  return { sede, lugar: null };
}

function errorMessage(error: unknown) {
  if (error instanceof LocationLookupError) {
    if (error.issue === 'permission') {
      return 'No se concedió permiso de ubicación. Puedes completar la sede y el lugar manualmente.';
    }
    if (error.issue === 'services') {
      return 'La ubicación del dispositivo está desactivada. Actívala para sugerir una dirección o completa los campos manualmente.';
    }
    return 'No encontramos una dirección cercana. Puedes completar la sede y el lugar manualmente.';
  }
  return 'No se pudo obtener una ubicación. Puedes completar la sede y el lugar manualmente.';
}

export function CampusLocation({ disabled = false, onSuggestion }: Props) {
  const requestId = useRef(0);
  const requestActive = useRef(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mounted = useRef(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const [draft, setDraft] = useState<AddressDraft>({ sede: '', lugar: '' });
  const [hasSuggestion, setHasSuggestion] = useState(false);
  const hasText = !!(draft.sede.trim() || draft.lugar.trim());

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      requestId.current += 1;
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    };
  }, []);

  async function suggestLocation() {
    if (disabled || requestActive.current) return;

    requestActive.current = true;
    const currentRequest = ++requestId.current;
    const isCurrent = () => mounted.current && currentRequest === requestId.current;
    setPending(true);
    setError(undefined);
    const timeout = setTimeout(() => {
      if (!isCurrent()) return;
      requestId.current += 1;
      requestActive.current = false;
      if (timeoutRef.current === timeout) timeoutRef.current = null;
      setPending(false);
      setError('La búsqueda tardó demasiado. Puedes completar la sede y el lugar manualmente.');
    }, REQUEST_TIMEOUT_MS);
    timeoutRef.current = timeout;

    try {
      const result = await lookupLocation(isCurrent);
      if (result && isCurrent()) {
        setDraft({ sede: result.sede ?? '', lugar: result.lugar ?? '' });
        setHasSuggestion(true);
      }
    } catch (reason) {
      if (isCurrent()) setError(errorMessage(reason));
    } finally {
      if (timeoutRef.current === timeout) {
        clearTimeout(timeout);
        timeoutRef.current = null;
      }
      if (isCurrent()) {
        requestActive.current = false;
        setPending(false);
      }
    }
  }

  function applySuggestion() {
    if (disabled || !hasText) return;
    onSuggestion({ sede: draft.sede.trim() || null, lugar: draft.lugar.trim() || null });
  }

  return <View style={styles.container}>
    <Text accessibilityRole="header" style={s.heading}>Ubicación</Text>
    <Text style={s.muted}>La sugerencia solo incluye ciudad, distrito o región; no añade calle ni número. Revisa el resultado y completa el lugar manualmente.</Text>
    <Button label="Sugerir ubicación" tone="secondary" busy={pending}
      disabled={disabled || pending}
      accessibilityHint="Al tocar, solicita permiso mientras usas la app y propone una dirección editable."
      onPress={() => { void suggestLocation(); }} />

    {pending && <Text style={s.muted} accessibilityLiveRegion="polite">Buscando una localidad aproximada…</Text>}
    {error && <Message>{error}</Message>}

    {hasSuggestion && <View style={s.group}>
      <Text accessibilityLiveRegion="polite" style={s.label}>Dirección sugerida (editable)</Text>
      <Field label="Sede" accessibilityLabel="Sede sugerida" hint="Ciudad, distrito o región" value={draft.sede} editable={!disabled && !pending}
        onChangeText={value => setDraft(current => ({ ...current, sede: value }))} placeholder="Ciudad o distrito" />
      <Field label="Sala o lugar" accessibilityLabel="Lugar sugerido" hint="Lugar dentro de la sede" value={draft.lugar} editable={!disabled && !pending}
        onChangeText={value => setDraft(current => ({ ...current, lugar: value }))} placeholder="Calle, número o sector" />
      <Button label="Usar sugerencia" disabled={disabled || pending || !hasText} onPress={applySuggestion} />
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  container: { gap: 12, paddingVertical: 6 },
});
