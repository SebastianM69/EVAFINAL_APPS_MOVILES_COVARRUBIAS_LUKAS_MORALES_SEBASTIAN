import type * as OfflineStore from '@/data/offline-store';
import { event, organizer } from './fixtures';

type CachedRow = {
  userId: string;
  eventId: string;
  serverJson: string | null;
  localJson: string;
  syncStatus: 'synced';
  eventConflictReason: null;
  operationId: null;
  kind: null;
  baseVersion: null;
  changeJson: null;
  pendingStatus: null;
  pendingConflictReason: null;
  createdAt: null;
};

test('P10: una respuesta remota v1 tardía no reemplaza el registro confirmado v2', async () => {
  jest.resetModules();
  const confirmed = { ...event, version: 2, lugar: 'B-305' };
  const stale = { ...event, version: 1, lugar: 'B-204' };
  let row: CachedRow = {
    userId: organizer.id,
    eventId: event.id,
    serverJson: JSON.stringify(confirmed),
    localJson: JSON.stringify(confirmed),
    syncStatus: 'synced',
    eventConflictReason: null,
    operationId: null,
    kind: null,
    baseVersion: null,
    changeJson: null,
    pendingStatus: null,
    pendingConflictReason: null,
    createdAt: null,
  };
  const db = {
    getFirstAsync: jest.fn(async (sql: string) => {
      if (sql.includes('PRAGMA cipher_version')) return { cipher_version: 'test' };
      return { ...row };
    }),
    getAllAsync: jest.fn(async () => []),
    runAsync: jest.fn(async (sql: string, ...values: unknown[]) => {
      if (sql.includes('INSERT INTO event_cache')) {
        row = {
          ...row,
          userId: values[0] as string,
          eventId: values[1] as string,
          serverJson: values[2] as string,
          localJson: values[3] as string,
          syncStatus: 'synced',
          eventConflictReason: null,
        };
      }
      return { changes: 1 };
    }),
    execAsync: jest.fn(async () => undefined),
    withTransactionAsync: jest.fn(async (work: () => Promise<unknown>) => { await work(); }),
    closeAsync: jest.fn(async () => undefined),
  };

  jest.doMock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn(async () => db) }));
  jest.doMock('expo-secure-store', () => ({
    getItemAsync: jest.fn(async () => 'synthetic-test-key'),
    setItemAsync: jest.fn(),
    AFTER_FIRST_UNLOCK: 'AFTER_FIRST_UNLOCK',
  }));
  jest.doMock('expo-crypto', () => ({
    AESEncryptionKey: { generate: jest.fn(async () => ({ encoded: async () => 'synthetic-test-key' })) },
  }));

  const store = jest.requireActual('@/data/offline-store') as typeof OfflineStore;
  await store.cacheRemoteEvents(organizer.id, [stale]);
  const cached = await store.getCachedEvent(organizer.id, event.id);

  expect(cached?.server?.version).toBe(2);
  expect(cached?.server?.lugar).toBe('B-305');
  expect(cached?.local.version).toBe(2);
  expect(cached?.local.lugar).toBe('B-305');
  expect(db.runAsync).not.toHaveBeenCalled();
});
