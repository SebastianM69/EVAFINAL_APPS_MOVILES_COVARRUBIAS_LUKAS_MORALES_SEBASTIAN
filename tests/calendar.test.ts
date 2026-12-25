import * as Calendar from 'expo-calendar';
import * as SecureStore from 'expo-secure-store';
import {
  CalendarPermissionDenied, formatCalendarEventDate, getPrivateCalendarEvents, importPersonalCalendarEvent,
  upsertUniversityCalendarEvent, type PrivateCalendarEntry, type UniversityCalendarEvent,
} from '@/data/calendar';
import type { ExpoCalendar, ExpoCalendarEvent } from 'expo-calendar';

jest.mock('expo-calendar', () => ({
  EntityTypes: { EVENT: 'event' },
  EventStatus: { CANCELED: 'canceled', CONFIRMED: 'confirmed' },
  getCalendarPermissions: jest.fn(),
  requestCalendarPermissions: jest.fn(),
  getCalendars: jest.fn(),
  ExpoCalendarEvent: { get: jest.fn() },
}));
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
}));

const values = new Map<string, string>();
const userA = '70000000-0000-4000-8000-000000000001';
const userB = '70000000-0000-4000-8000-000000000002';
const item: UniversityCalendarEvent = {
  id: '80000000-0000-4000-8000-000000000001',
  titulo: 'Taller de calendarios',
  descripcion: 'Descripción pública',
  inicio: '2026-12-26T12:00:00-03:00',
  fin: '2026-12-26T13:00:00-03:00',
  zona: 'America/Santiago',
  sede: 'Campus norte',
  lugar: 'Sala B-204',
  estado: 'publicado',
};

function writableCalendar(id: string) {
  const createEvent = jest.fn().mockResolvedValue({
    id: `native-${id}`, calendarId: id, delete: jest.fn().mockResolvedValue(undefined),
  });
  const calendar = { id, title: `Calendario ${id}`, allowsModifications: true, createEvent };
  return { calendar: calendar as unknown as ExpoCalendar, createEvent };
}

function personalEvent(overrides: Partial<ExpoCalendarEvent> = {}) {
  return {
    id: 'source-event-1',
    calendarId: 'personal-calendar-1',
    title: 'Cita privada',
    location: 'Biblioteca',
    notes: 'No copiar estas notas',
    startDate: new Date('2026-12-25T03:00:00.000Z'),
    endDate: new Date('2026-12-26T03:00:00.000Z'),
    timeZone: 'America/Santiago',
    endTimeZone: 'America/Santiago',
    allDay: true,
    status: Calendar.EventStatus.CONFIRMED,
    ...overrides,
  } as ExpoCalendarEvent;
}

beforeEach(() => {
  jest.clearAllMocks();
  values.clear();
  jest.mocked(SecureStore.getItemAsync).mockImplementation(async key => values.get(key) ?? null);
  jest.mocked(SecureStore.setItemAsync).mockImplementation(async (key, value) => { values.set(key, value); });
  jest.mocked(Calendar.getCalendarPermissions).mockResolvedValue({
    status: 'granted', granted: true, canAskAgain: true, expires: 'never',
  } as never);
  jest.mocked(Calendar.requestCalendarPermissions).mockResolvedValue({
    status: 'granted', granted: true, canAskAgain: true, expires: 'never',
  } as never);
  jest.mocked(Calendar.ExpoCalendarEvent.get).mockResolvedValue({
    id: 'native-calendar-a', calendarId: 'calendar-a', update: jest.fn().mockResolvedValue(undefined),
  } as unknown as ExpoCalendarEvent);
});

test('P05: crea una entrada elegida y las siguientes actualizaciones usan el mismo ID', async () => {
  const { calendar, createEvent } = writableCalendar('calendar-a');
  const update = jest.fn().mockResolvedValue(undefined);
  jest.mocked(Calendar.ExpoCalendarEvent.get).mockResolvedValue({
    id: 'native-calendar-a', calendarId: 'calendar-a', update,
  } as unknown as ExpoCalendarEvent);

  await expect(upsertUniversityCalendarEvent(userA, item, calendar)).resolves.toBe('created');
  await expect(upsertUniversityCalendarEvent(userA, { ...item, lugar: 'Sala B-305' })).resolves.toBe('updated');

  expect(createEvent).toHaveBeenCalledTimes(1);
  expect(createEvent).toHaveBeenCalledWith(expect.objectContaining({
    title: item.titulo,
    location: 'Campus norte · Sala B-204',
    startDate: new Date(item.inicio!),
    endDate: new Date(item.fin!),
    timeZone: 'America/Santiago',
    endTimeZone: 'America/Santiago',
    allDay: false,
  }));
  expect(Calendar.ExpoCalendarEvent.get).toHaveBeenCalledWith('native-calendar-a');
  expect(update).toHaveBeenCalledWith(expect.objectContaining({ location: 'Campus norte · Sala B-305' }));
});

test('P05: los vínculos nativos quedan aislados por UID', async () => {
  const first = writableCalendar('calendar-a');
  const second = writableCalendar('calendar-b');

  await upsertUniversityCalendarEvent(userA, item, first.calendar);
  await upsertUniversityCalendarEvent(userB, item, second.calendar);
  await upsertUniversityCalendarEvent(userA, item);

  expect(first.createEvent).toHaveBeenCalledTimes(1);
  expect(second.createEvent).toHaveBeenCalledTimes(1);
  expect(Calendar.ExpoCalendarEvent.get).toHaveBeenCalledWith('native-calendar-a');
  expect(Calendar.ExpoCalendarEvent.get).not.toHaveBeenCalledWith('native-calendar-b');
});

test('P05: permiso denegado no crea ni vincula una entrada', async () => {
  const { calendar, createEvent } = writableCalendar('calendar-denied');
  jest.mocked(Calendar.getCalendarPermissions).mockResolvedValue({
    status: 'denied', granted: false, canAskAgain: false, expires: 'never',
  } as never);
  jest.mocked(Calendar.requestCalendarPermissions).mockResolvedValue({
    status: 'denied', granted: false, canAskAgain: false, expires: 'never',
  } as never);

  await expect(upsertUniversityCalendarEvent(userA, item, calendar)).rejects.toBeInstanceOf(CalendarPermissionDenied);
  expect(createEvent).not.toHaveBeenCalled();
  expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
});

test('P06: importa una sola copia privada y conserva UID, fecha, zona y día completo', async () => {
  const source = personalEvent();

  await expect(importPersonalCalendarEvent(userA, source)).resolves.toBe('imported');
  await expect(importPersonalCalendarEvent(userA, source)).resolves.toBe('updated');
  const firstProfile = await getPrivateCalendarEvents(userA);
  expect(firstProfile).toHaveLength(1);
  expect(firstProfile[0]).toMatchObject({
    ownerId: userA,
    sourceCalendarId: source.calendarId,
    sourceEventId: source.id,
    startDate: '2026-12-25T03:00:00.000Z',
    endDate: '2026-12-26T03:00:00.000Z',
    timeZone: 'America/Santiago',
    allDay: true,
  });
  expect(firstProfile[0]).not.toHaveProperty('notes');
  expect(await getPrivateCalendarEvents(userB)).toEqual([]);
});

test('P06: reimportar la misma entrada en otra cuenta mantiene dos agendas aisladas', async () => {
  const source = personalEvent();
  await importPersonalCalendarEvent(userA, source);
  await importPersonalCalendarEvent(userB, source);

  expect(await getPrivateCalendarEvents(userA)).toHaveLength(1);
  expect(await getPrivateCalendarEvents(userB)).toHaveLength(1);
  expect((await getPrivateCalendarEvents(userA))[0]?.ownerId).toBe(userA);
  expect((await getPrivateCalendarEvents(userB))[0]?.ownerId).toBe(userB);
});

test('F06: el formato respeta zona horaria y no desplaza la fecha de día completo', () => {
  const allDay: PrivateCalendarEntry = {
    id: 'source', ownerId: userA, sourceCalendarId: 'cal', sourceEventId: 'event',
    title: 'Día privado', location: null,
    startDate: '2026-12-25T03:00:00.000Z', endDate: '2026-12-26T03:00:00.000Z',
    timeZone: 'America/Santiago', endTimeZone: 'America/Santiago', allDay: true,
  };
  const timed = {
    ...allDay, allDay: false,
    startDate: '2026-12-25T15:00:00.000Z', endDate: '2026-12-25T16:00:00.000Z',
  };

  const allDayLabel = formatCalendarEventDate(allDay);
  const timedLabel = formatCalendarEventDate(timed);
  expect(allDayLabel).toContain('Todo el día');
  expect(allDayLabel).toContain('25');
  expect(allDayLabel).not.toContain('24');
  expect(timedLabel).toContain(new Intl.DateTimeFormat('es-CL', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Santiago',
  }).format(new Date(timed.startDate)));
});
