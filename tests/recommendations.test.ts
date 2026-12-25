import { listEvents } from '@/data/events';
import { getSimilarEvents } from '@/data/recommendations';
import type { LocalDetail, LocalListing } from '@/data/events';

jest.mock('@/data/events', () => ({ listEvents: jest.fn() }));

const current = {
  id: 'event-current', tipo: 'taller', sede: 'Campus Norte', lugar: 'Auditorio A',
} as unknown as LocalDetail;
const samePlace = {
  id: 'event-place', tipo: 'taller', sede: 'Campus Norte', lugar: 'Auditorio A',
  estado: 'publicado', fin: '2030-01-02T12:00:00Z', titulo: 'Taller relacionado',
} as unknown as LocalListing;
const sameType = {
  id: 'event-type', tipo: 'taller', sede: 'Campus Sur', lugar: 'Sala B',
  estado: 'publicado', fin: '2030-01-02T12:00:00Z', titulo: 'Otro taller',
} as unknown as LocalListing;
const cancelled = {
  ...sameType, id: 'event-cancelled', estado: 'cancelado', titulo: 'Cancelado',
} as LocalListing;

beforeEach(() => { jest.clearAllMocks(); });

test('F11: recomienda eventos públicos similares y prioriza sede/lugar', async () => {
  jest.mocked(listEvents).mockResolvedValue({ items: [sameType, samePlace, current as unknown as LocalListing, cancelled], more: false });

  const results = await getSimilarEvents('user-a', current);
  expect(listEvents).toHaveBeenCalledWith('user-a', null, '', 'taller', 0);
  expect(results.map(event => event.id)).toEqual(['event-place', 'event-type']);
});

test('R9: reutiliza recomendaciones de la misma cuenta y ficha', async () => {
  jest.mocked(listEvents).mockResolvedValue({ items: [samePlace], more: false });

  const [first, second] = await Promise.all([
    getSimilarEvents('user-cache', current),
    getSimilarEvents('user-cache', current),
  ]);
  expect(listEvents).toHaveBeenCalledTimes(1);
  expect(first).toEqual(second);
  expect(await getSimilarEvents('user-cache', current)).toEqual(first);
  expect(listEvents).toHaveBeenCalledTimes(1);
});

test('F11: no realiza consultas si faltan tipo y ubicación para comparar', async () => {
  const noCriteria = { ...current, id: 'event-no-criteria', tipo: null, sede: null, lugar: null } as unknown as LocalDetail;

  await expect(getSimilarEvents('user-no-criteria', noCriteria)).resolves.toEqual([]);
  expect(listEvents).not.toHaveBeenCalled();
});
