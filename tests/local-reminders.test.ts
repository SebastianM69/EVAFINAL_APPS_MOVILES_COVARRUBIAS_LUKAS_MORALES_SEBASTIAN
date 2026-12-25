import * as Notifications from 'expo-notifications';
import { clientForUser } from '@/data/client';
import { cancelLocalRemindersForUser, reconcileLocalReminders, requestLocalReminderPermission } from '@/data/local-reminders';
import { emptyPreferences, type UserPreferences } from '@/data/profile';
import type { AgendaItem } from '@/data/reservations';

jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 3 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getAllScheduledNotificationsAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
}));
jest.mock('@/data/client', () => ({ clientForUser: jest.fn() }));

const scheduled: Notifications.NotificationRequest[] = [];
const userA = '40000000-0000-4000-8000-000000000001';
const userB = '40000000-0000-4000-8000-000000000002';
const organizer = '40000000-0000-4000-8000-000000000003';
let nextId = 0;

function makeAgendaItem(
  id: string,
  startsAt = '2026-12-26T12:00:00-03:00',
  eventState: 'publicado' | 'cancelado' = 'publicado',
  reservationState: 'confirmada' | 'retirada' = 'confirmada',
): AgendaItem {
  return {
    evento: {
      id,
      organizador_id: organizer,
      titulo: `Actividad ${id}`,
      tipo: 'taller',
      descripcion: 'Actividad sintética',
      inicio: startsAt,
      fin: new Date(Date.parse(startsAt) + 60 * minute).toISOString(),
      zona: 'America/Santiago',
      sede: 'Campus de prueba',
      lugar: 'Sala sintética',
      aforo: 10,
      estado: eventState,
      motivo_cancelacion: eventState === 'cancelado' ? 'Prueba' : null,
      version: 1,
      actualizado_en: '2026-12-25T00:00:00.000Z',
    },
    reserva: {
      evento_id: id,
      aforo: 10,
      libres: 9,
      estado: reservationState,
      posicion: null,
      oferta_id: null,
      vence: null,
      ahora: '2026-12-25T00:00:00.000Z',
      cierre: '2026-12-26T11:30:00-03:00',
      resultado: 'consulta',
    },
  };
}

const minute = 60_000;
const reminders30: UserPreferences = { ...emptyPreferences(), recordatorios_activos: true, anticipacion_minutos: 30 };
const reminders60: UserPreferences = { ...emptyPreferences(), recordatorios_activos: true, anticipacion_minutos: 60 };

function seedReminder(userId: string, eventId: string, triggerAt: number) {
  const identifier = `seed-${++nextId}`;
  scheduled.push({
    identifier,
    content: {
      title: 'Recordatorio de actividad',
      body: `Actividad ${eventId} comienza en 30 minutos.`,
      data: { feature: 'agenda-local-event-reminder', userId, eventId, triggerAt },
    },
    trigger: { type: 'date', date: new Date(triggerAt) },
  } as unknown as Notifications.NotificationRequest);
  return identifier;
}

beforeEach(() => {
  jest.clearAllMocks();
  scheduled.splice(0, scheduled.length);
  nextId = 0;
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-12-25T00:00:00.000Z'));
  jest.mocked(clientForUser).mockResolvedValue({} as never);
  jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({
    status: 'granted', granted: true, canAskAgain: true, expires: 'never',
  } as never);
  jest.mocked(Notifications.requestPermissionsAsync).mockResolvedValue({
    status: 'granted', granted: true, canAskAgain: true, expires: 'never',
  } as never);
  jest.mocked(Notifications.setNotificationChannelAsync).mockResolvedValue(null);
  jest.mocked(Notifications.getAllScheduledNotificationsAsync).mockImplementation(async () => scheduled);
  jest.mocked(Notifications.cancelScheduledNotificationAsync).mockImplementation(async identifier => {
    const index = scheduled.findIndex(item => item.identifier === identifier);
    if (index >= 0) scheduled.splice(index, 1);
  });
  jest.mocked(Notifications.scheduleNotificationAsync).mockImplementation(async request => {
    const identifier = `scheduled-${++nextId}`;
    scheduled.push({
      identifier,
      content: request.content,
      trigger: request.trigger,
    } as unknown as Notifications.NotificationRequest);
    return identifier;
  });
});
afterEach(() => { jest.useRealTimers(); });

test('P04: programa una sola notificación con la anticipación por cuenta', async () => {
  const item = makeAgendaItem('50000000-0000-4000-8000-000000000001');
  const triggerAt = Date.parse(item.evento.inicio!) - 60 * minute;

  expect(await reconcileLocalReminders(userA, [item], reminders60)).toBe('synced');
  expect(scheduled).toHaveLength(1);
  expect(scheduled[0]?.trigger).toMatchObject({ date: new Date(triggerAt) });
  expect(scheduled[0]?.content.data).toMatchObject({
    feature: 'agenda-local-event-reminder', userId: userA, eventId: item.evento.id, triggerAt,
  });
  expect(scheduled[0]?.content.title).toBe('Agenda universitaria');
  expect(scheduled[0]?.content.body).toBe('Tienes un recordatorio.');
  expect(scheduled[0]?.content.body).not.toContain(item.evento.titulo);

  await Promise.all([
    reconcileLocalReminders(userA, [item], reminders60),
    reconcileLocalReminders(userA, [item], reminders60),
  ]);
  expect(scheduled).toHaveLength(1);
  expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
});

test('P04: mueve y cancela el recordatorio cuando cambia la actividad', async () => {
  const original = makeAgendaItem('50000000-0000-4000-8000-000000000002');
  await reconcileLocalReminders(userA, [original], reminders30);
  const oldIdentifier = scheduled[0]!.identifier;
  const moved = makeAgendaItem(original.evento.id, '2026-12-27T12:00:00-03:00');

  await reconcileLocalReminders(userA, [moved], reminders30);
  expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(oldIdentifier);
  expect(scheduled).toHaveLength(1);
  expect(scheduled[0]?.content.data).toMatchObject({
    triggerAt: Date.parse(moved.evento.inicio!) - 30 * minute,
  });

  await reconcileLocalReminders(userA, [makeAgendaItem(moved.evento.id, moved.evento.inicio!, 'cancelado')], reminders30);
  expect(scheduled).toHaveLength(0);
});

test('P04: no programa eventos retirados, cancelados o con la hora de aviso vencida', async () => {
  const withdrawn = makeAgendaItem('50000000-0000-4000-8000-000000000004', undefined, 'publicado', 'retirada');
  const cancelled = makeAgendaItem('50000000-0000-4000-8000-000000000005', undefined, 'cancelado');
  const elapsed = makeAgendaItem('50000000-0000-4000-8000-000000000006', '2026-12-25T00:15:00.000Z');

  await reconcileLocalReminders(userA, [withdrawn, cancelled, elapsed], reminders30);
  expect(scheduled).toHaveLength(0);
  expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
});

test('P04: al cambiar de cuenta cancela recordatorios anteriores', async () => {
  const first = makeAgendaItem('50000000-0000-4000-8000-000000000007');
  const second = makeAgendaItem('50000000-0000-4000-8000-000000000008');
  await reconcileLocalReminders(userA, [first], reminders30);
  const oldIdentifier = scheduled[0]!.identifier;

  await reconcileLocalReminders(userB, [second], reminders30);
  expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(oldIdentifier);
  expect(scheduled).toHaveLength(1);
  expect(scheduled[0]?.content.data).toMatchObject({ userId: userB, eventId: second.evento.id });
});

test('P04: permiso denegado cancela recordatorios y no programa nuevos', async () => {
  const item = makeAgendaItem('50000000-0000-4000-8000-000000000009');
  const oldIdentifier = seedReminder(userA, item.evento.id, Date.parse(item.evento.inicio!) - 30 * minute);
  jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({
    status: 'denied', granted: false, canAskAgain: false, expires: 'never',
  } as never);

  expect(await reconcileLocalReminders(userA, [item], reminders30)).toBe('permission-denied');
  expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(oldIdentifier);
  expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  expect(scheduled).toHaveLength(0);
});

test('P04: desactivar la preferencia cancela recordatorios locales', async () => {
  seedReminder(userA, '50000000-0000-4000-8000-000000000012', Date.now() + 60_000);
  expect(await reconcileLocalReminders(userA, [], emptyPreferences())).toBe('disabled');
  expect(scheduled).toHaveLength(0);
  expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
});

test('P04: cancelar la sesión limpia solo los recordatorios de esa cuenta', async () => {
  seedReminder(userA, '50000000-0000-4000-8000-000000000010', Date.now() + 60_000);
  const otherIdentifier = seedReminder(userB, '50000000-0000-4000-8000-000000000011', Date.now() + 60_000);

  await cancelLocalRemindersForUser(userA);
  expect(scheduled).toHaveLength(1);
  expect(scheduled[0]?.identifier).toBe(otherIdentifier);
  expect(scheduled[0]?.content.data).toMatchObject({ userId: userB });
});

test('P04: solicita permiso local y conserva una denegación del sistema', async () => {
  jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({
    status: 'denied', granted: false, canAskAgain: true, expires: 'never',
  } as never);
  jest.mocked(Notifications.requestPermissionsAsync).mockResolvedValue({
    status: 'denied', granted: false, canAskAgain: false, expires: 'never',
  } as never);

  await expect(requestLocalReminderPermission()).resolves.toBe(false);
  expect(Notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
});
