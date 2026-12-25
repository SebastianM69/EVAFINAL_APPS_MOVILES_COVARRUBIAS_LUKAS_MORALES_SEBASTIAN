import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, ScrollView, Text, View } from 'react-native';
import type { ExpoCalendar, ExpoCalendarEvent } from 'expo-calendar';
import {
  formatCalendarEventDate, getEventCalendars, getPrivateCalendarEvents, importPersonalCalendarEvent,
  listEventsInCalendarMonth, requestCalendarAccess, type PrivateCalendarEntry,
} from '@/data/calendar';
import { Button, colors, focusAccessibility, Message, Status, s, type FocusTarget } from './ui';

type PrivateAgendaState = { userId: string; entries: PrivateCalendarEntry[]; error?: string };
type MonthEventsState = { key: string; events: ExpoCalendarEvent[]; error?: string };

export function PersonalCalendarImport({ userId }: { userId: string }) {
  const [agenda, setAgenda] = useState<PrivateAgendaState>();
  const [calendarChoices, setCalendarChoices] = useState<ExpoCalendar[]>([]);
  const [selectedCalendar, setSelectedCalendar] = useState<ExpoCalendar | null>(null);
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [monthEvents, setMonthEvents] = useState<MonthEventsState>();
  const [pickerVisible, setPickerVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const importButtonRef = useRef<FocusTarget>(null);
  const pickerHeadingRef = useRef<FocusTarget>(null);
  const calendarHeadingRef = useRef<FocusTarget>(null);
  const wasPickerVisible = useRef(false);
  const [error, setError] = useState<string>();
  const [message, setMessage] = useState<string>();
  const agendaForUser = agenda?.userId === userId ? agenda : undefined;
  const monthKey = selectedCalendar ? `${selectedCalendar.id}:${month.getFullYear()}-${month.getMonth()}` : '';
  const eventsForMonth = monthEvents?.key === monthKey ? monthEvents.events : undefined;
  const eventListError = monthEvents?.key === monthKey ? monthEvents.error : undefined;
  const monthTitle = new Intl.DateTimeFormat('es-CL', {
    month: 'long', year: 'numeric', timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  }).format(month);

  useEffect(() => {
    if (pickerVisible) {
      wasPickerVisible.current = true;
      focusAccessibility(selectedCalendar ? calendarHeadingRef.current : pickerHeadingRef.current);
    } else if (wasPickerVisible.current) {
      wasPickerVisible.current = false;
      focusAccessibility(importButtonRef.current);
    }
  }, [pickerVisible, selectedCalendar]);

  useEffect(() => {
    let active = true;
    void getPrivateCalendarEvents(userId).then(
      entries => { if (active) setAgenda({ userId, entries }); },
      () => { if (active) setAgenda({ userId, entries: [], error: 'No se pudo leer la agenda personal de este perfil.' }); },
    );
    return () => { active = false; };
  }, [userId]);

  useEffect(() => {
    if (!selectedCalendar) return;
    let active = true;
    const key = `${selectedCalendar.id}:${month.getFullYear()}-${month.getMonth()}`;
    void listEventsInCalendarMonth(selectedCalendar, month).then(
      events => { if (active) setMonthEvents({ key, events }); },
      () => { if (active) setMonthEvents({ key, events: [], error: 'No se pudieron leer eventos de ese calendario y mes.' }); },
    );
    return () => { active = false; };
  }, [selectedCalendar, month]);

  async function beginImport() {
    setBusy(true);
    setError(undefined);
    setMessage(undefined);
    try {
      if (!(await requestCalendarAccess())) {
        setError('Permiso de calendario denegado. No se modificó ninguna inscripción.');
        return;
      }
      const calendars = await getEventCalendars(false);
      if (!calendars.length) {
        setError('No hay calendarios de eventos disponibles.');
        return;
      }
      setCalendarChoices(calendars);
      setSelectedCalendar(null);
      setPickerVisible(true);
    } catch {
      setError('No se pudo acceder al calendario. No se modificó ninguna inscripción.');
    } finally {
      setBusy(false);
    }
  }

  async function importSelected(event: ExpoCalendarEvent) {
    setBusy(true);
    setError(undefined);
    try {
      const result = await importPersonalCalendarEvent(userId, event);
      const entries = await getPrivateCalendarEvents(userId);
      setAgenda({ userId, entries });
      setMessage(result === 'imported'
        ? 'El evento se importó solo a la agenda privada de este perfil.'
        : 'El evento ya estaba importado; se actualizaron sus datos sin duplicarlo.');
      setPickerVisible(false);
      setSelectedCalendar(null);
    } catch {
      setError('No se pudo guardar la entrada personal en este dispositivo.');
    } finally {
      setBusy(false);
    }
  }

  return <View style={s.group}>
    <View style={s.panel}>
      <Text accessibilityRole="header" style={s.heading}>Agenda personal</Text>
      <Text style={s.muted}>Los eventos importados quedan cifrados en este dispositivo y perfil; no se publican ni se envían a Supabase.</Text>
      {agendaForUser?.error && <Message>{agendaForUser.error}</Message>}
      {agendaForUser?.entries.map(entry => <View key={entry.id} style={{ gap: 2 }}>
        <Text style={s.label}>{entry.title || 'Evento personal'}</Text>
        <Text style={s.muted}>{formatCalendarEventDate(entry)}{entry.location ? ` · ${entry.location}` : ''}</Text>
      </View>)}
      {agendaForUser && !agendaForUser.entries.length && <Text style={s.muted}>Aún no has importado eventos personales.</Text>}
      {message && <Status>{message}</Status>}
      {error && !pickerVisible && <Message>{error}</Message>}
      <Button ref={importButtonRef} label="Importar evento personal" tone="secondary" busy={busy} disabled={busy} onPress={() => void beginImport()} />
    </View>

    <Modal visible={pickerVisible} animationType="slide" onRequestClose={() => {
      if (!busy) { setPickerVisible(false); setSelectedCalendar(null); }
    }}>
      <View accessibilityViewIsModal style={{ flex: 1, backgroundColor: colors.paper, padding: 20, paddingTop: 48, gap: 14 }}>
        {error && <Message>{error}</Message>}
        {!selectedCalendar ? <>
          <Text ref={pickerHeadingRef} accessibilityRole="header" style={s.heading}>Elige el calendario personal</Text>
          <Text style={s.muted}>Solo se consultará el mes que selecciones. Importaremos únicamente la entrada que elijas.</Text>
          <ScrollView contentContainerStyle={{ gap: 10 }}>
            {calendarChoices.map(calendar => <Button key={calendar.id} label={calendar.title}
              disabled={busy} onPress={() => setSelectedCalendar(calendar)} />)}
          </ScrollView>
        </> : <>
          <View style={s.between}>
            <Button label="Cambiar calendario" tone="plain" disabled={busy}
              onPress={() => setSelectedCalendar(null)} />
            <Text ref={calendarHeadingRef} accessibilityRole="header" style={s.label}>{selectedCalendar.title}</Text>
          </View>
          <View style={s.between}>
            <Button label="Mes anterior" tone="secondary" disabled={busy}
              onPress={() => setMonth(value => new Date(value.getFullYear(), value.getMonth() - 1, 1))} />
            <Text style={s.label}>{monthTitle}</Text>
            <Button label="Mes siguiente" tone="secondary" disabled={busy}
              onPress={() => setMonth(value => new Date(value.getFullYear(), value.getMonth() + 1, 1))} />
          </View>
          <ScrollView contentContainerStyle={{ gap: 10 }}>
            {eventsForMonth === undefined && !eventListError && <ActivityIndicator accessibilityLabel="Leyendo eventos del mes" />}
            {eventListError && <Message>{eventListError}</Message>}
            {eventsForMonth?.map(event => <Button key={`${event.calendarId}:${event.id}`}
              label={`${event.title || 'Evento personal'} · ${formatCalendarEventDate(event)}`}
              tone="secondary" busy={busy} disabled={busy} onPress={() => void importSelected(event)} />)}
            {eventsForMonth?.length === 0 && <Text style={s.muted}>No hay eventos en este mes.</Text>}
          </ScrollView>
        </>}
        <Button label="Cerrar" tone="plain" disabled={busy} onPress={() => {
          setPickerVisible(false); setSelectedCalendar(null);
        }} />
      </View>
    </Modal>
  </View>;
}
