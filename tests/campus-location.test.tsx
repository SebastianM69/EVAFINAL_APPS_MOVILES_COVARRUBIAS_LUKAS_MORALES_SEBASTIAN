import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { View } from 'react-native';
import * as Location from 'expo-location';
import { CampusLocation } from '@/components/CampusLocation';
import { Field } from '@/components/ui';

jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  requestForegroundPermissionsAsync: jest.fn(),
  hasServicesEnabledAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  reverseGeocodeAsync: jest.fn(),
}));

const location = jest.mocked(Location);
const permission = {
  status: 'granted',
  granted: true,
  canAskAgain: true,
  expires: 'never',
} as Location.LocationPermissionResponse;
const position = {
  coords: {
    latitude: -33.45,
    longitude: -70.66,
    altitude: null,
    accuracy: 10,
    altitudeAccuracy: null,
    heading: null,
    speed: null,
  },
  timestamp: Date.now(),
} as Location.LocationObject;

function address(city: string) {
  return {
    city,
    district: 'Providencia',
    region: 'Región Metropolitana',
    subregion: 'Sector residencial',
    street: 'Avenida Privada',
    streetNumber: '1234',
    name: 'Edificio Privado 1234',
  } as Location.LocationGeocodedAddress;
}

function deferred<T>() {
  const { promise, resolve } = Promise.withResolvers<T>();
  return { promise, resolve };
}

async function flushLocationWork() {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

async function renderForm(onSuggestion: jest.Mock) {
  return await render(
    <View>
      <Field label="Sede" value="" onChangeText={jest.fn()} placeholder="Ej. Campus Centro" />
      <Field label="Sala o lugar" value="" onChangeText={jest.fn()} placeholder="Ej. Edificio B" />
      <CampusLocation onSuggestion={onSuggestion} />
    </View>,
  );
}

beforeEach(() => {
  location.requestForegroundPermissionsAsync.mockReset().mockResolvedValue(permission);
  location.hasServicesEnabledAsync.mockReset().mockResolvedValue(true);
  location.getCurrentPositionAsync.mockReset().mockResolvedValue(position);
  location.reverseGeocodeAsync.mockReset().mockResolvedValue([address('Santiago')]);
});

afterEach(() => {
  jest.useRealTimers();
  jest.clearAllMocks();
});

test('la sugerencia GPS es de localidad, omite la calle y distingue los campos sugeridos para accesibilidad', async () => {
  const onSuggestion = jest.fn();
  const view = await renderForm(onSuggestion);

  await fireEvent.press(view.getByRole('button', { name: 'Sugerir ubicación' }));
  await act(async () => { await flushLocationWork(); });
  await waitFor(() => expect(view.getByText('Dirección sugerida (editable)')).toBeTruthy());

  expect(view.getByLabelText('Sede', { exact: true }).props.value).toBe('');
  expect(view.getByLabelText('Sala o lugar', { exact: true }).props.value).toBe('');
  expect(view.getByLabelText('Sede sugerida', { exact: true }).props.value).toBe('Santiago, Providencia, Región Metropolitana');
  expect(view.getByLabelText('Lugar sugerido', { exact: true }).props.value).toBe('');
  expect(view.queryByText('Avenida Privada')).toBeNull();
  expect(view.queryByText('1234')).toBeNull();

  await fireEvent.press(view.getByRole('button', { name: 'Usar sugerencia' }));
  expect(onSuggestion).toHaveBeenCalledWith({ sede: 'Santiago, Providencia, Región Metropolitana', lugar: null });
});

test('el timeout permite reintentar y la respuesta tardía no pisa ni desbloquea la consulta nueva', async () => {
  const first = deferred<Location.LocationGeocodedAddress[]>();
  const second = deferred<Location.LocationGeocodedAddress[]>();
  location.reverseGeocodeAsync.mockReset()
    .mockReturnValueOnce(first.promise)
    .mockReturnValueOnce(second.promise);
  const view = await renderForm(jest.fn());
  const suggest = view.getByRole('button', { name: 'Sugerir ubicación' });
  jest.useFakeTimers();

  await fireEvent.press(suggest);
  await act(async () => { await flushLocationWork(); });
  expect(location.reverseGeocodeAsync).toHaveBeenCalledTimes(1);

  await act(async () => { await jest.advanceTimersByTimeAsync(30_000); });
  expect(view.getByText('La búsqueda tardó demasiado. Puedes completar la sede y el lugar manualmente.')).toBeTruthy();
  expect(view.getByRole('button', { name: 'Sugerir ubicación' })).toBeEnabled();
  expect(view.getByLabelText('Sede', { exact: true })).toBeTruthy();

  await fireEvent.press(suggest);
  await act(async () => { await flushLocationWork(); });
  expect(location.reverseGeocodeAsync).toHaveBeenCalledTimes(2);
  expect(view.getByRole('button', { name: 'Sugerir ubicación' })).toBeDisabled();

  await act(async () => {
    first.resolve([address('Resultado antiguo')]);
    await flushLocationWork();
  });
  expect(view.getByRole('button', { name: 'Sugerir ubicación' })).toBeDisabled();

  await act(async () => {
    second.resolve([address('Resultado nuevo')]);
    await flushLocationWork();
  });
  expect(view.getByLabelText('Sede sugerida', { exact: true }).props.value)
    .toBe('Resultado nuevo, Providencia, Región Metropolitana');
  expect(view.getByRole('button', { name: 'Sugerir ubicación' })).toBeEnabled();
  expect(view.queryByText('Avenida Privada')).toBeNull();
});
