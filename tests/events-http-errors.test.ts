import { listEvents, updateEvent } from '@/data/events';
import { event, organizer } from './fixtures';

const mockClientForUser = jest.fn();

jest.mock('@/data/client', () => ({
  ...jest.requireActual('@/data/errors'),
  clientForUser: (...args: unknown[]) => mockClientForUser(...args),
}));

jest.mock('@/data/offline-store', () => {
  const noop = jest.fn();
  return {
    acknowledgeCreate: noop,
    acknowledgeUpdate: noop,
    cacheAccount: noop,
    cacheRemoteEvents: jest.fn(),
    discardEventConflict: noop,
    getCachedAccount: noop,
    getCachedEvent: noop,
    getCachedEvents: jest.fn(),
    getPendingEvent: noop,
    initializeOfflineStore: noop,
    listPendingEvents: noop,
    markEventConflict: noop,
    pendingEventCount: noop,
    rebaseEventConflict: noop,
    removeCachedEvent: noop,
    savePendingEvent: noop,
    subscribeToLocalChanges: () => () => undefined,
  };
});

type PostgrestError = Error & { code: string; details: string; hint: string };
type PostgrestResponse = { data: unknown; error: PostgrestError | null; status: number; count: number | null };
type PostgrestQuery = Promise<PostgrestResponse> & {
  update: (...args: unknown[]) => PostgrestQuery;
  eq: (...args: unknown[]) => PostgrestQuery;
  select: (...args: unknown[]) => PostgrestQuery;
  gt: (...args: unknown[]) => PostgrestQuery;
  ilike: (...args: unknown[]) => PostgrestQuery;
  order: (...args: unknown[]) => PostgrestQuery;
  range: (...args: unknown[]) => PostgrestQuery;
};

function query(response: PostgrestResponse): PostgrestQuery {
  let result: PostgrestQuery;
  result = Object.assign(Promise.resolve(response), {
    update: () => result,
    eq: () => result,
    select: () => result,
    gt: () => result,
    ilike: () => result,
    order: () => result,
    range: () => result,
  }) as PostgrestQuery;
  return result;
}

function failingQuery(status: number) {
  const error = Object.assign(new Error(`HTTP ${status}`), {
    code: 'PGRST000', details: 'server unavailable', hint: '',
  });
  return query({ data: null, error, status, count: null });
}

function successfulQuery(data: unknown, count: number | null) {
  return query({ data, error: null, status: 200, count });
}

function resetStoreMocks(records: unknown[] = []) {
  const store = jest.requireMock('@/data/offline-store') as {
    cacheRemoteEvents: jest.Mock;
    getCachedEvents: jest.Mock;
  };
  store.cacheRemoteEvents.mockReset().mockResolvedValue(undefined);
  store.getCachedEvents.mockReset().mockResolvedValue(records);
}

function cachedRecord(item: typeof event) {
  return {
    userId: organizer.id, eventId: item.id, local: item, server: item,
    status: 'synced' as const, conflictReason: null, pending: null,
  };
}

const change = {
  titulo: event.titulo,
  tipo: event.tipo,
  descripcion: event.descripcion,
  inicio: event.inicio,
  fin: event.fin,
  zona: event.zona,
  sede: event.sede,
  lugar: event.lugar,
  aforo: event.aforo,
  estado: 'borrador' as const,
};

test.each([500, 503])('F03: updateEvent preserva HTTP status %i del PostgREST response', async status => {
  const request = failingQuery(status);
  mockClientForUser.mockResolvedValue({ from: () => request });

  await expect(updateEvent(event, change)).rejects.toMatchObject({ status, code: 'PGRST000' });
});

test('F03: HTTP 503 al listar usa las actividades guardadas', async () => {
  resetStoreMocks([cachedRecord(event)]);
  const request = failingQuery(503);
  mockClientForUser.mockResolvedValue({ from: () => request });

  const result = await listEvents(organizer.id, null, '', event.tipo, 0);

  expect(result.items.map(item => item.id)).toEqual([event.id]);
  expect(result.items[0]?.lugar).toBe(event.lugar);
});

test('P10: una respuesta de lista v1 no oculta el acuse/cache v2', async () => {
  const latest = { ...event, version: 2, lugar: 'B-305', cupos_libres: null };
  const stale = { ...event, version: 1, lugar: 'B-204', cupos_libres: null };
  resetStoreMocks([cachedRecord(latest)]);
  const request = successfulQuery([stale], 1);
  mockClientForUser.mockResolvedValue({ from: () => request });

  const result = await listEvents(organizer.id, null, '', event.tipo, 0);

  expect(result.items).toHaveLength(1);
  expect(result.items[0]?.version).toBe(2);
  expect(result.items[0]?.lugar).toBe('B-305');
});
