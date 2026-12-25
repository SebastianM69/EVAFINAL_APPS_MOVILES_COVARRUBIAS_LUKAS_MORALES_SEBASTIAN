import { listEvents } from './events';
import type { LocalDetail, LocalListing } from './events';

const cacheTtlMs = 60_000;
const cache = new Map<string, { expiresAt: number; items: LocalListing[] }>();
const inFlight = new Map<string, Promise<LocalListing[]>>();

function normalizeVenue(value: string | null) {
  return value?.trim().normalize('NFKC').toLocaleLowerCase('es-CL') ?? '';
}

export async function getSimilarEvents(userId: string, event: LocalDetail): Promise<LocalListing[]> {
  const venue = normalizeVenue(event.sede);
  const place = normalizeVenue(event.lugar);
  if (!event.tipo && !venue && !place) return [];
  const key = [userId, event.id, event.tipo ?? '', venue, place].join('|');
  const cached = cache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.items;
  if (cached) cache.delete(key);
  const pending = inFlight.get(key);
  if (pending) return pending;

  const request = listEvents(userId, null, '', event.tipo, 0).then(response => {
    const candidates = response.items.filter(candidate => candidate.id !== event.id &&
      candidate.estado === 'publicado' && (!candidate.fin || Date.parse(candidate.fin) > Date.now()));
    const score = (candidate: LocalListing) =>
      (event.tipo && candidate.tipo === event.tipo ? 1 : 0) +
      (venue && normalizeVenue(candidate.sede) === venue ? 2 : 0) +
      (place && normalizeVenue(candidate.lugar) === place ? 3 : 0);
    const items = candidates.filter(candidate => score(candidate) > 0)
      .sort((left, right) => score(right) - score(left))
      .slice(0, 3);
    cache.set(key, { items, expiresAt: Date.now() + cacheTtlMs });
    return items;
  });
  inFlight.set(key, request);
  try {
    return await request;
  } finally {
    inFlight.delete(key);
  }
}
