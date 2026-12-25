import { AESEncryptionKey } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import * as SQLite from 'expo-sqlite';
import type { Account } from '@/events/model';
import type {
  CachedEventRecord, ConflictReason, EventChange, OfflineActivity, PendingEventChange,
} from './offline-types';
import { sameChange, sameFields } from './offline-types';

type Database = Awaited<ReturnType<typeof SQLite.openDatabaseAsync>>;
type EventRow = {
  userId: string;
  eventId: string;
  serverJson: string | null;
  localJson: string;
  syncStatus: CachedEventRecord['status'];
  eventConflictReason: ConflictReason | null;
  operationId: string | null;
  kind: PendingEventChange['kind'] | null;
  baseVersion: number | null;
  changeJson: string | null;
  pendingStatus: PendingEventChange['status'] | null;
  pendingConflictReason: ConflictReason | null;
  createdAt: string | null;
};
type PendingRow = {
  user_id: string;
  event_id: string;
  operation_id: string;
  kind: PendingEventChange['kind'];
  base_version: number | null;
  change_json: string;
  status: PendingEventChange['status'];
  conflict_reason: ConflictReason | null;
  created_at: string;
};

type SavePendingInput = {
  userId: string;
  eventId: string;
  server: OfflineActivity | null;
  local: OfflineActivity;
  baseVersion: number | null;
  change: EventChange;
  operationId: string;
};
type AcknowledgeInput = {
  userId: string;
  eventId: string;
  operationId: string;
  sentChange: EventChange;
  server: OfflineActivity;
  nextOperationId: string;
};

const databaseName = 'agenda-h04.db';
const keyName = 'agenda-h04-sqlcipher-key-v1';
const schema = `
  CREATE TABLE IF NOT EXISTS auth_storage (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS account_cache (
    user_id TEXT PRIMARY KEY NOT NULL,
    payload TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS event_cache (
    user_id TEXT NOT NULL,
    event_id TEXT NOT NULL,
    server_json TEXT,
    local_json TEXT NOT NULL,
    sync_status TEXT NOT NULL CHECK (sync_status IN ('synced', 'pending', 'conflict')),
    conflict_reason TEXT,
    PRIMARY KEY (user_id, event_id)
  );
  CREATE TABLE IF NOT EXISTS event_outbox (
    user_id TEXT NOT NULL,
    event_id TEXT NOT NULL,
    operation_id TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('create', 'update')),
    base_version INTEGER,
    change_json TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('pending', 'conflict')),
    conflict_reason TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (user_id, event_id),
    UNIQUE (user_id, operation_id),
    FOREIGN KEY (user_id, event_id) REFERENCES event_cache (user_id, event_id) ON DELETE CASCADE
  );
`;

let opened: Promise<Database> | undefined;
let serial: Promise<void> = Promise.resolve();
const listeners = new Map<string, Set<() => void>>();

async function encryptionKey() {
  const stored = await SecureStore.getItemAsync(keyName);
  if (stored) return stored;
  const generated = await (await AESEncryptionKey.generate(256)).encoded('hex');
  await SecureStore.setItemAsync(keyName, generated, {
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
  });
  return generated;
}

async function openDatabase() {
  const key = await encryptionKey();
  const db = await SQLite.openDatabaseAsync(databaseName);
  try {
    const cipher = await db.getFirstAsync<{ cipher_version: string }>('PRAGMA cipher_version');
    if (!cipher?.cipher_version) {
      throw new Error('SQLCipher no está disponible en esta compilación. Recompila la app nativa con useSQLCipher.');
    }
    await db.execAsync(`PRAGMA key = '${key}'`);
    await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = ON;');
    await db.withTransactionAsync(() => db.execAsync(schema));
    return db;
  } catch (error) {
    await db.closeAsync();
    throw error;
  }
}

function database() {
  if (!opened) {
    const pending = openDatabase();
    opened = pending;
    void pending.catch(() => { if (opened === pending) opened = undefined; });
  }
  return opened;
}

function run<T>(work: (db: Database) => Promise<T>): Promise<T> {
  const result = serial.then(async () => work(await database()));
  serial = result.then(() => undefined, () => undefined);
  return result;
}

function json(item: OfflineActivity | null) {
  if (!item) return null;
  const stored = { ...item };
  delete stored.syncStatus;
  delete stored.serverSnapshot;
  delete stored.conflictReason;
  delete stored.pendingState;
  return JSON.stringify(stored);
}

function record(row: EventRow | null): CachedEventRecord | null {
  if (!row) return null;
  const pending = row.operationId && row.kind && row.changeJson && row.pendingStatus && row.createdAt
    ? {
        userId: row.userId,
        eventId: row.eventId,
        operationId: row.operationId,
        kind: row.kind,
        baseVersion: row.baseVersion,
        change: JSON.parse(row.changeJson) as EventChange,
        status: row.pendingStatus,
        conflictReason: row.pendingConflictReason,
        createdAt: row.createdAt,
      }
    : null;
  return {
    userId: row.userId,
    eventId: row.eventId,
    local: JSON.parse(row.localJson) as OfflineActivity,
    server: row.serverJson ? JSON.parse(row.serverJson) as OfflineActivity : null,
    status: row.syncStatus,
    conflictReason: row.eventConflictReason,
    pending,
  };
}

async function eventRow(db: Database, userId: string, eventId: string) {
  return db.getFirstAsync<EventRow>(`
    SELECT e.user_id AS userId, e.event_id AS eventId,
      e.server_json AS serverJson, e.local_json AS localJson,
      e.sync_status AS syncStatus, e.conflict_reason AS eventConflictReason,
      o.operation_id AS operationId, o.kind AS kind, o.base_version AS baseVersion,
      o.change_json AS changeJson, o.status AS pendingStatus,
      o.conflict_reason AS pendingConflictReason, o.created_at AS createdAt
    FROM event_cache AS e
    LEFT JOIN event_outbox AS o ON o.user_id = e.user_id AND o.event_id = e.event_id
    WHERE e.user_id = ? AND e.event_id = ?
  `, userId, eventId);
}

async function readEvent(db: Database, userId: string, eventId: string) {
  return record(await eventRow(db, userId, eventId));
}

function incoming(item: OfflineActivity, cached?: OfflineActivity) {
  return {
    ...item,
    ...(item.nombre_organizador === undefined && cached?.nombre_organizador !== undefined
      ? { nombre_organizador: cached.nombre_organizador } : {}),
    ...(item.cupos_libres === undefined && cached?.cupos_libres !== undefined
      ? { cupos_libres: cached.cupos_libres } : {}),
  };
}

async function cacheRemoteEvent(db: Database, userId: string, item: OfflineActivity) {
  const existing = await readEvent(db, userId, item.id);
  if (existing?.server && item.version < existing.server.version) return false;
  const server = incoming(item, existing?.local);
  const serverJson = json(server)!;
  if (!existing || existing.status === 'synced') {
    await db.runAsync(`
      INSERT INTO event_cache (user_id, event_id, server_json, local_json, sync_status, conflict_reason)
      VALUES (?, ?, ?, ?, 'synced', NULL)
      ON CONFLICT (user_id, event_id) DO UPDATE SET
        server_json = excluded.server_json, local_json = excluded.local_json,
        sync_status = 'synced', conflict_reason = NULL
    `, userId, item.id, serverJson, serverJson);
    return false;
  }

  let status = existing.status;
  let reason = existing.conflictReason;
  const pending = existing.pending;
  if (pending?.status === 'pending') {
    const createMismatch = pending.kind === 'create' && (
      server.organizador_id !== userId || server.version !== 1 || server.estado !== 'borrador' ||
      !sameFields(server, pending.change)
    );
    const updateAlreadyApplied = pending.kind === 'update' && pending.baseVersion !== null &&
      server.version === pending.baseVersion + 1 && sameChange(server as EventChange, pending.change);
    const updateMismatch = pending.kind === 'update' && pending.baseVersion !== null &&
      server.version !== pending.baseVersion && !updateAlreadyApplied;
    if (createMismatch || updateMismatch) {
      status = 'conflict';
      reason = 'version';
      await db.runAsync(`
        UPDATE event_outbox SET status = 'conflict', conflict_reason = ?, updated_at = ?
        WHERE user_id = ? AND event_id = ?
      `, reason, new Date().toISOString(), userId, item.id);
    }
  }
  await db.runAsync(`
    UPDATE event_cache SET server_json = ?, sync_status = ?, conflict_reason = ?
    WHERE user_id = ? AND event_id = ?
  `, serverJson, status, reason, userId, item.id);
  return status !== existing.status;
}

async function pendingRow(db: Database, userId: string, eventId: string) {
  return db.getFirstAsync<PendingRow>(`
    SELECT user_id, event_id, operation_id, kind, base_version, change_json,
      status, conflict_reason, created_at
    FROM event_outbox WHERE user_id = ? AND event_id = ?
  `, userId, eventId);
}

function pendingEvent(row: PendingRow | null): PendingEventChange | null {
  if (!row) return null;
  return {
    userId: row.user_id,
    eventId: row.event_id,
    operationId: row.operation_id,
    kind: row.kind,
    baseVersion: row.base_version,
    change: JSON.parse(row.change_json) as EventChange,
    status: row.status,
    conflictReason: row.conflict_reason,
    createdAt: row.created_at,
  };
}


export async function initializeOfflineStore() {
  await run(async () => undefined);
}

export const authStorage = {
  async getItem(key: string) {
    const row = await run(db => db.getFirstAsync<{ value: string }>(
      'SELECT value FROM auth_storage WHERE key = ?', key,
    ));
    return row?.value ?? null;
  },
  async setItem(key: string, value: string) {
    await run(async db => {
      await db.runAsync(`
        INSERT INTO auth_storage (key, value) VALUES (?, ?)
        ON CONFLICT (key) DO UPDATE SET value = excluded.value
      `, key, value);
    });
  },
  async removeItem(key: string) {
    await run(async db => { await db.runAsync('DELETE FROM auth_storage WHERE key = ?', key); });
  },
};

export async function getCachedAccount(userId: string): Promise<Account | null> {
  const row = await run(db => db.getFirstAsync<{ payload: string }>(
    'SELECT payload FROM account_cache WHERE user_id = ?', userId,
  ));
  return row ? JSON.parse(row.payload) as Account : null;
}

export async function cacheAccount(account: Account) {
  await run(async db => {
    await db.runAsync(`
      INSERT INTO account_cache (user_id, payload, updated_at) VALUES (?, ?, ?)
      ON CONFLICT (user_id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at
    `, account.id, JSON.stringify(account), new Date().toISOString());
  });
}

export async function getCachedEvent(userId: string, eventId: string) {
  return run(async db => record(await eventRow(db, userId, eventId)));
}

export async function getCachedEvents(userId: string) {
  return run(async db => {
    const rows = await db.getAllAsync<EventRow>(`
      SELECT e.user_id AS userId, e.event_id AS eventId,
        e.server_json AS serverJson, e.local_json AS localJson,
        e.sync_status AS syncStatus, e.conflict_reason AS eventConflictReason,
        o.operation_id AS operationId, o.kind AS kind, o.base_version AS baseVersion,
        o.change_json AS changeJson, o.status AS pendingStatus,
        o.conflict_reason AS pendingConflictReason, o.created_at AS createdAt
      FROM event_cache AS e
      LEFT JOIN event_outbox AS o ON o.user_id = e.user_id AND o.event_id = e.event_id
      WHERE e.user_id = ?
    `, userId);
    return rows.map(record).filter((value): value is CachedEventRecord => value !== null);
  });
}

export async function cacheRemoteEvents(userId: string, items: readonly OfflineActivity[]) {
  const changed = await run(async db => {
    let conflict = false;
    await db.withTransactionAsync(async () => {
      for (const item of items) conflict = await cacheRemoteEvent(db, userId, item) || conflict;
    });
    return conflict;
  });
  if (changed) notify(userId);
}

export async function savePendingEvent(input: SavePendingInput) {
  const result = await run(async db => {
    const saved: { value?: CachedEventRecord } = {};
    await db.withTransactionAsync(async () => {
      const existing = await readEvent(db, input.userId, input.eventId);
      if (existing?.status === 'conflict') {
        saved.value = existing;
        return;
      }
      const pending = existing?.pending ?? null;
      const server = existing ? existing.server : input.server;
      const kind = pending?.kind ?? (server ? 'update' : 'create');
      const baseVersion = pending ? pending.baseVersion
        : kind === 'update' ? input.baseVersion ?? server?.version ?? null : null;
      const staleBase = !pending && kind === 'update' && server !== null &&
        baseVersion !== null && server.version > baseVersion;
      const status: PendingEventChange['status'] = staleBase ? 'conflict' : 'pending';
      const reason: ConflictReason | null = staleBase ? 'version' : null;
      const operationId = pending?.operationId ?? input.operationId;
      const now = new Date().toISOString();
      const serverJson = json(server);
      await db.runAsync(`
        INSERT INTO event_cache (user_id, event_id, server_json, local_json, sync_status, conflict_reason)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT (user_id, event_id) DO UPDATE SET
          server_json = excluded.server_json, local_json = excluded.local_json,
          sync_status = excluded.sync_status, conflict_reason = excluded.conflict_reason
      `, input.userId, input.eventId, serverJson, json(input.local), status, reason);
      await db.runAsync(`
        INSERT INTO event_outbox (
          user_id, event_id, operation_id, kind, base_version, change_json,
          status, conflict_reason, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT (user_id, event_id) DO UPDATE SET
          change_json = excluded.change_json, status = excluded.status,
          conflict_reason = excluded.conflict_reason, updated_at = excluded.updated_at
      `, input.userId, input.eventId, operationId, kind, baseVersion,
      JSON.stringify(input.change), status, reason, now, now);
      saved.value = await readEvent(db, input.userId, input.eventId) ?? undefined;
    });
    return saved.value;
  });
  if (!result) throw new Error('No se pudo guardar el cambio local.');
  if (result.status !== 'synced') notify(input.userId);
  return result;
}

export async function listPendingEvents(userId: string) {
  return run(async db => {
    const rows = await db.getAllAsync<PendingRow>(`
      SELECT user_id, event_id, operation_id, kind, base_version, change_json,
        status, conflict_reason, created_at
      FROM event_outbox WHERE user_id = ?
      ORDER BY created_at, event_id
    `, userId);
    return rows.map(pendingEvent).filter((value): value is PendingEventChange => value !== null);
  });
}

export async function getPendingEvent(userId: string, eventId: string) {
  return run(async db => pendingEvent(await pendingRow(db, userId, eventId)));
}

export async function acknowledgeCreate(input: AcknowledgeInput) {
  const changed = await run(async db => {
    let notified = false;
    await db.withTransactionAsync(async () => {
      const current = await readEvent(db, input.userId, input.eventId);
      if (!current) return;
      const serverJson = json(input.server)!;
      const pending = current.pending;
      if (!pending || pending.operationId !== input.operationId) {
        if (pending?.kind === 'update') {
          await db.runAsync(`
            UPDATE event_outbox SET base_version = ?, updated_at = ?
            WHERE user_id = ? AND event_id = ?
          `, input.server.version, new Date().toISOString(), input.userId, input.eventId);
          await db.runAsync(`
            UPDATE event_cache SET server_json = ? WHERE user_id = ? AND event_id = ?
          `, serverJson, input.userId, input.eventId);
        }
        return;
      }
      const needsUpdate = !sameFields(pending.change, input.sentChange) || pending.change.estado !== 'borrador';
      if (needsUpdate) {
        const now = new Date().toISOString();
        await db.runAsync(`
          UPDATE event_outbox SET operation_id = ?, kind = 'update', base_version = ?,
            status = 'pending', conflict_reason = NULL, updated_at = ?
          WHERE user_id = ? AND event_id = ?
        `, input.nextOperationId, input.server.version, now, input.userId, input.eventId);
        await db.runAsync(`
          UPDATE event_cache SET server_json = ?, sync_status = 'pending', conflict_reason = NULL
          WHERE user_id = ? AND event_id = ?
        `, serverJson, input.userId, input.eventId);
      } else {
        await db.runAsync('DELETE FROM event_outbox WHERE user_id = ? AND event_id = ?', input.userId, input.eventId);
        await db.runAsync(`
          UPDATE event_cache SET server_json = ?, local_json = ?, sync_status = 'synced', conflict_reason = NULL
          WHERE user_id = ? AND event_id = ?
        `, serverJson, serverJson, input.userId, input.eventId);
      }
      notified = true;
    });
    return notified;
  });
  if (changed) notify(input.userId);
}

export async function acknowledgeUpdate(input: AcknowledgeInput) {
  const changed = await run(async db => {
    let notified = false;
    await db.withTransactionAsync(async () => {
      const current = await readEvent(db, input.userId, input.eventId);
      if (!current) return;
      const serverJson = json(input.server)!;
      const pending = current.pending;
      if (!pending) {
        await db.runAsync(`
          UPDATE event_cache SET server_json = ?, local_json = ?, sync_status = 'synced', conflict_reason = NULL
          WHERE user_id = ? AND event_id = ?
        `, serverJson, serverJson, input.userId, input.eventId);
        notified = true;
        return;
      }
      if (pending.operationId === input.operationId && sameChange(pending.change, input.sentChange)) {
        await db.runAsync('DELETE FROM event_outbox WHERE user_id = ? AND event_id = ?', input.userId, input.eventId);
        await db.runAsync(`
          UPDATE event_cache SET server_json = ?, local_json = ?, sync_status = 'synced', conflict_reason = NULL
          WHERE user_id = ? AND event_id = ?
        `, serverJson, serverJson, input.userId, input.eventId);
        notified = true;
        return;
      }
      if (pending.operationId === input.operationId) {
        await db.runAsync(`
          UPDATE event_outbox SET operation_id = ?, base_version = ?, status = 'pending',
            conflict_reason = NULL, updated_at = ?
          WHERE user_id = ? AND event_id = ?
        `, input.nextOperationId, input.server.version, new Date().toISOString(), input.userId, input.eventId);
        await db.runAsync(`
          UPDATE event_cache SET server_json = ?, sync_status = 'pending', conflict_reason = NULL
          WHERE user_id = ? AND event_id = ?
        `, serverJson, input.userId, input.eventId);
      } else {
        await db.runAsync(`
          UPDATE event_outbox SET base_version = ?, updated_at = ?
          WHERE user_id = ? AND event_id = ?
        `, input.server.version, new Date().toISOString(), input.userId, input.eventId);
        await db.runAsync(`
          UPDATE event_cache SET server_json = ? WHERE user_id = ? AND event_id = ?
        `, serverJson, input.userId, input.eventId);
      }
      notified = true;
    });
    return notified;
  });
  if (changed) notify(input.userId);
}

export async function markEventConflict(input: {
  userId: string; eventId: string; operationId: string; reason: ConflictReason; server: OfflineActivity | null;
}) {
  const changed = await run(async db => {
    let notified = false;
    await db.withTransactionAsync(async () => {
      const current = await readEvent(db, input.userId, input.eventId);
      if (!current?.pending || current.pending.operationId !== input.operationId) return;
      const latestServer = input.server ? incoming(input.server, current.local) : current.server;
      const serverJson = json(latestServer);
      const changed = current.status !== 'conflict' || current.conflictReason !== input.reason ||
        JSON.stringify(current.server) !== JSON.stringify(latestServer);
      if (!changed) return;
      const now = new Date().toISOString();
      await db.runAsync(`
        UPDATE event_outbox SET status = 'conflict', conflict_reason = ?, updated_at = ?
        WHERE user_id = ? AND event_id = ?
      `, input.reason, now, input.userId, input.eventId);
      await db.runAsync(`
        UPDATE event_cache SET server_json = ?, sync_status = 'conflict', conflict_reason = ?
        WHERE user_id = ? AND event_id = ?
      `, serverJson, input.reason, input.userId, input.eventId);
      notified = true;
    });
    return notified;
  });
  if (changed) notify(input.userId);
}

export async function rebaseEventConflict(input: {
  userId: string; eventId: string; change: EventChange; operationId: string;
}) {
  const result = await run(async db => {
    const saved: { value?: CachedEventRecord } = {};
    await db.withTransactionAsync(async () => {
      const current = await readEvent(db, input.userId, input.eventId);
      if (!current) return;
      if (current.status !== 'conflict' || !current.pending) {
        saved.value = current;
        return;
      }
      if (current.server && current.server.organizador_id !== input.userId) {
        saved.value = current;
        return;
      }
      const local = { ...current.local, ...input.change, estado: current.local.estado };
      const kind = current.server && current.pending.kind === 'create' ? 'update' : current.pending.kind;
      const baseVersion = current.server?.version ?? current.pending.baseVersion;
      const now = new Date().toISOString();
      await db.runAsync(`
        UPDATE event_outbox SET operation_id = ?, kind = ?, base_version = ?, change_json = ?,
          status = 'pending', conflict_reason = NULL, updated_at = ?
        WHERE user_id = ? AND event_id = ?
      `, input.operationId, kind, baseVersion, JSON.stringify(input.change), now, input.userId, input.eventId);
      await db.runAsync(`
        UPDATE event_cache SET local_json = ?, sync_status = 'pending', conflict_reason = NULL
        WHERE user_id = ? AND event_id = ?
      `, json(local), input.userId, input.eventId);
      saved.value = await readEvent(db, input.userId, input.eventId) ?? undefined;
    });
    return saved.value;
  });
  if (!result) throw new Error('No se encontró el cambio local.');
  if (result.status === 'pending') notify(input.userId);
  return result;
}

export async function discardEventConflict(userId: string, eventId: string) {
  const result = await run(async db => {
    const saved: { value?: CachedEventRecord } = {};
    await db.withTransactionAsync(async () => {
      const current = await readEvent(db, userId, eventId);
      if (!current) return;
      if (current.status !== 'conflict') {
        saved.value = current;
        return;
      }
      if (!current.server) {
        await db.runAsync('DELETE FROM event_outbox WHERE user_id = ? AND event_id = ?', userId, eventId);
        await db.runAsync('DELETE FROM event_cache WHERE user_id = ? AND event_id = ?', userId, eventId);
        saved.value = { ...current, status: 'synced', conflictReason: null, pending: null };
        return;
      }
      await db.runAsync('DELETE FROM event_outbox WHERE user_id = ? AND event_id = ?', userId, eventId);
      await db.runAsync(`
        UPDATE event_cache SET local_json = server_json, sync_status = 'synced', conflict_reason = NULL
        WHERE user_id = ? AND event_id = ?
      `, userId, eventId);
      saved.value = {
        userId, eventId, local: current.server, server: current.server,
        status: 'synced', conflictReason: null, pending: null,
      };
    });
    return saved.value;
  });
  if (!result) throw new Error('No se encontró el cambio local.');
  if (result.status === 'synced') notify(userId);
  return result;
}

export async function pendingEventCount(userId: string) {
  const row = await run(db => db.getFirstAsync<{ count: number }>(`
    SELECT COUNT(*) AS count FROM event_outbox WHERE user_id = ?
  `, userId));
  return row?.count ?? 0;
}

export async function removeCachedEvent(userId: string, eventId: string) {
  await run(async db => { await db.runAsync('DELETE FROM event_cache WHERE user_id = ? AND event_id = ?', userId, eventId); });
  notify(userId);
}

export function subscribeToLocalChanges(userId: string, listener: () => void) {
  const group = listeners.get(userId) ?? new Set<() => void>();
  group.add(listener);
  listeners.set(userId, group);
  return () => {
    group.delete(listener);
    if (!group.size) listeners.delete(userId);
  };
}

function notify(userId: string) {
  for (const listener of listeners.get(userId) ?? []) listener();
}
