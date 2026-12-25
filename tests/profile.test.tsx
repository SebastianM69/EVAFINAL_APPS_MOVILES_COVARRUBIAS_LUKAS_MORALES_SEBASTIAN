import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { useIsFocused } from 'expo-router';
import Profile from '@/app/perfil';
import { requestLocalReminderPermission, reconcileLocalReminders } from '@/data/local-reminders';
import {
  emptyPreferences, readPremiumSummary, readProfile, savePreferences, type PremiumSummaryRow, type UserPreferences,
} from '@/data/profile';
import { myAgenda } from '@/data/reservations';
import { SessionId } from '@/data/session';

const mockRouter = { dismissTo: jest.fn() };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter, useIsFocused: jest.fn() }));
jest.mock('@/data/profile', () => ({
  ...jest.requireActual('@/data/profile'),
  readProfile: jest.fn(), readPremiumSummary: jest.fn(), savePreferences: jest.fn(),
}));
jest.mock('@/data/local-reminders', () => ({
  requestLocalReminderPermission: jest.fn(), reconcileLocalReminders: jest.fn(),
}));
jest.mock('@/data/reservations', () => ({ myAgenda: jest.fn() }));

const firstUser = '40000000-0000-4000-8000-000000000001';
const secondUser = '40000000-0000-4000-8000-000000000002';
const press = async (label: string) => { await fireEvent.press(screen.getByRole('button', { name: label })); };
const tree = (id: string) => <SessionId.Provider value={id}><Profile /></SessionId.Provider>;

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useIsFocused).mockReturnValue(true);
  jest.mocked(readProfile).mockResolvedValue({ nombre: 'Camila', preferencias: emptyPreferences() });
  jest.mocked(readPremiumSummary).mockResolvedValue({ enabled: false, rows: [] });
  jest.mocked(savePreferences).mockImplementation(async (_id, preferences) => preferences);
  jest.mocked(requestLocalReminderPermission).mockResolvedValue(true);
  jest.mocked(reconcileLocalReminders).mockResolvedValue('synced');
  jest.mocked(myAgenda).mockResolvedValue([]);
});

test('P11: persiste categorías, recordatorios y anticipación desde el perfil', async () => {
  await render(tree(firstUser));
  expect(await screen.findByText('Camila')).toBeVisible();
  await press('Taller');
  await press('Activar recordatorios');
  expect(requestLocalReminderPermission).toHaveBeenCalledTimes(1);
  await press('60 min');
  await press('Guardar preferencias');

  await waitFor(() => expect(savePreferences).toHaveBeenCalledWith(firstUser, {
    categorias_interes: ['taller'], recordatorios_activos: true, anticipacion_minutos: 60,
  }));
  expect(await screen.findByText('Preferencias guardadas.')).toBeVisible();
  expect(reconcileLocalReminders).toHaveBeenCalledWith(firstUser, [], expect.objectContaining({
    recordatorios_activos: true, anticipacion_minutos: 60,
  }));
});

test('P04: no activa recordatorios si la persona deniega el permiso del dispositivo', async () => {
  jest.mocked(requestLocalReminderPermission).mockResolvedValue(false);
  await render(tree(firstUser));
  await press('Activar recordatorios');
  expect(await screen.findByText(/Permiso denegado/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Activar recordatorios' }).props.accessibilityState)
    .toMatchObject({ selected: false });
  expect(savePreferences).not.toHaveBeenCalled();
});

test('P11: el resumen premium solo aparece con permiso confirmado por el servicio', async () => {
  const row: PremiumSummaryRow = { periodo: '2026-12-01', categoria: 'taller', participaciones: 2 };
  jest.mocked(readPremiumSummary).mockResolvedValue({ enabled: true, rows: [row] });
  await render(tree(firstUser));
  expect(await screen.findByText(/2 participaciones/)).toBeVisible();
  expect(screen.getByRole('button', { name: '12 meses' })).toBeVisible();
});

test('P11: cuenta sin permiso no recibe resumen premium', async () => {
  await render(tree(firstUser));
  expect(await screen.findByText(/El acceso no está habilitado/)).toBeVisible();
  expect(screen.queryByText(/participaciones registradas por mes/)).toBeNull();
});

test('P11: al cambiar de cuenta se reemplazan perfil y preferencias', async () => {
  jest.mocked(readProfile).mockImplementation(async id => ({
    nombre: id === firstUser ? 'Camila' : 'Sofía',
    preferencias: { ...emptyPreferences(), categorias_interes: id === firstUser ? ['taller'] : ['charla'] },
  }));
  const view = await render(tree(firstUser));
  expect(await screen.findByText('Camila')).toBeVisible();
  await view.rerender(tree(secondUser));
  expect(await screen.findByText('Sofía')).toBeVisible();
  expect(readProfile).toHaveBeenLastCalledWith(secondUser);
  expect(screen.getByRole('button', { name: 'Charla' }).props.accessibilityState).toMatchObject({ selected: true });
});

test('P07: conserva el control Guardar mientras persisten las preferencias', async () => {
  const pending = Promise.withResolvers<UserPreferences>();
  const persisted: UserPreferences = { ...emptyPreferences(), categorias_interes: ['taller'] };
  jest.mocked(savePreferences).mockReturnValueOnce(pending.promise);
  await render(tree(firstUser));
  expect(await screen.findByText('Camila')).toBeVisible();
  await press('Taller');
  await press('Guardar preferencias');

  await waitFor(() => expect(screen.getByRole('button', { name: 'Guardar preferencias' }).props.accessibilityState)
    .toMatchObject({ busy: true, disabled: true }));
  expect(screen.getByText('Preferencias')).toBeVisible();
  await act(async () => { pending.resolve(persisted); });
  expect(await screen.findByText('Preferencias guardadas.')).toBeVisible();
});

test('P07: conserva el selector de período durante la consulta del resumen', async () => {
  const first: PremiumSummaryRow = { periodo: '2026-12-01', categoria: 'taller', participaciones: 2 };
  const pending = Promise.withResolvers<{ enabled: true; rows: PremiumSummaryRow[] }>();
  jest.mocked(readPremiumSummary).mockReturnValueOnce(Promise.resolve({ enabled: true, rows: [first] }))
    .mockReturnValueOnce(pending.promise);
  await render(tree(firstUser));
  expect(await screen.findByText(/2 participaciones/)).toBeVisible();

  await press('12 meses');
  expect(await screen.findByText('Actualizando el resumen premium…')).toBeVisible();
  expect(screen.getByRole('button', { name: '12 meses' })).toBeVisible();
  expect(screen.getByRole('button', { name: '30 días' })).toBeVisible();
  await act(async () => { pending.resolve({ enabled: true, rows: [] }); });
  expect(await screen.findByText('Aún no hay asistencias registradas en este período.')).toBeVisible();
});
