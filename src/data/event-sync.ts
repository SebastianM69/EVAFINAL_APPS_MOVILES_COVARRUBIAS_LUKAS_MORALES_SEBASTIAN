import { Changed, Notice } from './errors';
import type { Account, Activity, Fields } from '@/events/model';
import type {
  CachedEventRecord, ConflictReason, EventChange, OfflineActivity, PendingEventChange,
} from './offline-types';
import { sameFields } from './offline-types';

export type EventSyncStore = {
  getEvent(userId: string, eventId: string): Promise<CachedEventRecord | null>;
  getPending(userId: string, eventId: string): Promise<PendingEventChange | null>;
  listPending(userId: string): Promise<PendingEventChange[]>;
  savePending(input: {
    userId: string; eventId: string; server: OfflineActivity | null; local: OfflineActivity;
    baseVersion: number | null; change: EventChange; operationId: string;
  }): Promise<CachedEventRecord>;
  acknowledgeCreate(input: {
    userId: string; eventId: string; operationId: string; sentChange: EventChange;
    server: OfflineActivity; nextOperationId: string;
  }): Promise<void>;
  acknowledgeUpdate(input: {
    userId: string; eventId: string; operationId: string; sentChange: EventChange;
    server: OfflineActivity; nextOperationId: string;
  }): Promise<void>;
  markConflict(input: {
    userId: string; eventId: string; operationId: string; reason: ConflictReason;
    server: OfflineActivity | null;
  }): Promise<void>;
  rebaseConflict(input: {
    userId: string; eventId: string; change: EventChange; operationId: string;
  }): Promise<CachedEventRecord>;
  discardConflict(userId: string, eventId: string): Promise<CachedEventRecord>;
};

export type EventSyncApi = {
  createDraft(userId: string, eventId: string, fields: Fields): Promise<Activity>;
  getEvent(userId: string, eventId: string): Promise<OfflineActivity>;
  readAccount(userId: string): Promise<Account>;
  updateEvent(userId: string, item: Activity, change: EventChange): Promise<Activity>;
};

export type SyncResult = { confirmed: number; pending: number; conflicts: number };

type SyncOptions = {
  store: EventSyncStore;
  api: EventSyncApi;
  isOnline: () => Promise<boolean>;
  newOperationId: () => string;
};

class SyncConflict extends Error {
  constructor(readonly server: OfflineActivity | null, readonly reason: ConflictReason) {
    super('La operación requiere resolución.');
  }
}

function fieldsOf(change: EventChange): Fields {
  return {
    titulo: change.titulo, tipo: change.tipo, descripcion: change.descripcion,
    inicio: change.inicio, fin: change.fin, zona: change.zona,
    sede: change.sede, lugar: change.lugar, aforo: change.aforo,
  };
}

function persisted(item: OfflineActivity): OfflineActivity {
  const copy = { ...item };
  delete copy.syncStatus;
  delete copy.serverSnapshot;
  delete copy.conflictReason;
  delete copy.pendingState;
  return copy;
}

function expose(record: CachedEventRecord): OfflineActivity {
  return {
    ...record.local,
    syncStatus: record.status === 'synced' ? undefined : record.status,
    serverSnapshot: record.server ?? undefined,
    conflictReason: record.conflictReason ?? undefined,
    pendingState: record.pending?.change.estado,
  };
}

function matchesChange(item: Activity, change: EventChange) {
  return item.estado === change.estado && sameFields(item, change);
}

export function isNetworkFailure(error: unknown) {
  if (error instanceof TypeError) return /network|fetch/i.test(error.message);
  if (!error || typeof error !== 'object') return false;
  if ('name' in error && (error.name === 'AbortError' || error.name === 'AuthRetryableFetchError')) return true;
  if ('message' in error && typeof error.message === 'string' && /network|fetch/i.test(error.message)) return true;
  if ('status' in error && typeof error.status === 'number'
    && (error.status === 408 || error.status === 429 || error.status >= 500)) return true;
  return false;
}

function permissionFailure(error: unknown) {
  if (!error || typeof error !== 'object') return false;
  const code = 'code' in error ? String(error.code) : '';
  const status = 'status' in error ? Number(error.status) : 0;
  return code === '42501' || code === 'PGRST301' || code === 'PGRST303' || status === 401 || status === 403;
}

function rejectedByServer(error: unknown) {
  return !!error && typeof error === 'object' && 'code' in error;
}

export function createEventSyncService({ store, api, isOnline, newOperationId }: SyncOptions) {
  const active = new Map<string, Promise<SyncResult>>();

  function sync(userId: string): Promise<SyncResult> {
    const running = active.get(userId);
    if (running) return running.then(() => sync(userId));
    const task = flush(userId).finally(() => {
      if (active.get(userId) === task) active.delete(userId);
    });
    active.set(userId, task);
    return task;
  }

  async function save(
    userId: string,
    eventId: string,
    base: OfflineActivity | undefined,
    fields: Fields,
    targetState: EventChange['estado'],
    organizerName: string,
  ) {
    const existing = await store.getEvent(userId, eventId);
    const source = existing?.local ?? base;
    const server = existing ? existing.server : base ?? null;
    const local: OfflineActivity = source ? {
      ...persisted(source), ...fields,
      estado: source.estado,
      version: source.version,
      actualizado_en: source.actualizado_en,
    } : {
      ...fields,
      id: eventId,
      organizador_id: userId,
      version: 1,
      estado: 'borrador',
      motivo_cancelacion: null,
      actualizado_en: new Date().toISOString(),
      nombre_organizador: organizerName,
      cupos_libres: null,
    };
    const baseVersion = base?.serverSnapshot?.version ?? base?.version ?? server?.version ?? null;
    await store.savePending({
      userId, eventId, server, local, baseVersion,
      change: { ...fields, estado: targetState },
      operationId: newOperationId(),
    });
    await sync(userId);
    const saved = await store.getEvent(userId, eventId);
    if (!saved) throw new Error('No se encontró el cambio local después de guardarlo.');
    return expose(saved);
  }

  async function retryConflict(
    userId: string, eventId: string, fields: Fields, targetState: EventChange['estado'],
  ) {
    const current = await store.getEvent(userId, eventId);
    if (!current) throw new Notice('No se encontró la edición guardada en este dispositivo.');
    if (current.status !== 'conflict' || !current.pending) return expose(current);
    if (current.server && current.server.organizador_id !== userId) return expose(current);
    if (!current.server && current.pending.kind === 'update') {
      const server = await latest(userId, eventId);
      if (!server || server.organizador_id !== userId) return expose(current);
      await store.markConflict({
        userId, eventId, operationId: current.pending.operationId, reason: 'version', server,
      });
    }
    await store.rebaseConflict({
      userId, eventId, change: { ...fields, estado: targetState }, operationId: newOperationId(),
    });
    await sync(userId);
    const saved = await store.getEvent(userId, eventId);
    if (!saved) throw new Notice('No se encontró la edición guardada en este dispositivo.');
    return expose(saved);
  }

  async function discardConflict(userId: string, eventId: string) {
    const saved = await store.discardConflict(userId, eventId);
    return expose(saved);
  }

  async function flush(userId: string): Promise<SyncResult> {
    let confirmed = 0;
    let stop = false;
    let online = false;
    try { online = await isOnline(); } catch { online = true; }
    if (!online) {
      const remaining = await store.listPending(userId);
      return { confirmed, pending: remaining.filter(item => item.status === 'pending').length,
        conflicts: remaining.filter(item => item.status === 'conflict').length };
    }

    const initial = await store.listPending(userId);
    for (const queued of initial) {
      let previousOperation: string | undefined;
      while (!stop) {
        const operation = await store.getPending(userId, queued.eventId);
        if (!operation || operation.status !== 'pending' || operation.operationId === previousOperation) break;
        previousOperation = operation.operationId;
        try {
          if (operation.kind === 'create') await create(operation);
          else await update(operation);
          confirmed++;
        } catch (error) {
          if (error instanceof SyncConflict) {
            await store.markConflict({
              userId, eventId: operation.eventId, operationId: operation.operationId,
              reason: error.reason, server: error.server,
            });
            break;
          }
          if (permissionFailure(error)) {
            let server: OfflineActivity | null = null;
            try { server = await latest(operation.userId, operation.eventId); } catch { /* conservar el error de permiso */ }
            await store.markConflict({
              userId, eventId: operation.eventId, operationId: operation.operationId,
              reason: 'permission', server,
            });
            break;
          }
          if (error instanceof Changed) {
            let server: OfflineActivity | null;
            try { server = await latest(operation.userId, operation.eventId); }
            catch { stop = true; break; }
            await store.markConflict({
              userId, eventId: operation.eventId, operationId: operation.operationId,
              reason: 'version', server,
            });
            break;
          }
          if (isNetworkFailure(error)) { stop = true; break; }
          if (rejectedByServer(error)) {
            const server = await latest(operation.userId, operation.eventId).catch(() => null);
            await store.markConflict({
              userId, eventId: operation.eventId, operationId: operation.operationId,
              reason: 'rejected', server,
            });
            break;
          }
          stop = true;
          break;
        }
      }
      if (stop) break;
    }
    const remaining = await store.listPending(userId);
    return {
      confirmed,
      pending: remaining.filter(item => item.status === 'pending').length,
      conflicts: remaining.filter(item => item.status === 'conflict').length,
    };
  }

  async function create(operation: PendingEventChange) {
    let server: Activity;
    try {
      server = await api.createDraft(operation.userId, operation.eventId, fieldsOf(operation.change));
    } catch (error) {
      if (!(error instanceof Changed)) throw error;
      const current = await latest(operation.userId, operation.eventId);
      if (current && current.organizador_id === operation.userId && current.version === 1 &&
        current.estado === 'borrador' && sameFields(current, operation.change)) {
        server = current;
      } else {
        const account = await api.readAccount(operation.userId);
        if (account.id !== operation.userId || !account.organizador) {
          throw new SyncConflict(current, 'permission');
        }
        throw new SyncConflict(current, current ? 'version' : 'unavailable');
      }
    }
    await store.acknowledgeCreate({
      userId: operation.userId, eventId: operation.eventId, operationId: operation.operationId,
      sentChange: operation.change, server, nextOperationId: newOperationId(),
    });
  }

  async function update(operation: PendingEventChange) {
    const current = await store.getEvent(operation.userId, operation.eventId);
    if (!current?.server || operation.baseVersion === null) {
      throw new SyncConflict(null, 'unavailable');
    }
    let server: Activity;
    try {
      server = await api.updateEvent(
        operation.userId, { ...current.server, version: operation.baseVersion }, operation.change,
      );
    } catch (error) {
      if (permissionFailure(error)) throw error;
      if (!(error instanceof Changed)) throw error;
      const latestVersion = await latest(operation.userId, operation.eventId);
      if (latestVersion && latestVersion.organizador_id === operation.userId &&
        latestVersion.version === operation.baseVersion + 1 && matchesChange(latestVersion, operation.change)) {
        server = latestVersion;
      } else {
        const account = await api.readAccount(operation.userId);
        if (account.id !== operation.userId || !account.organizador) {
          throw new SyncConflict(latestVersion, 'permission');
        }
        throw new SyncConflict(latestVersion, latestVersion
          ? latestVersion.version === operation.baseVersion ? 'rejected' : 'version'
          : 'unavailable');
      }
    }
    await store.acknowledgeUpdate({
      userId: operation.userId, eventId: operation.eventId, operationId: operation.operationId,
      sentChange: operation.change, server, nextOperationId: newOperationId(),
    });
  }

  async function latest(userId: string, eventId: string): Promise<OfflineActivity | null> {
  try { return await api.getEvent(userId, eventId); }
    catch (error) {
      if (isNetworkFailure(error)) throw error;
      return null;
    }
  }

  return { save, sync, retryConflict, discardConflict };
}
