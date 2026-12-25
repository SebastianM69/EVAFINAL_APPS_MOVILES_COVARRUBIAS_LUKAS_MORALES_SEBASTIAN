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
    baseVersion: number | null; change: EventChange; operationId: string;
  }) {
    const key = `${input.userId}:${input.eventId}`;
    const current = this.records.get(key);
    if (current?.status === 'conflict') return structuredClone(current);
    const previous = current?.pending;
    const server = current ? current.server : input.server;
    const kind = previous?.kind ?? (server ? 'update' : 'create');
    const baseVersion = previous ? previous.baseVersion
      : kind === 'update' ? input.baseVersion ?? server?.version ?? null : null;
    const staleBase = !previous && kind === 'update' && server !== null &&
      baseVersion !== null && server.version > baseVersion;
    const status: PendingEventChange['status'] = staleBase ? 'conflict' : 'pending';
    const reason: ConflictReason | null = staleBase ? 'version' : null;
    const pending: PendingEventChange = {
      userId: input.userId,
      eventId: input.eventId,
      operationId: previous?.operationId ?? input.operationId,
      kind,
      baseVersion,
      change: structuredClone(input.change),
      status,
      conflictReason: reason,
      createdAt: previous?.createdAt ?? '2030-01-01T00:00:00.000Z',
    };
    const saved: CachedEventRecord = {
      userId: input.userId, eventId: input.eventId,
      local: structuredClone(input.local), server: server ? structuredClone(server) : null,
      status, conflictReason: reason, pending,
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
    if (current.status !== 'conflict' || !current.pending) return structuredClone(current);
    if (current.server && current.server.organizador_id !== input.userId) return structuredClone(current);
    const saved: CachedEventRecord = {
      ...current,
      local: { ...current.local, ...input.change, estado: current.local.estado },
      status: 'pending', conflictReason: null,
      pending: {
        ...current.pending, operationId: input.operationId,
        kind: current.server && current.pending.kind === 'create' ? 'update' : current.pending.kind,
        baseVersion: current.server?.version ?? current.pending.baseVersion,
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
    if (current.status !== 'conflict') return structuredClone(current);
    if (!current.server) {
      this.records.delete(key);
      return { ...structuredClone(current), status: 'synced' as const, conflictReason: null, pending: null };
    }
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
  let createError: unknown;
  let readError: unknown;
  let updateError: unknown;
  let organizerEnabled = true;
  const createDraft = jest.fn(async (userId: string, id: string, value: Fields) => {
      if (createError) throw createError;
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
      if (readError) throw readError;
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
    api, rows, writes, createDraft, updateEvent, readAccount,
    seed: (item: OfflineActivity) => rows.set(item.id, structuredClone(item)),
    loseCreateAck: () => { loseCreateAck = true; },
    loseUpdateAck: () => { loseUpdateAck = true; },
    failCreateWith: (error: unknown) => { createError = error; },
    failReadsWith: (error: unknown) => { readError = error; },
    failUpdatesWith: (error: unknown) => { updateError = error; },
    restorePermissions: () => { createError = undefined; readError = undefined; updateError = undefined; organizerEnabled = true; },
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

test('P10: guardar desde editor v1 detecta caché v3 y conserva el conflicto', async () => {
  const store = new MemoryStore();
  const server = remote();
  const base = { ...event, version: 1, lugar: 'B-204' };
  const latest = { ...event, version: 3, lugar: 'B-304' };
  server.seed(latest);
  store.seed(organizer.id, latest);
  const app = service(store, server.api, () => true, operationIds());

  const saved = await app.save(organizer.id, event.id, base, { ...fields, lugar: 'B-303' }, 'publicado', organizer.nombre);
  const pending = await store.getPending(organizer.id, event.id);

  expect(saved.syncStatus).toBe('conflict');
  expect(saved.lugar).toBe('B-303');
  expect(saved.serverSnapshot?.version).toBe(3);
  expect(saved.serverSnapshot?.lugar).toBe('B-304');
  expect(pending?.baseVersion).toBe(1);
  expect(pending?.status).toBe('conflict');
  expect(server.writes.update).toBe(0);
  expect(server.rows.get(event.id)?.version).toBe(3);
});

test('F01: restaurar permisos recupera el borrador cuando el servidor no dio snapshot', async () => {
  const store = new MemoryStore();
  const server = remote();
  let connected = false;
  const nextId = operationIds();
  const app = service(store, server.api, () => connected, nextId);
  const draft = await app.save(organizer.id, newEventId, undefined, fields, 'borrador', organizer.nombre);
  expect(draft.syncStatus).toBe('pending');

  connected = true;
  const denied = Object.assign(new Error('RLS denied'), { status: 403, code: '42501' });
  server.failCreateWith(denied);
  server.failReadsWith(denied);
  const blocked = await app.sync(organizer.id);
  const conflict = await store.getEvent(organizer.id, newEventId);
  expect(blocked.conflicts).toBe(1);
  expect(conflict?.status).toBe('conflict');
  expect(conflict?.server).toBeNull();
  expect(conflict?.local.titulo).toBe(fields.titulo);
  expect(conflict?.pending?.kind).toBe('create');

  server.restorePermissions();
  const recovered = await app.retryConflict(organizer.id, newEventId, fields, 'borrador');
  expect(recovered.syncStatus).toBeUndefined();
  expect(server.writes.create).toBe(1);
  expect((await store.getEvent(organizer.id, newEventId))?.local.titulo).toBe(fields.titulo);
  expect(await store.getPending(organizer.id, newEventId)).toBeNull();
});

test('F01: descartar conflicto sin snapshot borra solo tras la acción explícita', async () => {
  const store = new MemoryStore();
  const server = remote();
  let connected = false;
  const nextId = operationIds();
  const app = service(store, server.api, () => connected, nextId);
  await app.save(organizer.id, newEventId, undefined, fields, 'borrador', organizer.nombre);

  connected = true;
  const denied = Object.assign(new Error('RLS denied'), { status: 403, code: '42501' });
  server.failCreateWith(denied);
  server.failReadsWith(denied);
  await app.sync(organizer.id);
  const beforeDiscard = await store.getEvent(organizer.id, newEventId);
  expect(beforeDiscard?.status).toBe('conflict');
  expect(beforeDiscard?.server).toBeNull();
  expect(beforeDiscard?.local.titulo).toBe(fields.titulo);

  await app.discardConflict(organizer.id, newEventId);
  expect(await store.getEvent(organizer.id, newEventId)).toBeNull();
  expect(await store.getPending(organizer.id, newEventId)).toBeNull();
  expect(server.writes.create).toBe(0);
});

test('F02: rebase de create existente se convierte en update con base versionada', async () => {
  const store = new MemoryStore();
  const server = remote();
  let connected = false;
  const nextId = operationIds();
  const app = service(store, server.api, () => connected, nextId);
  const localFields = { ...fields, lugar: 'B-306' };
  server.seed({ ...event, id: newEventId, organizador_id: organizer.id, version: 3, estado: 'borrador', lugar: 'B-304' });
  await app.save(organizer.id, newEventId, undefined, localFields, 'borrador', organizer.nombre);

  connected = true;
  const conflicted = await app.sync(organizer.id);
  expect(conflicted.conflicts).toBe(1);
  expect((await store.getPending(organizer.id, newEventId))?.kind).toBe('create');
  expect((await store.getEvent(organizer.id, newEventId))?.server?.version).toBe(3);

  const resolved = await app.retryConflict(organizer.id, newEventId, localFields, 'borrador');
  expect(resolved.syncStatus).toBeUndefined();
  expect(server.createDraft).toHaveBeenCalledTimes(1);
  expect(server.writes.create).toBe(0);
  expect(server.writes.update).toBe(1);
  expect(server.rows.get(newEventId)?.version).toBe(4);
  expect(server.rows.get(newEventId)?.lugar).toBe('B-306');
  expect(await store.getPending(organizer.id, newEventId)).toBeNull();
  await app.sync(organizer.id);
  expect(server.writes.update).toBe(1);
});

test('F02: un snapshot ajeno nunca se rebase ni sobreescribe', async () => {
  const store = new MemoryStore();
  const server = remote();
  let connected = false;
  const nextId = operationIds();
  const app = service(store, server.api, () => connected, nextId);
  await app.save(organizer.id, newEventId, undefined, fields, 'borrador', organizer.nombre);
  const pending = await store.getPending(organizer.id, newEventId);
  const foreignOwner = '40000000-0000-4000-8000-000000000099';
  const foreign = { ...event, id: newEventId, organizador_id: foreignOwner, version: 3, estado: 'borrador' as const };
  server.seed(foreign);
  await store.markConflict({ userId: organizer.id, eventId: newEventId, operationId: pending!.operationId, reason: 'version', server: foreign });

  connected = true;
  const resolved = await app.retryConflict(organizer.id, newEventId, fields, 'borrador');
  const after = await store.getPending(organizer.id, newEventId);
  expect(resolved.syncStatus).toBe('conflict');
  expect(after?.kind).toBe('create');
  expect(after?.baseVersion).toBeNull();
  expect(after?.operationId).toBe(pending?.operationId);
  expect(server.writes.update).toBe(0);
  expect(server.rows.get(newEventId)?.organizador_id).toBe(foreignOwner);
});

test.each([500, 503])('F03: HTTP %i conserva la cola y reintenta después', async status => {
  const store = new MemoryStore();
  const server = remote();
  let connected = false;
  const nextId = operationIds();
  const app = service(store, server.api, () => connected, nextId);
  server.seed(event);
  const localFields = { ...fields, lugar: 'B-306' };
  await app.save(organizer.id, event.id, event, localFields, 'borrador', organizer.nombre);
  connected = true;
  server.failUpdatesWith(Object.assign(new Error(`HTTP ${status}`), { status, code: 'PGRST000' }));

  const failed = await app.sync(organizer.id);
  expect(failed.pending).toBe(1);
  expect(failed.conflicts).toBe(0);
  expect((await store.getPending(organizer.id, event.id))?.status).toBe('pending');
  expect((await store.getEvent(organizer.id, event.id))?.local.lugar).toBe('B-306');
  expect(server.writes.update).toBe(0);

  server.failUpdatesWith(undefined);
  const retried = await app.sync(organizer.id);
  expect(retried.pending).toBe(0);
  expect(retried.conflicts).toBe(0);
  expect(server.writes.update).toBe(1);
  expect(server.rows.get(event.id)?.lugar).toBe('B-306');
  await app.sync(organizer.id);
  expect(server.writes.update).toBe(1);
});

test('F03: HTTP 422 se distingue de 5xx transitorio y conserva el borrador rechazado', async () => {
  const store = new MemoryStore();
  const server = remote();
  let connected = false;
  const nextId = operationIds();
  const app = service(store, server.api, () => connected, nextId);
  server.seed(event);
  const localFields = { ...fields, lugar: 'B-307' };
  await app.save(organizer.id, event.id, event, localFields, 'borrador', organizer.nombre);
  connected = true;
  server.failUpdatesWith(Object.assign(new Error('Validation failed'), { status: 422, code: '23514' }));

  const rejected = await app.sync(organizer.id);
  const conflict = await store.getEvent(organizer.id, event.id);
  expect(rejected.conflicts).toBe(1);
  expect(conflict?.conflictReason).toBe('rejected');
  expect(conflict?.local.lugar).toBe('B-307');
  expect(server.rows.get(event.id)?.lugar).not.toBe('B-307');
  expect(server.writes.update).toBe(0);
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
