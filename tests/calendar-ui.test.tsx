import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as Calendar from 'expo-calendar';
import * as SecureStore from 'expo-secure-store';
import { PersonalCalendarImport } from '@/components/PersonalCalendarImport';
import { UniversityCalendarButton } from '@/components/UniversityCalendarButton';
import type { ExpoCalendar, ExpoCalendarEvent } from 'expo-calendar';
import type { UniversityCalendarEvent } from '@/data/calendar';

jest.mock('expo-calendar', () => ({
  EntityTypes: { EVENT: 'event' },
  EventStatus: { CANCELED: 'canceled', CONFIRMED: 'confirmed' },
  getCalendarPermissions: jest.fn(),
  requestCalendarPermissions: jest.fn(),
  getCalendars: jest.fn(),
  ExpoCalendarEvent: { get: jest.fn() },
}));
jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn(), setItemAsync: jest.fn() }));

const values = new Map<string, string>();
const userId = '90000000-0000-4000-8000-000000000001';
const selectedEvent = {
  id: 'personal-event-1',
  calendarId: 'personal-calendar',
  title: 'Evento seleccionado',
  location: 'Biblioteca',
  notes: 'Privado; no debe copiarse',
  startDate: new Date('2026-12-25T03:00:00.000Z'),
  endDate: new Date('2026-12-26T03:00:00.000Z'),
  timeZone: 'America/Santiago',
  endTimeZone: 'America/Santiago',
  allDay: true,
  status: Calendar.EventStatus.CONFIRMED,
} as ExpoCalendarEvent;
const personalCalendar = {
  id: 'personal-calendar', title: 'Calendario personal', allowsModifications: true,
  listEvents: jest.fn().mockResolvedValue([selectedEvent]),
  createEvent: jest.fn().mockResolvedValue({ id: 'native-event-1', calendarId: 'personal-calendar', delete: jest.fn() }),
};
const secondaryCalendar = {
  id: 'work-calendar', title: 'Calendario laboral', allowsModifications: true,
  listEvents: jest.fn().mockResolvedValue([]),
  createEvent: jest.fn(),
};
const universityEvent: UniversityCalendarEvent = {
  id: '80000000-0000-4000-8000-000000000021',
  titulo: 'Taller universitario',
  descripcion: 'Descripción pública',
  inicio: '2026-12-26T12:00:00-03:00',
  fin: '2026-12-26T13:00:00-03:00',
  zona: 'America/Santiago',
  sede: 'Campus norte',
  lugar: 'Sala A-101',
  estado: 'publicado',
};
const nativeUniversityEvent = {
  id: 'native-university-event', calendarId: 'personal-calendar', update: jest.fn().mockResolvedValue(undefined),
};

async function press(name: string | RegExp) {
  await fireEvent.press(screen.getByRole('button', { name }));
}

beforeEach(() => {
  jest.clearAllMocks();
  values.clear();
  jest.mocked(SecureStore.getItemAsync).mockImplementation(async key => values.get(key) ?? null);
  jest.mocked(SecureStore.setItemAsync).mockImplementation(async (key, value) => { values.set(key, value); });
  jest.mocked(Calendar.getCalendarPermissions).mockResolvedValue({
    status: 'granted', granted: true, canAskAgain: true, expires: 'never',
  } as never);
  jest.mocked(Calendar.requestCalendarPermissions).mockResolvedValue({
    status: 'granted', granted: true, canAskAgain: true, expires: 'never',
  } as never);
  jest.mocked(Calendar.getCalendars).mockResolvedValue([
    personalCalendar as unknown as ExpoCalendar, secondaryCalendar as unknown as ExpoCalendar,
  ]);
  jest.mocked(Calendar.ExpoCalendarEvent.get).mockResolvedValue(nativeUniversityEvent as unknown as ExpoCalendarEvent);
});

test('P06: importa solo el evento seleccionado del calendario y mes elegidos', async () => {
  await render(<PersonalCalendarImport userId={userId} />);
  await press('Importar evento personal');
  await screen.findByText('Elige el calendario personal');
  await press('Calendario personal');
  await waitFor(() => expect(personalCalendar.listEvents).toHaveBeenCalledTimes(1));
  expect(secondaryCalendar.listEvents).not.toHaveBeenCalled();
  await press(/Evento seleccionado/);

  expect(await screen.findByText('Evento seleccionado')).toBeVisible();
  expect(await screen.findByText(/Todo el día/)).toBeVisible();
  expect(personalCalendar.listEvents).toHaveBeenCalledWith(expect.any(Date), expect.any(Date));
  expect(values.size).toBeGreaterThan(0);
  const storedEntry = [...values.entries()].find(([key]) => key.includes('personal-event-1'))?.[1];
  expect(storedEntry).toBeDefined();
  expect(storedEntry).not.toContain('Privado; no debe copiarse');
});

test('P06: una denegación detiene la lectura del calendario sin tocar la agenda', async () => {
  jest.mocked(Calendar.getCalendarPermissions).mockResolvedValue({
    status: 'denied', granted: false, canAskAgain: false, expires: 'never',
  } as never);
  jest.mocked(Calendar.requestCalendarPermissions).mockResolvedValue({
    status: 'denied', granted: false, canAskAgain: false, expires: 'never',
  } as never);

  await render(<PersonalCalendarImport userId={userId} />);
  await press('Importar evento personal');
  expect(await screen.findByText(/Permiso de calendario denegado/)).toBeVisible();
  expect(Calendar.getCalendars).not.toHaveBeenCalled();
  expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
});

test('P05: un segundo envío actualiza la entrada vinculada sin duplicarla', async () => {
  await render(<UniversityCalendarButton userId={userId} item={universityEvent} />);
  await waitFor(() => expect(SecureStore.getItemAsync).toHaveBeenCalled());
  await press('Añadir al calendario');
  await press('Calendario personal');
  expect(await screen.findByRole('status', { name: 'La actividad se añadió al calendario elegido.' })).toBeVisible();

  await press('Actualizar entrada del calendario');
  expect(await screen.findByRole('status', { name: 'La entrada existente se actualizó.' })).toBeVisible();
  expect(personalCalendar.createEvent).toHaveBeenCalledTimes(1);
  expect(nativeUniversityEvent.update).toHaveBeenCalledTimes(1);
  expect(personalCalendar.listEvents).not.toHaveBeenCalled();
});

test('P06: presenta un error de importación dentro del picker y conserva la opción de reintentar', async () => {
  jest.mocked(SecureStore.setItemAsync).mockRejectedValueOnce(new Error('native storage failure'));
  await render(<PersonalCalendarImport userId={userId} />);
  await press('Importar evento personal');
  await press('Calendario personal');
  await waitFor(() => expect(personalCalendar.listEvents).toHaveBeenCalledTimes(1));
  await press(/Evento seleccionado/);

  expect(await screen.findByText('No se pudo guardar la entrada personal en este dispositivo.')).toBeVisible();
  expect(screen.getByText('Calendario personal')).toBeVisible();
  expect(screen.getByRole('button', { name: /Evento seleccionado/ })).toBeEnabled();
});

test('P05: presenta un error de calendario en el picker después de seleccionar destino', async () => {
  personalCalendar.createEvent.mockRejectedValueOnce(new Error('native calendar failure'));
  await render(<UniversityCalendarButton userId={userId} item={universityEvent} />);
  await waitFor(() => expect(SecureStore.getItemAsync).toHaveBeenCalled());
  await press('Añadir al calendario');
  await press('Calendario personal');

  expect(await screen.findByText(/No se pudo guardar la actividad en ese calendario/)).toBeVisible();
  expect(screen.getByText('Elige el calendario')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Calendario personal' })).toBeEnabled();
});
