import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { PermissionStatus, type PermissionResponse } from 'expo-modules-core';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { AttendanceControl } from '@/components/AttendanceControl';
import { listAttendance } from '@/data/attendance';

jest.mock('expo-router', () => ({
  useIsFocused: () => true,
  useNavigation: () => ({ addListener: () => () => {}, isFocused: () => true }),
}));
jest.mock('expo-camera', () => ({
  CameraView: jest.fn(() => null),
  useCameraPermissions: jest.fn(),
}));
jest.mock('react-native-qrcode-svg', () => jest.fn(() => null));
jest.mock('@/data/offline-store', () => ({ authStorage: { getItem: jest.fn(), setItem: jest.fn(), removeItem: jest.fn() } }));
jest.mock('@/data/attendance', () => ({
  listAttendance: jest.fn(),
  myCredential: jest.fn(),
  markAttendanceManual: jest.fn(),
  markAttendanceQr: jest.fn(),
}));

const eventId = '43000000-0000-4000-8000-000000000001';
const inscriptionId = '53000000-0000-4000-8000-000000000001';
const cachedPermission: PermissionResponse = {
  status: PermissionStatus.GRANTED,
  expires: 'never',
  granted: true,
  canAskAgain: true,
};
const currentPermission: PermissionResponse = {
  status: PermissionStatus.DENIED,
  expires: 'never',
  granted: false,
  canAskAgain: false,
};
const roster = {
  evento_id: eventId,
  ahora: '2030-03-15T17:45:00Z',
  inicio: '2030-03-15T18:00:00Z',
  fin: '2030-03-15T19:30:00Z',
  filas: [{ inscripcion_id: inscriptionId, nombre: 'Estudiante H03', registrada_en: null, metodo: null }],
  mas: false,
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(listAttendance).mockResolvedValue(roster);
});

test('una revocación en Ajustes se consulta antes de abrir la cámara y deja la lista manual disponible', async () => {
  const requestPermission = jest.fn().mockResolvedValue(currentPermission);
  const getPermission = jest.fn().mockResolvedValue(currentPermission);
  jest.mocked(useCameraPermissions).mockReturnValue([
    cachedPermission,
    requestPermission,
    getPermission,
  ]);

  const view = await render(<AttendanceControl eventId={eventId} />);
  await waitFor(() => expect(view.getByRole('button', { name: 'Escanear código QR' })).toBeEnabled());
  fireEvent.press(view.getByRole('button', { name: 'Escanear código QR' }));

  await waitFor(() => expect(view.getByText(
    'El permiso de cámara está desactivado. Habilítalo en los ajustes del dispositivo; también puedes marcar manualmente.',
  )).toBeTruthy());

  expect(getPermission).toHaveBeenCalledTimes(1);
  expect(requestPermission).not.toHaveBeenCalled();
  expect(jest.mocked(CameraView)).not.toHaveBeenCalled();
  expect(view.getByRole('button', { name: 'Marcar asistencia manual para Estudiante H03' })).toBeTruthy();
});
