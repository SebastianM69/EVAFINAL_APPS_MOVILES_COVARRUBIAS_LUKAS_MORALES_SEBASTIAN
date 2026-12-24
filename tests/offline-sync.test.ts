import { Changed, Notice } from '@/data/errors';
import { createEventSyncService, type EventSyncApi, type EventSyncStore } from '@/data/event-sync';
import type { Activity, Fields } from '@/events/model';
import type { CachedEventRecord, ConflictReason, EventChange, OfflineActivity, PendingEventChange } from '@/data/offline-types';
import { sameChange, sameFields } from '@/data/offline-types';
import { event, organizer } from './fixtures';

const fields: Fields = {
  titulo: event.titulo, tipo: event.tipo, descripcion: event.descripcion,
  inicio: event.inicio, fin: event.fin, zona: event.zona,
  sede: event.sede, lugar: event.lugar, aforo: event.aforo,
};
const newEventId = '40000000-0000-4000-8000-000000000010';
const secondUser = '40000000-0000-4000-8000-000000000011';

class MemoryStore implements EventSyncStore {
  private readonly records = new Map<string, CachedEventRecord>();

  seed(userId: string, item: OfflineActivity) {
    this.records.set(`${userId}:${item.id}`, {
      userId, eventId: item.id, local: structuredClone(item), server: structuredClone(item),
      status: 'synced', conflictReason: null, pending: null,
    });
  }

  async getEvent(userId: string, eventId: string) {
    const record = this.records.get(`${userId}:${eventId}`);
    return record ? structuredClone(record) : null;
  }

  async getPending(userId: string, eventId: string) {
    return (await this.getEvent(userId, eventId))?.pending ?? null;
  }

  async listPending(userId: string) {
    return [...this.records.values()]
      .filter(record => record.userId === userId && record.pending !== null)
      .map(record => structuredClone(record.pending!));
  }

  async savePending(input: {
    userId: string; eventId: string; server: OfflineActivity | null; local: OfflineActivity;
    change: EventChange; operationId: string;
  }) {
    const key = `${input.userId}:${input.eventId}`;
    const current = this.records.get(key);
    if (current?.status === 'conflict') return structuredClone(current);
    const previous = current?.pending;
    const server = current ? current.server : input.server;
    const pending: PendingEventChange = {
      userId: input.userId,
      eventId: input.eventId,
      operationId: previous?.operationId ?? input.operationId,
      kind: previous?.kind ?? (server ? 'update' : 'create'),
      baseVersion: previous ? previous.baseVersion : server?.version ?? null,
      change: structuredClone(input.change),
      status: 'pending',
      conflictReason: null,
      createdAt: previous?.createdAt ?? '2030-01-01T00:00:00.000Z',
    };
    const saved: CachedEventRecord = {
      userId: input.userId, eventId: input.eventId,
      local: structuredClone(input.local), server: server ? structuredClone(server) : null,
      status: 'pending', conflictReason: null, pending,
    };
    this.records.set(key, saved);
    return structuredClone(saved);
  }

  async acknowledgeCreate(input: {
    userId: string; eventId: string; operationId: string; sentChange: EventChange;
    server: OfflineActivity; nextOperationId: string;
  }) {
    const key = `${input.userId}:${input.eventId}`;
    const current = this.records.get(key);
    if (!current) return;
    const pending = current.pending;
    if (!pending || pending.operationId !== input.operationId) {
      if (pending?.kind === 'update') {
        this.records.set(key, { ...current, server: structuredClone(input.server) });
      }
      return;
    }
    if (!sameFields(pending.change, input.sentChange) || pending.change.estado !== 'borrador') {
      this.records.set(key, {
        ...current,
        server: structuredClone(input.server),
        status: 'pending',
        pending: {
          ...pending, operationId: input.nextOperationId, kind: 'update',
          baseVersion: input.server.version, status: 'pending', conflictReason: null,
        },
      });
      return;
    }
    this.records.set(key, {
      ...current, local: structuredClone(input.server), server: structuredClone(input.server),
      status: 'synced', conflictReason: null, pending: null,
    });
  }

  async acknowledgeUpdate(input: {
    userId: string; eventId: string; operationId: string; sentChange: EventChange;
    server: OfflineActivity; nextOperationId: string;
  }) {
    const key = `${input.userId}:${input.eventId}`;
    const current = this.records.get(key);
    if (!current) return;
    const pending = current.pending;
    if (!pending || (pending.operationId === input.operationId && sameChange(pending.change, input.sentChange))) {
      this.records.set(key, {
        ...current, local: structuredClone(input.server), server: structuredClone(input.server),
        status: 'synced', conflictReason: null, pending: null,
      });
      return;
    }
    this.records.set(key, {
      ...current,
      server: structuredClone(input.server),
      status: pending.status,
      pending: {
        ...pending,
        operationId: pending.operationId === input.operationId ? input.nextOperationId : pending.operationId,
        baseVersion: input.server.version,
        status: pending.status,
      },
    });
  }

  async markConflict(input: {
    userId: string; eventId: string; operationId: string; reason: ConflictReason;
    server: OfflineActivity | null;
  }) {
    const key = `${input.userId}:${input.eventId}`;
    const current = this.records.get(key);
    if (!current?.pending || current.pending.operationId !== input.operationId) return;
    this.records.set(key, {
      ...current,
      server: input.server ? structuredClone(input.server) : current.server,
      status: 'conflict', conflictReason: input.reason,
      pending: { ...current.pending, status: 'conflict', conflictReason: input.reason },
    });
  }

  async rebaseConflict(input: {
    userId: string; eventId: string; change: EventChange; operationId: string;
  }) {
    const key = `${input.userId}:${input.eventId}`;
    const current = this.records.get(key);
    if (!current) throw new Error('Missing local event');
    if (current.status !== 'conflict' || !current.pending || !current.server) return structuredClone(current);
    const saved: CachedEventRecord = {
      ...current,
      local: { ...current.local, ...input.change, estado: current.local.estado },
      status: 'pending', conflictReason: null,
      pending: {
        ...current.pending, operationId: input.operationId, baseVersion: current.server.version,
        change: structuredClone(input.change), status: 'pending', conflictReason: null,
      },
    };
    this.records.set(key, saved);
    return structuredClone(saved);
  }

  async discardConflict(userId: string, eventId: string) {
    const key = `${userId}:${eventId}`;
    const current = this.records.get(key);
    if (!current) throw new Error('Missing local event');
    if (current.status !== 'conflict' || !current.server) return structuredClone(current);
    const saved: CachedEventRecord = {
      ...current, local: structuredClone(current.server), status: 'synced',
      conflictReason: null, pending: null,
    };
    this.records.set(key, saved);
    return structuredClone(saved);
  }
}

function remote() {
  const rows = new Map<string, OfflineActivity>();
  const writes = { create: 0, update: 0 };
  let loseCreateAck = false;
  let loseUpdateAck = false;
  let updateError: unknown;
  let organizerEnabled = true;
  const createDraft = jest.fn(async (userId: string, id: string, value: Fields) => {
      if (rows.has(id)) throw new Changed();
      const created: OfflineActivity = {
        ...value, id, organizador_id: userId, version: 1, estado: 'borrador',
        motivo_cancelacion: null, actualizado_en: '2030-03-01T00:00:00Z',
        nombre_organizador: organizer.nombre, cupos_libres: null,
      };
      rows.set(id, created);
      writes.create++;
      if (loseCreateAck) { loseCreateAck = false; throw new TypeError('Network request failed'); }
      return structuredClone(created);
    });
  const getEvent = jest.fn(async (userId: string, id: string) => {
      const item = rows.get(id);
      if (!item || (item.estado === 'borrador' && item.organizador_id !== userId)) throw new Notice('Not found');
    return structuredClone(item);
  });
  const readAccount = jest.fn(async (userId: string) => ({
    id: userId, nombre: organizer.nombre, organizador: organizerEnabled && userId === organizer.id,
  }));
  const updateEvent = jest.fn(async (userId: string, item: Activity, change: EventChange) => {
      if (updateError) throw updateError;
      const current = rows.get(item.id);
      if (current && current.organizador_id !== userId) throw new Changed();
      if (!current || current.version !== item.version) throw new Changed();
      const updated: OfflineActivity = {
        ...current, ...change, version: current.version + 1,
        actualizado_en: '2030-03-01T00:01:00Z',
      };
      rows.set(item.id, updated);
      writes.update++;
      if (loseUpdateAck) { loseUpdateAck = false; throw new TypeError('Network request failed'); }
      return structuredClone(updated);
    });
  const api: EventSyncApi = { createDraft, getEvent, readAccount, updateEvent };
  return {
    api, rows, writes, createDraft, readAccount,
    seed: (item: OfflineActivity) => rows.set(item.id, structuredClone(item)),
    loseCreateAck: () => { loseCreateAck = true; },
    loseUpdateAck: () => { loseUpdateAck = true; },
    denyUpdates: () => { updateError = new Changed(); organizerEnabled = false; },
  };
}

function service(store: MemoryStore, api: EventSyncApi, isOnline: () => boolean, nextId: () => string) {
  return createEventSyncService({ store, api, isOnline: async () => isOnline(), newOperationId: nextId });
}

function operationIds() {
  let sequence = 0;
  return () => `h04-operation-${++sequence}`;
}

test('P09: borrador y outbox sobreviven a la recreación del servicio; reintento tras acuse perdido crea una sola fila', async () => {
  const store = new MemoryStore();
  const server = remote();
  let connected = false;
  const nextId = operationIds();
  const firstProcess = service(store, server.api, () => connected, nextId);
  const saved = await firstProcess.save(organizer.id, newEventId, undefined, fields, 'borrador', organizer.nombre);
  expect(saved.syncStatus).toBe('pending');
  expect(server.writes.create).toBe(0);

  connected = true;
  server.loseCreateAck();
  const reopenedProcess = service(store, server.api, () => connected, nextId);
  const firstRetry = await reopenedProcess.sync(organizer.id);
  expect(firstRetry.pending).toBe(1);
  const secondRetry = await service(store, server.api, () => connected, nextId).sync(organizer.id);
  const duplicateReconnect = await reopenedProcess.sync(organizer.id);

  expect(secondRetry.pending).toBe(0);
  expect(duplicateReconnect.pending).toBe(0);
  expect(server.writes.create).toBe(1);
  expect(server.createDraft).toHaveBeenCalledTimes(2);
  expect((await store.getEvent(organizer.id, newEventId))?.status).toBe('synced');
});

test('P09: una edición pendiente se aplica una sola vez tras reinicio y reintento del acuse', async () => {
  const store = new MemoryStore();
  const server = remote();
  server.seed(event);
  store.seed(organizer.id, event);
  let connected = false;
  const nextId = operationIds();
  const offline = service(store, server.api, () => connected, nextId);
  const change = { ...fields, lugar: 'B-305' };
  const saved = await offline.save(organizer.id, event.id, event, change, 'publicado', organizer.nombre);
  expect(saved.syncStatus).toBe('pending');

  connected = true;
  server.loseUpdateAck();
  const firstResponse = await service(store, server.api, () => connected, nextId).sync(organizer.id);
  const secondResponse = await service(store, server.api, () => connected, nextId).sync(organizer.id);
  const duplicateReconnect = await service(store, server.api, () => connected, nextId).sync(organizer.id);

  expect(firstResponse.pending).toBe(1);
  expect(secondResponse.pending).toBe(0);
  expect(duplicateReconnect.pending).toBe(0);
  expect(server.writes.update).toBe(1);
  expect(server.rows.get(event.id)?.version).toBe(event.version + 1);
  expect((await store.getEvent(organizer.id, event.id))?.local.lugar).toBe('B-305');
});

test('P10: versión obsoleta conserva el borrador y permite descartarlo explícitamente', async () => {
  const store = new MemoryStore();
  const server = remote();
  const latest = { ...event, lugar: 'B-304', version: 3 };
  server.seed(latest);
  store.seed(organizer.id, event);
  let connected = false;
  const nextId = operationIds();
  const offline = service(store, server.api, () => connected, nextId);
  await offline.save(organizer.id, event.id, event, { ...fields, lugar: 'B-303' }, 'publicado', organizer.nombre);

  connected = true;
  const result = await service(store, server.api, () => connected, nextId).sync(organizer.id);
  const conflict = await store.getEvent(organizer.id, event.id);
  expect(result.conflicts).toBe(1);
  expect(conflict?.status).toBe('conflict');
  expect(conflict?.local.lugar).toBe('B-303');
  expect(conflict?.server?.lugar).toBe('B-304');
  expect(server.rows.get(event.id)?.version).toBe(3);

  const discarded = await service(store, server.api, () => connected, nextId).discardConflict(organizer.id, event.id);
  expect(discarded.lugar).toBe('B-304');
  expect(discarded.syncStatus).toBeUndefined();
  expect(await store.getPending(organizer.id, event.id)).toBeNull();
});

test('P10: conservar la edición requiere rebase explícito y usa la última versión como base', async () => {
  const store = new MemoryStore();
  const server = remote();
  server.seed({ ...event, lugar: 'B-304', version: 3 });
  store.seed(organizer.id, event);
  let connected = false;
  const nextId = operationIds();
  await service(store, server.api, () => connected, nextId)
    .save(organizer.id, event.id, event, { ...fields, lugar: 'B-303' }, 'publicado', organizer.nombre);

  connected = true;
  const app = service(store, server.api, () => connected, nextId);
  await app.sync(organizer.id);
  const saved = await app.retryConflict(organizer.id, event.id, { ...fields, lugar: 'B-303' }, 'publicado');

  expect(saved.syncStatus).toBeUndefined();
  expect(saved.version).toBe(4);
  expect(saved.lugar).toBe('B-303');
  expect(server.writes.update).toBe(1);
});

test('H04: sincronizar otra cuenta no consulta ni consume su cola', async () => {
  const store = new MemoryStore();
  const server = remote();
  const saved = await service(store, server.api, () => false, operationIds())
    .save(organizer.id, newEventId, undefined, fields, 'borrador', organizer.nombre);
  const result = await service(store, server.api, () => true, operationIds()).sync(secondUser);

  expect(saved.syncStatus).toBe('pending');
  expect(result.pending).toBe(0);
  expect(server.createDraft).not.toHaveBeenCalled();
  expect(await store.getEvent(secondUser, newEventId)).toBeNull();
  expect((await store.getEvent(organizer.id, newEventId))?.status).toBe('pending');
});

test('H04: revocar el permiso conserva la edición y la marca como conflicto', async () => {
  const store = new MemoryStore();
  const server = remote();
  server.seed(event);
  store.seed(organizer.id, event);
  let connected = false;
  const nextId = operationIds();
  await service(store, server.api, () => connected, nextId)
    .save(organizer.id, event.id, event, { ...fields, lugar: 'B-305' }, 'publicado', organizer.nombre);

  connected = true;
  server.denyUpdates();
  const result = await service(store, server.api, () => connected, nextId).sync(organizer.id);
  const saved = await store.getEvent(organizer.id, event.id);
  expect(result.conflicts).toBe(1);
  expect(saved?.status).toBe('conflict');
  expect(saved?.conflictReason).toBe('permission');
  expect(saved?.local.lugar).toBe('B-305');
  expect(saved?.server?.lugar).toBe(event.lugar);
  expect(server.readAccount).toHaveBeenCalledWith(organizer.id);
  expect(server.writes.update).toBe(0);
});
