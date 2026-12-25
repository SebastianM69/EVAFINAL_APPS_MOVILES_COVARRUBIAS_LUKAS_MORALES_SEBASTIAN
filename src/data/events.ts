import { randomUUID } from 'expo-crypto';
import * as Network from 'expo-network';
import { z } from 'zod';
import { row, type Activity, type Account, type Fields } from '@/events/model';
import { Changed, clientForUser, Notice } from './client';
import { SessionChanged } from './errors';
import { createEventSyncService, isNetworkFailure } from './event-sync';
import {
  acknowledgeCreate, acknowledgeUpdate, cacheAccount, cacheRemoteEvents,
  discardEventConflict, getCachedAccount, getCachedEvent, getCachedEvents,
  getPendingEvent, initializeOfflineStore, listPendingEvents, markEventConflict,
  pendingEventCount, rebaseEventConflict, removeCachedEvent, savePendingEvent,
  subscribeToLocalChanges,
} from './offline-store';
import type { CachedEventRecord, EventChange, OfflineActivity } from './offline-types';

const detail = row.extend({ nombre_organizador: z.string() });
const listing = row.extend({
  cupos_libres: z.int().nonnegative().nullable(), nombre_organizador: z.string().optional(),
});
type Listing = z.infer<typeof listing>;
export type Detail = z.infer<typeof detail>;
export type LocalDetail = Detail & Pick<OfflineActivity, 'syncStatus' | 'serverSnapshot' | 'conflictReason' | 'pendingState'>;
export type LocalListing = Listing & Pick<OfflineActivity, 'syncStatus' | 'serverSnapshot' | 'conflictReason' | 'pendingState'>;
export const pageSize = 20;

const accountSchema = z.object({ id: z.uuid(), nombre: z.string(), organizador: z.boolean() });
const eventSync = createEventSyncService({
  store: {
    getEvent: getCachedEvent,
    getPending: getPendingEvent,
    listPending: listPendingEvents,
    savePending: savePendingEvent,
    acknowledgeCreate,
    acknowledgeUpdate,
    markConflict: markEventConflict,
    rebaseConflict: rebaseEventConflict,
    discardConflict: discardEventConflict,
  },
  api: {
    createDraft: createDraftRemote, getEvent: getEventRemote,
    readAccount: readAccountRemote, updateEvent: updateEventRemote,
  },
  isOnline: async () => {
    const state = await Network.getNetworkStateAsync();
    return state.isConnected !== false;
  },
  newOperationId: randomUUID,
});

function unpackPostgrest<T>(response: { data: T; error: object | null; status: number }): T {
  if (response.error) throw Object.assign(response.error, { status: response.status });
  return response.data;
}

async function readAccountRemote(id: string): Promise<Account> {
  const api = await clientForUser(id);
  const [profileResponse, accessResponse] = await Promise.all([
    api.from('perfiles').select('nombre').eq('id', id).single(),
    api.from('permisos').select('organizador').eq('id', id).single(),
  ]);
  const profile = unpackPostgrest(profileResponse);
  const access = unpackPostgrest(accessResponse);
  if (!profile || !access) throw new Notice('No se pudo leer el perfil y los permisos de esta cuenta.');
  return { id, nombre: z.string().parse(profile.nombre), organizador: z.boolean().parse(access.organizador) };
}

async function listEventsRemote(userId: string, owner: string | null, title: string, type: Fields['tipo'], page: number) {
  const api = await clientForUser(userId);
  let query = api.from('eventos').select('*,cupos_libres,nombre_organizador', { count: 'exact' });
  query = owner ? query.eq('organizador_id', owner) : query.eq('estado', 'publicado').gt('fin', 'now');
  if (title) query = query.ilike('titulo', '%' + title.replace(/[\\%_]/g, '\\$&') + '%');
  if (type) query = query.eq('tipo', type);
  const offset = page * pageSize;
  const response = await query.order('inicio', { nullsFirst: true }).order('id')
    .range(offset, offset + pageSize - 1);
  const data = unpackPostgrest(response);
  return { items: z.array(listing).parse(data), more: (response.count ?? 0) > offset + pageSize };
}

async function getEventRemote(userId: string, id: string): Promise<Detail> {
  const api = await clientForUser(userId);
  const data = unpackPostgrest(await api.from('eventos').select('*,nombre_organizador')
    .eq('id', id).maybeSingle());
  if (!data) throw new Notice('Esta actividad ya no está disponible para tu cuenta.');
  const item = detail.parse(data);
  if (item.id !== id) throw new Notice('La ficha recibida no corresponde a la actividad.');
  return item;
}

export function confirmed(data: unknown, id: string, version: number, state: Activity['estado']) {
  const items = z.array(row).parse(data);
  const [item] = items;
  if (items.length !== 1 || !item || item.id !== id || item.version !== version || item.estado !== state) {
    throw new Changed();
  }
  return item;
}

async function createDraftRemote(userId: string, id: string, fields: Fields) {
  const api = await clientForUser(userId);
  const response = await api.from('eventos').insert({ id, ...fields }).select();
  // El UUID estable evita duplicar el alta si se pierde el acuse del servidor.
  if (response.error?.code === '23505') throw new Changed();
  const data = unpackPostgrest(response);
  return confirmed(data, id, 1, 'borrador');
}

type EventUpdate = EventChange | { estado: 'cancelado'; motivo_cancelacion: string };
async function updateEventRemote(userId: string, item: Activity, change: EventUpdate) {
  const api = await clientForUser(userId);
  const data = unpackPostgrest(await api.from('eventos').update(change)
    .eq('id', item.id).eq('version', item.version).select());
  return confirmed(data, item.id, item.version + 1, change.estado);
}

function state(record: CachedEventRecord) {
  return {
    syncStatus: record.status === 'synced' ? undefined : record.status,
    serverSnapshot: record.server ?? undefined,
    conflictReason: record.conflictReason ?? undefined,
    pendingState: record.pending?.change.estado,
  };
}

function localListing(record: CachedEventRecord): LocalListing {
  return {
    ...listing.parse({ ...record.local, cupos_libres: record.local.cupos_libres ?? null }),
    ...state(record),
  };
}

async function localDetail(record: CachedEventRecord, userId: string): Promise<LocalDetail> {
  const account = await getCachedAccount(userId);
  const name = record.local.nombre_organizador ??
    (record.local.organizador_id === userId ? account?.nombre : undefined);
  if (!name) throw new Notice('El nombre de quien organiza no está disponible sin conexión.');
  const item = detail.parse({ ...record.local, nombre_organizador: name });
  const serverSnapshot = record.server
    ? detail.parse({ ...record.server, nombre_organizador: record.server.nombre_organizador ?? name })
    : undefined;
  return { ...item, ...state(record), serverSnapshot };
}

function matchesList(item: Listing, owner: string | null, title: string, type: Fields['tipo']) {
  if (owner ? item.organizador_id !== owner : item.estado !== 'publicado' || !item.fin || Date.parse(item.fin) <= Date.now()) {
    return false;
  }
  if (type && item.tipo !== type) return false;
  if (title && !item.titulo.toLocaleLowerCase('es-CL').includes(title.toLocaleLowerCase('es-CL'))) return false;
  return true;
}

function compareEvents(left: Listing, right: Listing) {
  if (!left.inicio && !right.inicio) return left.id.localeCompare(right.id);
  if (!left.inicio) return -1;
  if (!right.inicio) return 1;
  return Date.parse(left.inicio) - Date.parse(right.inicio) || left.id.localeCompare(right.id);
}

function localResults(records: CachedEventRecord[], owner: string | null, title: string, type: Fields['tipo'], page: number) {
  const items = records.map(localListing).filter(item => matchesList(item, owner, title, type)).sort(compareEvents);
  const offset = page * pageSize;
  return { items: items.slice(offset, offset + pageSize), more: items.length > offset + pageSize };
}

export async function readAccount(id: string) {
  try {
    const account = await readAccountRemote(id);
    await cacheAccount(account);
    return account;
  } catch (error) {
    if (!isNetworkFailure(error)) throw error;
    const cached = await getCachedAccount(id);
    if (!cached) throw error;
    const account = accountSchema.parse(cached);
    if (account.id !== id) throw new Notice('La cuenta guardada no corresponde a esta sesión.');
    return account;
  }
}

export async function listEvents(userId: string, owner: string | null, title: string, type: Fields['tipo'], page: number) {
  try {
    const response = await listEventsRemote(userId, owner, title, type, page);
    await cacheRemoteEvents(userId, response.items);
    const records = await getCachedEvents(userId);
    const byId = new Map(records.map(item => [item.eventId, item]));
    const items: LocalListing[] = response.items.map(item => {
      const cached = byId.get(item.id);
      return cached ? localListing(cached) : item;
    }).filter(item => matchesList(item, owner, title, type));
    const seen = new Set(items.map(item => item.id));
    if (owner === userId && page === 0) {
      for (const cached of records) {
        if (cached.status !== 'synced' && cached.local.organizador_id === owner && !seen.has(cached.eventId)) {
          items.push(localListing(cached));
        }
      }
    }
    items.sort(compareEvents);
    return { items, more: response.more };
  } catch (error) {
    if (!isNetworkFailure(error)) throw error;
    const response = localResults(await getCachedEvents(userId), owner, title, type, page);
    if (!owner && !response.items.length) {
      throw new Notice('Sin conexión y sin actividades guardadas en este dispositivo.');
    }
    return response;
  }
}

export async function getEvent(userId: string, id: string) {
  try {
    const item = await getEventRemote(userId, id);
    await cacheRemoteEvents(userId, [item]);
    const cached = await getCachedEvent(userId, id);
    return cached ? localDetail(cached, userId) : item;
  } catch (error) {
    if (error instanceof SessionChanged) throw error;
    const cached = await getCachedEvent(userId, id);
    if (!cached) throw error;
    if (isNetworkFailure(error)) return localDetail(cached, userId);
    if (cached.pending?.kind === 'create' && !cached.server) return localDetail(cached, userId);
    if (cached.pending && error instanceof Notice) {
      await markEventConflict({
        userId, eventId: id, operationId: cached.pending.operationId,
        reason: 'unavailable', server: cached.server,
      });
      const current = await getCachedEvent(userId, id);
      if (current) return localDetail(current, userId);
    }
    throw error;
  }
}

export async function saveLocalEvent(
  userId: string, id: string, base: OfflineActivity | undefined, fields: Fields, targetState: EventChange['estado'],
) {
  const account = await getCachedAccount(userId);
  if (!account) throw new Notice('No hay una cuenta guardada para conservar cambios sin conexión.');
  return eventSync.save(userId, id, base, fields, targetState, account.nombre);
}

export async function syncPending(userId: string) {
  return eventSync.sync(userId);
}

export async function retryLocalConflict(
  userId: string, id: string, fields: Fields, targetState: EventChange['estado'],
) {
  return eventSync.retryConflict(userId, id, fields, targetState);
}

export async function discardLocalConflict(userId: string, id: string) {
  return eventSync.discardConflict(userId, id);
}

export async function updateEvent(item: Activity, change: EventUpdate) {
  const updated = await updateEventRemote(item.organizador_id, item, change);
  const cached = await getCachedEvent(item.organizador_id, item.id);
  await cacheRemoteEvents(item.organizador_id, [{
    ...updated,
    ...(cached?.local.nombre_organizador !== undefined ? { nombre_organizador: cached.local.nombre_organizador } : {}),
    ...(cached?.local.cupos_libres !== undefined ? { cupos_libres: cached.local.cupos_libres } : {}),
  }]);
  return updated;
}

export async function removeDraft(item: Activity) {
  const api = await clientForUser(item.organizador_id);
  const { data } = await api.from('eventos').delete().eq('id', item.id)
    .eq('estado', 'borrador').eq('version', item.version).select().throwOnError();
  confirmed(data, item.id, item.version, 'borrador');
  await removeCachedEvent(item.organizador_id, item.id);
}

export { initializeOfflineStore, pendingEventCount, subscribeToLocalChanges };
