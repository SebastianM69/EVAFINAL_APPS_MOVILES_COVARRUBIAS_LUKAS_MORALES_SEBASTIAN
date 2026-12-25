import { z } from 'zod';

const defaultGeocodingEndpoint = 'https://geocoding-api.open-meteo.com/v1/search';
const defaultMinimumIntervalMs = 1_000;
const defaultFoundCacheMs = 6 * 60 * 60 * 1_000;
const defaultEmptyCacheMs = 30 * 60 * 1_000;
const defaultTimeoutMs = 8_000;
const maxCacheEntries = 100;

const locationSchema = z.object({
  id: z.number().int(),
  name: z.string().min(1),
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  elevation: z.number().finite().nullable().optional(),
  feature_code: z.string().nullable().optional(),
  country_code: z.string().nullable().optional(),
  country: z.string().nullable().optional(),
  admin1: z.string().nullable().optional(),
  timezone: z.string().nullable().optional(),
  population: z.number().nonnegative().nullable().optional(),
}).passthrough();
const geocodingResponseSchema = z.object({
  results: z.array(locationSchema).nullable().optional(),
}).passthrough();

export type PlaceInfo = {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  elevation?: number;
  featureCode?: string;
  countryCode?: string;
  country?: string;
  admin1?: string;
  timeZone?: string;
  population?: number;
};
export type PlaceLookupSource = 'network' | 'cache' | 'empty';
export type PlaceLookupResult = {
  places: PlaceInfo[];
  source: PlaceLookupSource;
  elapsedMs: number;
  responseBytes?: number;
};
export type PlaceApiErrorCode = 'network' | 'timeout' | 'http' | 'invalid-response';
export type PlacesClientOptions = {
  endpoint?: string;
  fetcher?: typeof fetch;
  clock?: () => number;
  minIntervalMs?: number;
  timeoutMs?: number;
  foundCacheMs?: number;
  emptyCacheMs?: number;
};

export class PlaceApiError extends Error {
  readonly code: PlaceApiErrorCode;
  readonly status?: number;

  constructor(code: PlaceApiErrorCode, status?: number) {
    super(code === 'http' && status === 429
      ? 'El servicio de lugares está limitando consultas. Inténtalo más tarde.'
      : code === 'timeout'
        ? 'La consulta de ubicación tardó demasiado.'
        : code === 'invalid-response'
          ? 'El servicio de lugares devolvió una respuesta inválida.'
          : code === 'http'
            ? `El servicio de lugares respondió con HTTP ${status}.`
            : 'No se pudo conectar con el servicio de lugares.');
    this.code = code;
    this.status = status;
    this.name = 'PlaceApiError';
  }
}

export function createPlaceQuery(venue: { sede: string | null; lugar: string | null }) {
  return venue.sede?.trim() || '';
}

export class OpenMeteoGeocodingClient {
  private readonly cache = new Map<string, { places: PlaceInfo[]; expiresAt: number; responseBytes?: number }>();
  private readonly inFlight = new Map<string, Promise<PlaceLookupResult>>();
  private requestQueue: Promise<void> = Promise.resolve();
  private lastRequestAt = Number.NEGATIVE_INFINITY;
  private readonly endpoint: string;
  private readonly fetcher: typeof fetch;
  private readonly clock: () => number;
  private readonly minIntervalMs: number;
  private readonly timeoutMs: number;
  private readonly foundCacheMs: number;
  private readonly emptyCacheMs: number;

  constructor(options: PlacesClientOptions = {}) {
    this.endpoint = options.endpoint ?? defaultGeocodingEndpoint;
    this.fetcher = options.fetcher ?? fetch;
    this.clock = options.clock ?? Date.now;
    this.minIntervalMs = options.minIntervalMs ?? defaultMinimumIntervalMs;
    this.timeoutMs = options.timeoutMs ?? defaultTimeoutMs;
    this.foundCacheMs = options.foundCacheMs ?? defaultFoundCacheMs;
    this.emptyCacheMs = options.emptyCacheMs ?? defaultEmptyCacheMs;
  }

  async lookup(query: string): Promise<PlaceLookupResult> {
    const normalized = query.normalize('NFKC').trim().replace(/\s+/g, ' ');
    if (normalized.length < 2) return { places: [], source: 'empty', elapsedMs: 0 };
    const key = normalized.toLocaleLowerCase('es-CL');
    const startedAt = this.clock();
    const cached = this.cache.get(key);
    if (cached && cached.expiresAt > startedAt) {
      return { places: cached.places, source: 'cache', elapsedMs: this.clock() - startedAt, responseBytes: 0 };
    }
    if (cached) this.cache.delete(key);
    const pending = this.inFlight.get(key);
    if (pending) return pending;

    const request = this.fetchPlaces(normalized, key, startedAt);
    this.inFlight.set(key, request);
    try {
      return await request;
    } finally {
      this.inFlight.delete(key);
    }
  }

  private async fetchPlaces(query: string, key: string, startedAt: number): Promise<PlaceLookupResult> {
    const url = new URL(this.endpoint);
    url.searchParams.set('name', query);
    url.searchParams.set('count', '5');
    url.searchParams.set('language', 'es');
    url.searchParams.set('format', 'json');
    const response = await this.rateLimitedFetch(url.toString());
    if (!response.ok) throw new PlaceApiError('http', response.status);

    let body: unknown;
    try {
      body = await response.json();
    } catch {
      throw new PlaceApiError('invalid-response');
    }
    const parsed = geocodingResponseSchema.safeParse(body);
    if (!parsed.success) throw new PlaceApiError('invalid-response');
    const places = (parsed.data.results ?? []).map(result => ({
      id: result.id,
      name: result.name,
      latitude: result.latitude,
      longitude: result.longitude,
      elevation: result.elevation ?? undefined,
      featureCode: result.feature_code ?? undefined,
      countryCode: result.country_code ?? undefined,
      country: result.country ?? undefined,
      admin1: result.admin1 ?? undefined,
      timeZone: result.timezone ?? undefined,
      population: result.population ?? undefined,
    }));
    const responseBytes = Number(response.headers.get('content-length')) || undefined;
    const ttl = places.length ? this.foundCacheMs : this.emptyCacheMs;
    this.cache.set(key, { places, expiresAt: this.clock() + ttl, responseBytes });
    while (this.cache.size > maxCacheEntries) {
      const oldest = this.cache.keys().next();
      if (oldest.done) break;
      this.cache.delete(oldest.value);
    }
    return { places, source: 'network', elapsedMs: this.clock() - startedAt, responseBytes };
  }

  private rateLimitedFetch(url: string): Promise<Response> {
    const result = this.requestQueue.then(async () => {
      const delay = Math.max(0, this.minIntervalMs - (this.clock() - this.lastRequestAt));
      if (delay > 0) {
        const wait = Promise.withResolvers<void>();
        setTimeout(wait.resolve, delay);
        await wait.promise;
      }
      this.lastRequestAt = this.clock();
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        return await this.fetcher(url, {
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });
      } catch {
        if (controller.signal.aborted) throw new PlaceApiError('timeout');
        throw new PlaceApiError('network');
      } finally {
        clearTimeout(timeout);
      }
    });
    this.requestQueue = result.then(() => undefined, () => undefined);
    return result;
  }
}

export const placeClient = new OpenMeteoGeocodingClient();
