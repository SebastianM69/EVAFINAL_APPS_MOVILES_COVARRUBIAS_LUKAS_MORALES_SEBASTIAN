import { useEffect, useRef, useState } from 'react';
import { Modal, ScrollView, Text, View } from 'react-native';
import type { ExpoCalendar } from 'expo-calendar';
import {
  CalendarPermissionDenied, getEventCalendars, getUniversityCalendarLink, requestCalendarAccess,
  upsertUniversityCalendarEvent, type UniversityCalendarEvent, type UniversityCalendarLink,
} from '@/data/calendar';
import { Button, colors, focusAccessibility, Message, Status, s, type FocusTarget } from './ui';

type CalendarItem = UniversityCalendarEvent & { syncStatus?: string };
type LinkState = { key: string; link: UniversityCalendarLink | null; error?: string };

export function UniversityCalendarButton({ userId, item }: { userId: string; item: CalendarItem }) {
  const key = `${userId}/${item.id}`;
  const [linkState, setLinkState] = useState<LinkState>();
  const [calendars, setCalendars] = useState<ExpoCalendar[]>([]);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();
  const [error, setError] = useState<string>();
  const triggerRef = useRef<FocusTarget>(null);
  const headingRef = useRef<FocusTarget>(null);
  const wasPickerVisible = useRef(false);
  const state = linkState?.key === key ? linkState : undefined;
  const linked = state?.link;

  useEffect(() => {
    if (pickerVisible) {
      wasPickerVisible.current = true;
      focusAccessibility(headingRef.current);
    } else if (wasPickerVisible.current) {
      wasPickerVisible.current = false;
      focusAccessibility(triggerRef.current);
    }
  }, [pickerVisible]);

  useEffect(() => {
    let active = true;
    void getUniversityCalendarLink(userId, item.id).then(
      link => { if (active) setLinkState({ key, link }); },
      () => { if (active) setLinkState({ key, link: null, error: 'No se pudo leer el vínculo del calendario.' }); },
    );
    return () => { active = false; };
  }, [key, userId, item.id]);

  if (!item.inicio || !item.fin || (item.syncStatus && item.syncStatus !== 'synced') ||
      (item.estado !== 'publicado' && !linked)) return null;

  async function addOrUpdate() {
    if (!state || state.error) return;
    setBusy(true);
    setError(undefined);
    setMessage(undefined);
    try {
      if (state.link) {
        await upsertUniversityCalendarEvent(userId, item);
        setMessage('La entrada existente se actualizó.');
        return;
      }
      if (!(await requestCalendarAccess())) throw new CalendarPermissionDenied();
      const available = await getEventCalendars(true);
      if (!available.length) {
        setError('No hay calendarios modificables disponibles en este dispositivo.');
        return;
      }
      setCalendars(available);
      setPickerVisible(true);
    } catch (cause) {
      setError(cause instanceof CalendarPermissionDenied
        ? cause.message : 'No se pudo acceder al calendario. La inscripción no se modificó.');
    } finally {
      setBusy(false);
    }
  }

  async function addToCalendar(calendar: ExpoCalendar) {
    setBusy(true);
    setError(undefined);
    try {
      await upsertUniversityCalendarEvent(userId, item, calendar);
      const link = await getUniversityCalendarLink(userId, item.id);
      setLinkState({ key, link });
      setPickerVisible(false);
      setMessage('La actividad se añadió al calendario elegido.');
    } catch (cause) {
      setError(cause instanceof CalendarPermissionDenied
        ? cause.message : 'No se pudo guardar la actividad en ese calendario. La inscripción no se modificó.');
    } finally {
      setBusy(false);
    }
  }

  return <View style={s.group}>
    <Button
      ref={triggerRef}
      label={linked ? 'Actualizar entrada del calendario' : 'Añadir al calendario'}
      tone="secondary"
      busy={!state || busy}
      disabled={!state || !!state.error || busy}
      onPress={() => void addOrUpdate()}
    />
    {message && <Status>{message}</Status>}
    {!pickerVisible && (error || state?.error) && <Message>{error ?? state?.error}</Message>}
    <Modal visible={pickerVisible} animationType="slide" onRequestClose={() => setPickerVisible(false)}>
      <View accessibilityViewIsModal style={{ flex: 1, backgroundColor: colors.paper, padding: 20, paddingTop: 48, gap: 16 }}>
        <Text ref={headingRef} accessibilityRole="header" style={s.heading}>Elige el calendario</Text>
        <Text style={s.muted}>Se añadirá solo esta actividad al calendario que selecciones.</Text>
        {error && <Message>{error}</Message>}
        <ScrollView contentContainerStyle={{ gap: 10 }}>
          {calendars.map(calendar => <Button key={calendar.id} label={calendar.title}
            disabled={busy} onPress={() => void addToCalendar(calendar)} />)}
        </ScrollView>
        <Button label="Cancelar" tone="plain" disabled={busy} onPress={() => setPickerVisible(false)} />
      </View>
    </Modal>
  </View>;
}
