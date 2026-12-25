import { Temporal } from '@js-temporal/polyfill';
import * as Calendar from 'expo-calendar';
import type { ExpoCalendar, ExpoCalendarEvent } from 'expo-calendar';
import * as SecureStore from 'expo-secure-store';
import { z } from 'zod';
import type { Activity } from '@/events/model';

export type UniversityCalendarEvent = Pick<
  Activity, 'id' | 'titulo' | 'descripcion' | 'inicio' | 'fin' | 'zona' | 'sede' | 'lugar' | 'estado'
>;
export type UniversityCalendarLink = {
  userId: string;
  appEventId: string;
  calendarId: string;
  nativeEventId: string;
};
export type PrivateCalendarEntry = {
  id: string;
  ownerId: string;
  sourceCalendarId: string;
  sourceEventId: string;
  title: string;
  location: string | null;
  startDate: string;
  endDate: string;
  timeZone: string | null;
  endTimeZone: string | null;
  allDay: boolean;
};
export type UniversityCalendarSyncResult = 'created' | 'updated';
export type PrivateCalendarImportResult = 'imported' | 'updated';
export type CalendarDateFields = {
  startDate: Date | string;
  endDate: Date | string;
  timeZone?: string | null;
  endTimeZone?: string | null;
  allDay: boolean;
};

const universityLinkSchema = z.object({
  userId: z.string().min(1),
  appEventId: z.string().min(1),
  calendarId: z.string().min(1),
  nativeEventId: z.string().min(1),
});
const privateEntrySchema = z.object({
  id: z.string().min(1),
  ownerId: z.string().min(1),
  sourceCalendarId: z.string().min(1),
  sourceEventId: z.string().min(1),
  title: z.string(),
  location: z.string().nullable(),
  startDate: z.union([z.iso.datetime({ offset: true }), z.iso.date()]),
  endDate: z.union([z.iso.datetime({ offset: true }), z.iso.date()]),
  timeZone: z.string().nullable(),
  endTimeZone: z.string().nullable(),
  allDay: z.boolean(),
});
const importIndexSchema = z.array(z.string());

let operations: Promise<void> = Promise.resolve();

function serialize<T>(task: () => Promise<T>): Promise<T> {
  const result = operations.then(task, task);
  operations = result.then(() => undefined, () => undefined);
  return result;
}

export class CalendarPermissionDenied extends Error {
  constructor() {
    super('El permiso de calendario fue denegado. No se modificó ninguna inscripción.');
    this.name = 'CalendarPermissionDenied';
  }
}

export async function requestCalendarAccess() {
  const current = await Calendar.getCalendarPermissions(false);
  if (current.granted || current.status === 'granted') return true;
  const requested = await Calendar.requestCalendarPermissions(false);
  return requested.granted || requested.status === 'granted';
}

export async function getEventCalendars(writableOnly: boolean): Promise<ExpoCalendar[]> {
  const calendars = await Calendar.getCalendars(Calendar.EntityTypes.EVENT);
  return writableOnly ? calendars.filter(calendar => calendar.allowsModifications) : calendars;
}


export async function listEventsInCalendarMonth(calendar: ExpoCalendar, month: Date): Promise<ExpoCalendarEvent[]> {
  const start = new Date(month.getFullYear(), month.getMonth(), 1);
  const end = new Date(month.getFullYear(), month.getMonth() + 1, 1);
  const events = await calendar.listEvents(start, end);
  return events.filter(event => event.status !== Calendar.EventStatus.CANCELED);
}

function universityLinkKey(userId: string, appEventId: string) {
  return `h05-calendar-link-${userId}-${appEventId}`;
}

export async function getUniversityCalendarLink(userId: string, appEventId: string): Promise<UniversityCalendarLink | null> {
  const raw = await SecureStore.getItemAsync(universityLinkKey(userId, appEventId));
  if (!raw) return null;
  const link = universityLinkSchema.parse(JSON.parse(raw));
  if (link.userId !== userId || link.appEventId !== appEventId) {
    throw new Error('El vínculo del calendario no coincide con esta cuenta y actividad.');
  }
  return link;
}

function nativeEventDetails(item: UniversityCalendarEvent) {
  if (!item.inicio || !item.fin) throw new Error('La actividad no tiene un horario válido para el calendario.');
  const startDate = new Date(item.inicio);
  const endDate = new Date(item.fin);
  if (!Number.isFinite(startDate.getTime()) || !Number.isFinite(endDate.getTime()) || endDate <= startDate) {
    throw new Error('El horario de la actividad no es válido para el calendario.');
  }
  const location = [item.sede, item.lugar].filter((part): part is string => !!part).join(' · ');
  const notes = [item.descripcion?.trim(), item.estado === 'cancelado' ? 'Actividad cancelada en Agenda Universitaria.' : '']
    .filter(Boolean).join('\n\n');
  return {
    title: item.titulo,
    location: location || null,
    notes,
    startDate,
    endDate,
    timeZone: item.zona,
    endTimeZone: item.zona,
    allDay: false,
  };
}

export function upsertUniversityCalendarEvent(
  userId: string,
  item: UniversityCalendarEvent,
  selectedCalendar?: ExpoCalendar,
): Promise<UniversityCalendarSyncResult> {
  return serialize(async () => {
    if (!(await requestCalendarAccess())) throw new CalendarPermissionDenied();
    const key = universityLinkKey(userId, item.id);
    const raw = await SecureStore.getItemAsync(key);
    const details = nativeEventDetails(item);

    if (raw) {
      const link = universityLinkSchema.parse(JSON.parse(raw));
      if (link.userId !== userId || link.appEventId !== item.id) {
        throw new Error('El vínculo del calendario no coincide con esta cuenta y actividad.');
      }
      const nativeEvent = await Calendar.ExpoCalendarEvent.get(link.nativeEventId);
      if (nativeEvent.calendarId !== link.calendarId) {
        throw new Error('La entrada nativa ya no pertenece al calendario vinculado.');
      }
      await nativeEvent.update({
        title: details.title,
        location: details.location,
        notes: details.notes,
        startDate: details.startDate,
        endDate: details.endDate,
        timeZone: details.timeZone,
        allDay: details.allDay,
      });
      return 'updated';
    }

    if (!selectedCalendar) throw new Error('Selecciona el calendario donde guardar la actividad.');
    if (!selectedCalendar.allowsModifications) throw new Error('El calendario seleccionado no permite añadir eventos.');
    const created = await selectedCalendar.createEvent(details);
    const link: UniversityCalendarLink = {
      userId, appEventId: item.id, calendarId: selectedCalendar.id, nativeEventId: created.id,
    };
    try {
      await SecureStore.setItemAsync(key, JSON.stringify(link));
    } catch (error) {
      try {
        await created.delete();
      } catch {
        throw new Error('No se pudo guardar el vínculo ni retirar la entrada creada. Revisa el calendario antes de volver a añadirla.');
      }
      throw error;
    }
    return 'created';
  });
}

function personalIndexKey(userId: string) {
  return `h05-private-calendar-index-${userId}`;
}

function personalEntryKey(userId: string, calendarId: string, eventId: string) {
  return `h05-private-calendar-entry-${userId}-${encodeURIComponent(calendarId)}-${encodeURIComponent(eventId)}`;
}

async function personalEntryKeys(userId: string) {
  const raw = await SecureStore.getItemAsync(personalIndexKey(userId));
  return raw ? importIndexSchema.parse(JSON.parse(raw)) : [];
}

function calendarDate(value: Date | string) {
  if (value instanceof Date) {
    if (!Number.isFinite(value.getTime())) throw new Error('El evento personal contiene una fecha inválida.');
    return value.toISOString();
  }
  if (z.iso.date().safeParse(value).success) return value;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error('El evento personal contiene una fecha inválida.');
  return date.toISOString();
}

export function importPersonalCalendarEvent(userId: string, event: ExpoCalendarEvent): Promise<PrivateCalendarImportResult> {
  return serialize(async () => {
    if (!event.calendarId || !event.id) throw new Error('La entrada personal no tiene un identificador estable.');
    const key = personalEntryKey(userId, event.calendarId, event.id);
    const existing = await SecureStore.getItemAsync(key);
    const entry: PrivateCalendarEntry = {
      id: `${event.calendarId}:${event.id}`,
      ownerId: userId,
      sourceCalendarId: event.calendarId,
      sourceEventId: event.id,
      title: event.title,
      location: event.location || null,
      startDate: calendarDate(event.startDate),
      endDate: calendarDate(event.endDate),
      timeZone: event.timeZone || null,
      endTimeZone: event.endTimeZone || event.timeZone || null,
      allDay: event.allDay,
    };
    const entryKeys = await personalEntryKeys(userId);
    await SecureStore.setItemAsync(key, JSON.stringify(entry));
    if (!entryKeys.includes(key)) {
      await SecureStore.setItemAsync(personalIndexKey(userId), JSON.stringify([...entryKeys, key]));
    }
    return existing ? 'updated' : 'imported';
  });
}

function privateCalendarSortTime(entry: PrivateCalendarEntry) {
  const timeZone = entry.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (!entry.allDay) return Temporal.Instant.from(entry.startDate).epochMilliseconds;
  const date = z.iso.date().safeParse(entry.startDate).success
    ? Temporal.PlainDate.from(entry.startDate)
    : Temporal.Instant.from(entry.startDate).toZonedDateTimeISO(timeZone).toPlainDate();
  return Temporal.ZonedDateTime.from({
    timeZone, year: date.year, month: date.month, day: date.day, hour: 0, minute: 0,
  }).epochMilliseconds;
}

export async function getPrivateCalendarEvents(userId: string): Promise<PrivateCalendarEntry[]> {
  const keys = await personalEntryKeys(userId);
  const records = await Promise.all(keys.map(key => SecureStore.getItemAsync(key)));
  return records.flatMap(raw => raw ? [privateEntrySchema.parse(JSON.parse(raw))] : [])
    .filter(entry => entry.ownerId === userId)
    .sort((a, b) => privateCalendarSortTime(a) - privateCalendarSortTime(b));
}

export function formatCalendarEventDate(entry: CalendarDateFields) {
  const timeZone = entry.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const endZone = entry.endTimeZone || timeZone;
  const startValue = entry.startDate instanceof Date ? entry.startDate.toISOString() : entry.startDate;
  const endValue = entry.endDate instanceof Date ? entry.endDate.toISOString() : entry.endDate;
  const startIsDate = z.iso.date().safeParse(startValue).success;
  const endIsDate = z.iso.date().safeParse(endValue).success;

  if (entry.allDay) {
    const first = startIsDate
      ? Temporal.PlainDate.from(startValue)
      : Temporal.Instant.from(startValue).toZonedDateTimeISO(timeZone).toPlainDate();
    const endExclusive = endIsDate
      ? Temporal.PlainDate.from(endValue)
      : Temporal.Instant.from(endValue).toZonedDateTimeISO(endZone).toPlainDate();
    const last = Temporal.PlainDate.compare(endExclusive, first) > 0
      ? endExclusive.subtract({ days: 1 }) : first;
    const dates = Temporal.PlainDate.compare(first, last) === 0
      ? first.toLocaleString('es-CL') : `${first.toLocaleString('es-CL')} – ${last.toLocaleString('es-CL')}`;
    const zones = endZone === timeZone ? timeZone : `${timeZone} → ${endZone}`;
    return `Todo el día · ${dates} (${zones})`;
  }

  if (startIsDate || endIsDate) throw new Error('Un evento con horario requiere marcas de tiempo.');
  const start = Temporal.Instant.from(startValue);
  const end = Temporal.Instant.from(endValue);
  const format = (zone: string) => new Intl.DateTimeFormat('es-CL', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: zone,
  });
  const zones = endZone === timeZone ? timeZone : `${timeZone} → ${endZone}`;
  return `${format(timeZone).format(new Date(start.epochMilliseconds))} – ${format(endZone).format(new Date(end.epochMilliseconds))} (${zones})`;
}
