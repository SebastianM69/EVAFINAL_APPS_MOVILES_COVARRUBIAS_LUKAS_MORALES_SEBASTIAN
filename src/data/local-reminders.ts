import { AndroidImportance } from 'expo-notifications';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { clientForUser } from './client';
import type { UserPreferences } from './profile';
import type { AgendaItem } from './reservations';

const reminderKind = 'agenda-local-event-reminder';
const reminderChannel = 'agenda-event-reminders';
const minute = 60_000;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

type Reminder = {
  userId: string;
  eventId: string;
  triggerAt: number;
  title: string;
  body: string;
};
type ReminderSyncStatus = 'disabled' | 'permission-denied' | 'synced';
type ReminderData = Pick<Reminder, 'userId' | 'eventId' | 'triggerAt'>;

let queue: Promise<void> = Promise.resolve();

function serialize<T>(task: () => Promise<T>): Promise<T> {
  const result = queue.then(task, task);
  queue = result.then(() => undefined, () => undefined);
  return result;
}

async function ensureAndroidChannel() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(reminderChannel, {
      name: 'Recordatorios de actividades',
      importance: AndroidImportance.DEFAULT,
    });
  }
}

export async function requestLocalReminderPermission() {
  await ensureAndroidChannel();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted || current.status === 'granted') return true;
  const requested = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowBadge: false, allowSound: true },
  });
  return requested.granted || requested.status === 'granted';
}

function desiredReminders(userId: string, items: readonly AgendaItem[], preferences: UserPreferences, now: number) {
  const reminders = new Map<string, Reminder>();
  if (!preferences.recordatorios_activos) return reminders;

  for (const { evento, reserva } of items) {
    if (reserva.estado !== 'confirmada' || evento.estado !== 'publicado' || !evento.inicio) continue;
    const startsAt = Date.parse(evento.inicio);
    const triggerAt = startsAt - preferences.anticipacion_minutos * minute;
    if (!Number.isFinite(startsAt) || triggerAt <= now) continue;
    reminders.set(evento.id, {
      userId,
      eventId: evento.id,
      triggerAt,
      title: 'Recordatorio de actividad',
      body: `${evento.titulo} comienza en ${preferences.anticipacion_minutos} minutos.`,
    });
  }
  return reminders;
}

function reminderData(notification: Notifications.NotificationRequest): ReminderData | undefined {
  const data = notification.content.data;
  if (data?.feature !== reminderKind) return undefined;
  return {
    userId: typeof data.userId === 'string' ? data.userId : '',
    eventId: typeof data.eventId === 'string' ? data.eventId : '',
    triggerAt: typeof data.triggerAt === 'number' ? data.triggerAt : NaN,
  };
}

export function reconcileLocalReminders(
  userId: string,
  items: readonly AgendaItem[],
  preferences: UserPreferences,
): Promise<ReminderSyncStatus> {
  return serialize(async () => {
    await clientForUser(userId);
    const candidates = desiredReminders(userId, items, preferences, Date.now());
    const permission = candidates.size ? await Notifications.getPermissionsAsync() : undefined;
    const permissionGranted = !!permission && (permission.granted || permission.status === 'granted');
    const wanted = candidates.size && permissionGranted ? candidates : new Map<string, Reminder>();
    if (wanted.size) await ensureAndroidChannel();

    const retained = new Set<string>();
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const notification of [...scheduled]) {
      const current = reminderData(notification);
      if (!current) continue;
      const target = current.userId === userId ? wanted.get(current.eventId) : undefined;
      if (!target || current.triggerAt !== target.triggerAt ||
          notification.content.title !== target.title || notification.content.body !== target.body ||
          retained.has(target.eventId)) {
        await Notifications.cancelScheduledNotificationAsync(notification.identifier);
      } else {
        retained.add(target.eventId);
      }
    }

    for (const reminder of wanted.values()) {
      if (retained.has(reminder.eventId)) continue;
      await Notifications.scheduleNotificationAsync({
        content: {
          title: reminder.title,
          body: reminder.body,
          sound: 'default',
          data: { feature: reminderKind, ...reminder },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: new Date(reminder.triggerAt),
          ...(Platform.OS === 'android' ? { channelId: reminderChannel } : {}),
        },
      });
    }

    if (!preferences.recordatorios_activos) return 'disabled';
    return candidates.size && !permissionGranted ? 'permission-denied' : 'synced';
  });
}

export function cancelLocalRemindersForUser(userId: string): Promise<void> {
  return serialize(async () => {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const notification of [...scheduled]) {
      if (reminderData(notification)?.userId === userId) {
        await Notifications.cancelScheduledNotificationAsync(notification.identifier);
      }
    }
  });
}
