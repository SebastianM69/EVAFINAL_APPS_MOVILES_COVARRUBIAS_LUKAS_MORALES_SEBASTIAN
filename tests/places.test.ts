import {
  OpenMeteoGeocodingClient, PlaceApiError, createPlaceQuery,
  type PlaceLookupResult, type PlacesClientOptions,
} from '@/data/places';
import type { LocalDetail } from '@/data/events';

const validBody = {
  results: [{
    id: 3871336,
    name: 'Santiago',
    latitude: -33.45694,
    longitude: -70.64827,
    elevation: 570,
    feature_code: 'PPLA',
    country_code: 'CL',
    country: 'Chile',
    admin1: 'Santiago Metropolitan',
    timezone: 'America/Santiago',
    population: 4837295,
  }],
};

function response(body: unknown, status = 200, bytes: string | null = '256') {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (name: string) => name.toLowerCase() === 'content-length' ? bytes : null },
    json: jest.fn().mockResolvedValue(body),
  } as unknown as Response;
}

function clientOptions(fetcher: typeof fetch, overrides: Partial<PlacesClientOptions> = {}): PlacesClientOptions {
  return { fetcher, minIntervalMs: 0, ...overrides };
}

const publicEvent = {
  id: 'public-event',
  titulo: 'Título que no se envía',
  descripcion: 'Descripción privada que no se envía',
  inicio: '2026-12-26T12:00:00-03:00',
  fin: '2026-12-26T13:00:00-03:00',
  zona: 'America/Santiago',
  sede: 'Campus Central',
  lugar: 'Sala A-101',
  estado: 'publicado',
} as LocalDetail;

test('P12: valida datos de lugar y consulta solo sede pública', async () => {
  const fetcher = jest.fn().mockResolvedValue(response(validBody));
  const client = new OpenMeteoGeocodingClient(clientOptions(fetcher));
  const query = createPlaceQuery(publicEvent);
  const result = await client.lookup(query);
  const request = fetcher.mock.calls[0]?.[0];
  const url = new URL(String(request));

  expect(url.origin).toBe('https://geocoding-api.open-meteo.com');
  expect(url.searchParams.get('name')).toBe('Campus Central');
  expect(createPlaceQuery({ ...publicEvent, sede: null, lugar: 'Private room/address' })).toBe('');
  expect(url.searchParams.get('name')).not.toContain(publicEvent.titulo);
  expect(url.searchParams.get('name')).not.toContain(publicEvent.descripcion);
  expect(url.searchParams.get('count')).toBe('5');
  expect(result).toMatchObject({
    source: 'network',
    places: [{ name: 'Santiago', latitude: -33.45694, longitude: -70.64827, timeZone: 'America/Santiago' }],
    responseBytes: 256,
  });
});

test('P12: acepta respuesta vacía como estado vacío y la cachea', async () => {
  const fetcher = jest.fn().mockResolvedValue(response({ results: null }));
  const client = new OpenMeteoGeocodingClient(clientOptions(fetcher));

  await expect(client.lookup('Sede inexistente')).resolves.toMatchObject({ places: [], source: 'network' });
  await expect(client.lookup('Sede inexistente')).resolves.toMatchObject({ places: [], source: 'cache' });
  expect(fetcher).toHaveBeenCalledTimes(1);
});

test('P12: rechaza respuestas externas con contrato inválido', async () => {
  const fetcher = jest.fn().mockResolvedValue(response({ results: [{ id: 'bad', name: 7 }] }));
  const client = new OpenMeteoGeocodingClient(clientOptions(fetcher));

  await expect(client.lookup('Santiago')).rejects.toMatchObject({ code: 'invalid-response' });
});

test('P12: expone errores HTTP sin reintentos automáticos', async () => {
  const fetcher = jest.fn().mockResolvedValue(response({ error: true }, 503));
  const client = new OpenMeteoGeocodingClient(clientOptions(fetcher));

  await expect(client.lookup('Santiago')).rejects.toMatchObject({ code: 'http', status: 503 });
  expect(fetcher).toHaveBeenCalledTimes(1);
});

test('P12: expone el límite HTTP 429 como estado recuperable', async () => {
  const fetcher = jest.fn().mockResolvedValue(response({ reason: 'rate limit' }, 429));
  const client = new OpenMeteoGeocodingClient(clientOptions(fetcher));

  await expect(client.lookup('Santiago')).rejects.toBeInstanceOf(PlaceApiError);
  await expect(client.lookup('Santiago')).rejects.toMatchObject({ code: 'http', status: 429 });
  expect(fetcher).toHaveBeenCalledTimes(2);
});

test('P12: limita el tiempo de espera del cliente', async () => {
  jest.useFakeTimers();
  const fetcher = jest.fn((_input: RequestInfo | URL, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
  }));
  const client = new OpenMeteoGeocodingClient(clientOptions(fetcher, { timeoutMs: 50 }));
  const pending = client.lookup('Santiago');
  const assertion = expect(pending).rejects.toMatchObject({ code: 'timeout' });
  await jest.advanceTimersByTimeAsync(60);

  await assertion;
  jest.useRealTimers();
});

test('P12: deduplica consultas concurrentes iguales', async () => {
  const gate = Promise.withResolvers<Response>();
  const fetcher = jest.fn().mockReturnValue(gate.promise);
  const client = new OpenMeteoGeocodingClient(clientOptions(fetcher));
  const first = client.lookup('Santiago');
  const second = client.lookup('Santiago');
  await Promise.resolve();
  gate.resolve(response(validBody));

  const results = await Promise.all([first, second]);
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(results[0]?.places).toEqual(results[1]?.places);
});


test('P12: rechaza JSON ilegible como respuesta inválida', async () => {
  const fetcher = jest.fn().mockResolvedValue({
    ok: true, status: 200, headers: { get: () => null }, json: jest.fn().mockRejectedValue(new Error('bad json')),
  } as unknown as Response);
  const client = new OpenMeteoGeocodingClient(clientOptions(fetcher));

  await expect(client.lookup('Santiago')).rejects.toMatchObject({ code: 'invalid-response' });
});

test('P12: limita a una llamada por segundo entre consultas distintas', async () => {
  jest.useFakeTimers();
  const fetcher = jest.fn().mockResolvedValue(response(validBody));
  const client = new OpenMeteoGeocodingClient(clientOptions(fetcher, { minIntervalMs: 1_000, foundCacheMs: 0, emptyCacheMs: 0 }));
  const first = client.lookup('Santiago');
  await jest.advanceTimersByTimeAsync(0);
  await first;
  const second = client.lookup('Valparaiso');
  await Promise.resolve();
  expect(fetcher).toHaveBeenCalledTimes(1);
  await jest.advanceTimersByTimeAsync(999);
  expect(fetcher).toHaveBeenCalledTimes(1);
  await jest.advanceTimersByTimeAsync(1);
  await second;
  expect(fetcher).toHaveBeenCalledTimes(2);
  jest.useRealTimers();
});
test('P13 simulado: la caché reduce cinco búsquedas idénticas a una llamada', async () => {
  let clock = 0;
  const fetcher = jest.fn(async () => {
    clock += 80;
    return response(validBody, 200, '256');
  });
  const baseline = new OpenMeteoGeocodingClient(clientOptions(fetcher, {
    clock: () => clock, foundCacheMs: 0, emptyCacheMs: 0,
  }));
  const before: PlaceLookupResult[] = [];
  for (let index = 0; index < 5; index += 1) before.push(await baseline.lookup('Santiago, Chile'));
  const baselineRequests = fetcher.mock.calls.length;

  const optimized = new OpenMeteoGeocodingClient(clientOptions(fetcher, { clock: () => clock }));
  const after: PlaceLookupResult[] = [];
  for (let index = 0; index < 5; index += 1) after.push(await optimized.lookup('Santiago, Chile'));
  const optimizedRequests = fetcher.mock.calls.length - baselineRequests;

  expect(baselineRequests).toBe(5);
  expect(optimizedRequests).toBe(1);
  expect(after.slice(1).every(result => result.source === 'cache')).toBe(true);
  expect(before[0]?.places).toEqual(after[0]?.places);
  expect(before[0]?.elapsedMs).toBe(80);
  expect(after[1]?.elapsedMs).toBe(0);
});
