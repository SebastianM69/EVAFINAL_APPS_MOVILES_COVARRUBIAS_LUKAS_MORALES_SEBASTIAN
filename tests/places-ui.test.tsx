import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useIsFocused, useRouter } from 'expo-router';
import { PlaceInsights } from '@/components/PlaceInsights';
import { getSimilarEvents } from '@/data/recommendations';
import { PlaceApiError, placeClient, type PlaceInfo, type PlaceLookupResult } from '@/data/places';
import type { LocalDetail } from '@/data/events';

jest.mock('expo-router', () => ({ useIsFocused: jest.fn(), useRouter: jest.fn() }));
jest.mock('@/data/recommendations', () => ({ getSimilarEvents: jest.fn() }));

const event = {
  id: 'public-event',
  titulo: 'Taller de astronomía',
  tipo: 'taller',
  sede: 'Campus Central',
  lugar: 'Sala A-101',
  estado: 'publicado',
} as unknown as LocalDetail;
const campus: PlaceInfo = {
  id: 1, name: 'Santiago', latitude: -33.45, longitude: -70.65,
  country: 'Chile', timeZone: 'America/Santiago',
};
const result: PlaceLookupResult = { places: [campus], source: 'network', elapsedMs: 120, responseBytes: 220 };

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useIsFocused).mockReturnValue(true);
  jest.mocked(useRouter).mockReturnValue({ push: jest.fn() } as never);
  jest.mocked(getSimilarEvents).mockResolvedValue([]);
});

test('P12: muestra carga, error HTTP y reintento con resultado válido', async () => {
  const pending = Promise.withResolvers<PlaceLookupResult>();
  jest.spyOn(placeClient, 'lookup')
    .mockRejectedValueOnce(new PlaceApiError('http', 503))
    .mockReturnValueOnce(pending.promise);

  await render(<PlaceInsights userId="user-a" item={event} />);
  await act(async () => { await fireEvent.press(screen.getByRole('button', { name: 'Consultar lugar' })); });
  expect(await screen.findByText(/HTTP 503/)).toBeVisible();

  await act(async () => { await fireEvent.press(screen.getByRole('button', { name: 'Reintentar búsqueda' })); });
  expect(screen.getByRole('button', { name: 'Consultando lugar…' }).props.accessibilityState)
    .toMatchObject({ busy: true, disabled: true });
  await act(async () => { pending.resolve(result); });
  expect(await screen.findByText('Santiago')).toBeVisible();
  expect(screen.getByRole('status', { name: '1 lugar encontrado.' })).toBeVisible();
  expect(screen.getByText(/Open-Meteo \/ GeoNames/)).toBeVisible();
  expect(placeClient.lookup).toHaveBeenCalledWith('Campus Central');
});

test('P12: respuesta vacía ofrece estado y reintento explícitos', async () => {
  jest.spyOn(placeClient, 'lookup').mockResolvedValue({ places: [], source: 'network', elapsedMs: 45 });
  await render(<PlaceInsights userId="user-a" item={event} />);
  await act(async () => { await fireEvent.press(screen.getByRole('button', { name: 'Consultar lugar' })); });
  expect(await screen.findByRole('status', { name: 'No se encontraron lugares para esta sede.' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Reintentar búsqueda' })).toBeVisible();
});

test('F11: no realiza una consulta externa si la ficha no contiene sede ni lugar', async () => {
  const lookup = jest.spyOn(placeClient, 'lookup').mockResolvedValue(result);
  const noVenue = { ...event, sede: null, lugar: null } as unknown as LocalDetail;
  await render(<PlaceInsights userId="user-a" item={noVenue} />);
  expect(await screen.findByText(/no contiene una sede o lugar/)).toBeVisible();
  expect(lookup).not.toHaveBeenCalled();
});
