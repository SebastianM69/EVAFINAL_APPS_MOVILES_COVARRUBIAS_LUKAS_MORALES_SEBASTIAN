import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { useIsFocused } from 'expo-router';
import Profile from '@/app/perfil';
import { SessionId } from '@/data/session';
import {
  emptyPreferences, readPremiumSummary, readProfile, savePreferences, type PremiumSummaryRow,
} from '@/data/profile';

const mockRouter = { dismissTo: jest.fn() };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter, useIsFocused: jest.fn() }));
jest.mock('@/data/profile', () => ({
  ...jest.requireActual('@/data/profile'),
  readProfile: jest.fn(), readPremiumSummary: jest.fn(), savePreferences: jest.fn(),
}));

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
});

test('P11: persiste categorías, recordatorios y anticipación desde el perfil', async () => {
  await render(tree(firstUser));
  expect(await screen.findByText('Camila')).toBeVisible();
  await press('Taller');
  await press('Activar recordatorios');
  await press('60 min');
  await press('Guardar preferencias');

  await waitFor(() => expect(savePreferences).toHaveBeenCalledWith(firstUser, {
    categorias_interes: ['taller'], recordatorios_activos: true, anticipacion_minutos: 60,
  }));
  expect(await screen.findByText('Preferencias guardadas.')).toBeVisible();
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
