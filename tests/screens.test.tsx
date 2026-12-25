import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import type { SupabaseClient } from '@supabase/supabase-js';
import { useIsFocused } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { EventForm } from '@/components/EventForm';
import { EventDetail } from '@/app/eventos/[id]';
import Access from '@/app/acceso';
import Agenda from '@/app/index';
import { client } from '@/data/client';
import {
  discardLocalConflict, listEvents, pendingEventCount, readAccount, removeDraft,
  retryLocalConflict, saveLocalEvent, syncPending, updateEvent,
} from '@/data/events';
import { cancelLocalRemindersForUser, reconcileLocalReminders } from '@/data/local-reminders';
import { readProfile, type UserPreferences } from '@/data/profile';
import { availability, myAgenda, participate, type Reservation } from '@/data/reservations';
import { SessionId } from '@/data/session';
import { event, organizer } from './fixtures';

const mockRouter = { dismissTo: jest.fn(), push: jest.fn() };
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useIsFocused: jest.fn(),
  usePreventRemove: () => jest.fn(),
}));
jest.mock('expo-crypto', () => ({ randomUUID: jest.fn(() => '40000000-0000-4000-8000-000000000002') }));
jest.mock('@/data/events', () => ({
  getEvent: jest.fn(), listEvents: jest.fn(), readAccount: jest.fn(), pendingEventCount: jest.fn(),
  subscribeToLocalChanges: jest.fn(() => () => {}),
  syncPending: jest.fn().mockResolvedValue({ confirmed: 0, pending: 0, conflicts: 0 }),
  saveLocalEvent: jest.fn(), retryLocalConflict: jest.fn(), discardLocalConflict: jest.fn(),
  removeDraft: jest.fn(), updateEvent: jest.fn(),
}));
jest.mock('@/data/reservations');
jest.mock('@/data/offline-store', () => ({ authStorage: { getItem: jest.fn(), setItem: jest.fn(), removeItem: jest.fn() } }));
jest.mock('@/data/client', () => ({ ...jest.requireActual('@/data/client'), client: jest.fn() }));
jest.mock('@/components/UniversityCalendarButton', () => ({ UniversityCalendarButton: () => null }));
jest.mock('@/components/PlaceInsights', () => ({ PlaceInsights: () => null }));
jest.mock('@/components/PersonalCalendarImport', () => ({ PersonalCalendarImport: () => null }));
jest.mock('@/data/local-reminders', () => ({
  cancelLocalRemindersForUser: jest.fn(), reconcileLocalReminders: jest.fn().mockResolvedValue('disabled'),
}));
jest.mock('@/data/profile', () => ({
  ...jest.requireActual('@/data/profile'), readProfile: jest.fn(),
}));
const draft = { ...event, estado: 'borrador' as const, version: 1 };
const listing = { ...event, cupos_libres: 1 };
const student = { nombre: 'Ana', organizador: false, id: '40000000-0000-4000-8000-000000000003' };
const available: Reservation = {
  evento_id: event.id, estado: 'sin_inscripcion', aforo: 20, libres: 1, posicion: null, oferta_id: null, vence: null,
  ahora: '2030-03-15T19:00:00Z', cierre: '2030-03-15T20:30:00Z', resultado: 'consulta',
};
const offer: Reservation = { ...available, estado: 'oferta', libres: 0, vence: '2030-03-15T20:00:00Z',
  oferta_id: '40000000-0000-4000-8000-000000000004' };
const button = (name: string) => screen.getByRole('button', { name });
const press = async (name: string) => { await fireEvent.press(button(name)); };
const fill = async (field: string, text: string) => { await fireEvent.changeText(screen.getByLabelText(field), text); };

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useIsFocused).mockReturnValue(true);
  jest.mocked(updateEvent).mockReset();
  jest.mocked(saveLocalEvent).mockReset().mockResolvedValue({ ...draft, syncStatus: 'pending' });
  jest.mocked(retryLocalConflict).mockReset().mockResolvedValue({ ...draft, syncStatus: 'pending' });
  jest.mocked(discardLocalConflict).mockReset().mockResolvedValue(draft);
  jest.mocked(pendingEventCount).mockReset().mockResolvedValue(0);
  jest.mocked(syncPending).mockReset().mockResolvedValue({ confirmed: 0, pending: 0, conflicts: 0 });
  jest.mocked(availability).mockReset().mockResolvedValue(available);
  jest.mocked(myAgenda).mockReset().mockResolvedValue([]);
  jest.mocked(readProfile).mockResolvedValue({
    nombre: 'Ana', preferencias: { categorias_interes: [], recordatorios_activos: false, anticipacion_minutos: 30 },
  });
  jest.mocked(cancelLocalRemindersForUser).mockReset().mockResolvedValue(undefined);
  jest.mocked(reconcileLocalReminders).mockReset().mockResolvedValue('disabled');
  jest.mocked(participate).mockReset();
  jest.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-21T20:00Z'));
});
afterEach(() => { jest.restoreAllMocks(); });

test('P11: registro sin rol, errores por campo y recuperación de un fallo de acceso', async () => {
  const signUp = jest.fn().mockResolvedValue({ data: {}, error: { code: 'user_already_exists' } });
  jest.mocked(client).mockReturnValue({ auth: { signUp } } as unknown as SupabaseClient);
  await render(<Access />);
  await press('Crear cuenta');
  await press('Crear cuenta');
  expect(screen.getByText('Escribe un correo válido.')).toBeVisible();
  expect(signUp).not.toHaveBeenCalled();
  await fill('Nombre visible', '  Camila ');
  await fill('Correo electrónico', 'camila@example.test');
  await fill('Contraseña', 'x'.repeat(10));
  await press('Crear cuenta');
  expect(signUp.mock.calls[0][0].options).toEqual({ data: { nombre: 'Camila' } });
  expect(screen.getByText(/Ya existe una cuenta/)).toBeVisible();
  expect(screen.getByDisplayValue('camila@example.test')).toBeVisible();
  await press('Volver al acceso');
  expect(screen.getByLabelText('Contraseña')).toHaveDisplayValue('');
});

test('P11: la recuperación mantiene el destino y no traslada la contraseña nueva al acceso', async () => {
  const resetPasswordForEmail = jest.fn().mockResolvedValue({ error: null });
  jest.mocked(client).mockReturnValue({ auth: { resetPasswordForEmail } } as unknown as SupabaseClient);
  await render(<Access />);
  await press('Olvidé mi contraseña');
  await fill('Correo electrónico', '  camila@example.test ');
  await press('Enviar código');
  expect(resetPasswordForEmail).toHaveBeenCalledWith('camila@example.test');
  expect(screen.getByText('camila@example.test')).toBeVisible();
  expect(screen.queryByLabelText('Correo electrónico')).toBeNull();
  await fill('Código del correo', '12');
  await fill('Nueva contraseña', 'x'.repeat(10));
  await press('Cambiar contraseña');
  expect(screen.getByText('Escribe los seis dígitos.')).toBeVisible();
  await press('Volver al acceso');
  expect(screen.getByLabelText('Contraseña')).toHaveDisplayValue('');
});

async function schedule(field: string, date: string, hour: string, minute: string) {
  await press(field);
  await press(date);
  await press('Elegir hora');
  await press(`Hora ${hour}`);
  await press(`Minuto ${minute}`);
  await press('Listo');
}

test('P01: cancelar no aplica la fecha y el término sugerido respeta el minuto exacto al cambiar de año', async () => {
  jest.mocked(Date.now).mockReturnValue(Date.parse('2029-12-03T15:00Z'));
  await render(<EventForm userId={organizer.id} done={jest.fn()} back={jest.fn()} />);
  await press('Elegir inicio');
  await press('Mes siguiente');
  await press('1 de enero de 2030');
  await press('Cancelar');
  expect(button('Elegir inicio')).toBeVisible();
  await schedule('Elegir inicio', '31 de diciembre de 2029', '23', '55');
  await press('Cambiar inicio, 31/12/2029 23:55');
  await press('Elegir hora');
  await press('Sumar un minuto');
  await press('Listo');
  await press('Elegir término');
  expect(button('Fecha, 01/01/2030')).toBeVisible();
  expect(button('Hora, 00:56')).toBeVisible();
  await press('Cancelar');
  await press('Quitar inicio');
  expect(button('Elegir inicio')).toBeVisible();
  expect(button('Elegir término')).toBeVisible();
  expect(saveLocalEvent).not.toHaveBeenCalled();
});

test('P01: una hora inexistente de Santiago no se desplaza silenciosamente ni se guarda', async () => {
  jest.mocked(Date.now).mockReturnValue(Date.parse('2024-09-02T15:00Z'));
  await render(<EventForm userId={organizer.id} done={jest.fn()} back={jest.fn()} />);
  await fill('Título', 'Taller nocturno');
  await schedule('Elegir inicio', '8 de septiembre de 2024', '00', '15');
  await press('Guardar borrador');
  expect(screen.getByText('Usa una fecha y hora válidas de Santiago.')).toBeVisible();
  expect(button('Cambiar inicio, 08/09/2024 00:15')).toBeVisible();
  expect(saveLocalEvent).not.toHaveBeenCalled();
});

test('P01/P07: el aforo vacío impide revisar y explica cómo corregirlo sin perder los demás datos', async () => {
  await render(<EventForm userId={organizer.id} original={{ ...draft, aforo: null }} done={jest.fn()} back={jest.fn()} />);
  await press('Revisar publicación');
  const hint = 'Indica cuántos cupos tendrá la actividad.';
  expect(screen.getByText(hint)).toBeVisible();
  expect(screen.getByHintText(hint)).toHaveAccessibleName('Aforo');
  expect(screen.queryByRole('button', { name: 'Confirmar publicación' })).toBeNull();
  await fill('Aforo', '0');
  await press('Revisar publicación');
  expect(screen.queryByText(hint)).toBeNull();
  expect(screen.getByHintText('Usa un número entero mayor que cero.')).toHaveAccessibleName('Aforo');
  await fill('Aforo', '12');
  expect(screen.queryByText('Usa un número entero mayor que cero.')).toBeNull();
  expect(screen.getByText('Número de cupos para la actividad.')).toBeVisible();
  await press('Revisar publicación');
  expect(screen.getByText('Aforo: 12')).toBeVisible();
  expect(screen.getByText('B-204')).toBeVisible();
  expect(saveLocalEvent).not.toHaveBeenCalled();
});

test('P01/P07: el aforo admite escritura y ajustes sin cruzar los límites ni inventar cupos en un borrador', async () => {
  jest.mocked(saveLocalEvent).mockResolvedValue({ ...draft, aforo: null, syncStatus: 'pending' });
  const done = jest.fn();
  await render(<EventForm userId={organizer.id} done={done} back={jest.fn()} />);
  await fill('Título', 'Electrónica');
  await press('Aumentar aforo');
  expect(screen.getByLabelText('Aforo')).toHaveDisplayValue('1');
  expect(button('Disminuir aforo')).toBeDisabled();
  await fill('Aforo', '2147483646');
  await press('Aumentar aforo');
  expect(button('Aumentar aforo')).toBeDisabled();
  await press('Disminuir aforo');
  expect(screen.getByLabelText('Aforo')).toHaveDisplayValue('2147483646');
  await fill('Aforo', '');
  await press('Guardar borrador');
  expect(saveLocalEvent).toHaveBeenCalledWith(organizer.id, draft.id, undefined,
    expect.objectContaining({ titulo: 'Electrónica', aforo: null, inicio: null, fin: null }), 'borrador');
  expect(done).toHaveBeenCalledWith(draft.id);
});

test('P07: salir permite seguir editando y no pregunta por cambios revertidos', async () => {
  const back = jest.fn();
  const ask = jest.spyOn(Alert, 'alert');
  await render(<EventForm userId={organizer.id} original={event} done={jest.fn()} back={back} />);
  expect(screen.queryByRole('button', { name: 'Guardar borrador' })).toBeNull();
  await press('Aumentar aforo');
  await press('Revisar cambios');
  expect(screen.getByText('Aforo: 21')).toBeVisible();
  await press('Volver a editar');
  expect(ask).not.toHaveBeenCalled();
  await press('Volver');
  expect(back).not.toHaveBeenCalled();
  const options = ask.mock.calls[0]![2]!;
  expect(options.find(option => option.style === 'cancel')?.text).toBe('Seguir editando');
  await press('Disminuir aforo');
  await press('Volver');
  expect(ask).toHaveBeenCalledTimes(1);
  expect(back).toHaveBeenCalledTimes(1);
  expect(saveLocalEvent).not.toHaveBeenCalled();
});

test('P01/P07: error de fecha junto al campo, revisión editable, guardado bloqueado durante envío', async () => {
  const done = jest.fn();
  const pending = Promise.withResolvers<typeof event>();
  jest.mocked(saveLocalEvent).mockReturnValue(pending.promise);
  await render(<EventForm userId={organizer.id} original={draft} done={done} back={jest.fn()} />);
  await schedule('Cambiar inicio, 15/03/2030 18:00', '16 de marzo de 2030', '18', '00');
  await press('Revisar publicación');
  expect(screen.getByText('El término debe ser posterior al inicio.')).toBeVisible();
  expect(saveLocalEvent).not.toHaveBeenCalled();
  await schedule('Cambiar inicio, 16/03/2030 18:00', '15 de marzo de 2030', '18', '00');
  await press('Revisar publicación');
  expect(screen.getByText('Aforo: 20')).toBeVisible();
  expect(saveLocalEvent).not.toHaveBeenCalled();
  await press('Volver a editar');
  await fill('Sala o lugar', 'B-305');
  await press('Revisar publicación');
  expect(screen.getByText('B-305')).toBeVisible();
  await press('Confirmar publicación');
  expect(button('Confirmar publicación')).toBeDisabled();
  await press('Confirmar publicación');
  expect(saveLocalEvent).toHaveBeenCalledTimes(1);
  expect(done).not.toHaveBeenCalled();
  await act(async () => pending.resolve(event));
  expect(done).toHaveBeenCalledWith(event.id);
});

 test('P09: el editor sale después de conservar el borrador en la cola local', async () => {
  const done = jest.fn();
  await render(<EventForm userId={organizer.id} done={done} back={jest.fn()} />);
  await fill('Título', 'Introducción a Git');
  await press('Guardar borrador');
  expect(saveLocalEvent).toHaveBeenCalledWith(organizer.id, draft.id, undefined,
    expect.objectContaining({ titulo: 'Introducción a Git' }), 'borrador');
  expect(done).toHaveBeenCalledWith(draft.id);
});

 test('P10: el conflicto muestra el servidor y conserva la sala local hasta resolverlo', async () => {
  const latest = { ...draft, lugar: 'B-304', version: 3 };
  jest.mocked(saveLocalEvent).mockResolvedValue({
    ...draft, lugar: 'B-305', syncStatus: 'conflict', conflictReason: 'version',
    pendingState: 'borrador', serverSnapshot: latest,
  });
  jest.mocked(discardLocalConflict).mockResolvedValue({ ...latest, serverSnapshot: latest });
  const done = jest.fn();
  await render(<EventForm userId={organizer.id} original={draft} done={done} back={jest.fn()} />);
  await fill('Sala o lugar', 'B-305');
  await press('Guardar borrador');
  expect(screen.getByText('Hay un conflicto')).toBeVisible();
  expect(screen.getByText('B-304')).toBeVisible();
  expect(screen.getByLabelText('Sala o lugar')).toHaveDisplayValue('B-305');
  expect(button('Guardar borrador')).toBeDisabled();
  expect(done).not.toHaveBeenCalled();
  const ask = jest.spyOn(Alert, 'alert');
  await press('Descartar mi edición y usar versión del servidor');
  await act(async () => { ask.mock.calls[0]![2]!.find(option => option.style === 'destructive')!.onPress!(); });
  expect(discardLocalConflict).toHaveBeenCalledWith(organizer.id, draft.id);
  expect(done).toHaveBeenCalledWith(draft.id);
});

test('P10: conservar la sala propuesta vuelve a intentar contra la versión vigente', async () => {
  const latest = { ...draft, lugar: 'B-304', version: 3 };
  jest.mocked(saveLocalEvent).mockResolvedValue({
    ...draft, lugar: 'B-305', syncStatus: 'conflict', conflictReason: 'version',
    pendingState: 'borrador', serverSnapshot: latest,
  });
  jest.mocked(retryLocalConflict).mockResolvedValue({ ...draft, lugar: 'B-305', version: 4, syncStatus: 'pending' });
  const done = jest.fn();
  await render(<EventForm userId={organizer.id} original={draft} done={done} back={jest.fn()} />);
  await fill('Sala o lugar', 'B-305');
  await press('Guardar borrador');
  await press('Conservar mi edición y volver a intentar');
  expect(retryLocalConflict).toHaveBeenCalledWith(organizer.id, draft.id,
    expect.objectContaining({ lugar: 'B-305' }), 'borrador');
  expect(done).toHaveBeenCalledWith(draft.id);
});

 test('F01: conflicto sin snapshot conserva el borrador hasta confirmar descarte', async () => {
  jest.mocked(saveLocalEvent).mockResolvedValue({
    ...draft, lugar: 'B-305', syncStatus: 'conflict', conflictReason: 'permission', pendingState: 'borrador',
  });
  jest.mocked(discardLocalConflict).mockResolvedValue({ ...draft, syncStatus: undefined });
  const done = jest.fn();
  const back = jest.fn();
  await render(<EventForm userId={organizer.id} original={draft} done={done} back={back} />);
  await fill('Sala o lugar', 'B-305');
  await press('Guardar borrador');
  expect(screen.getByText('Hay un conflicto')).toBeVisible();

  const ask = jest.spyOn(Alert, 'alert');
  await press('Descartar borrador local');
  expect(ask).toHaveBeenCalledWith('¿Eliminar borrador local?', expect.stringContaining('No se pudo leer'), expect.any(Array));
  expect(ask.mock.calls[0]![2]!.some(option => option.style === 'cancel')).toBe(true);
  expect(discardLocalConflict).not.toHaveBeenCalled();
  expect(screen.getByText('Hay un conflicto')).toBeVisible();

  await press('Descartar borrador local');
  await act(async () => { ask.mock.calls[1]![2]!.find(option => option.style === 'destructive')!.onPress!(); });
  expect(discardLocalConflict).toHaveBeenCalledWith(organizer.id, draft.id);
  expect(back).toHaveBeenCalled();
  expect(done).not.toHaveBeenCalled();
});

test('F03: rechazo de validación no se presenta como conflicto de versión', async () => {
  const rejection = 'El servidor rechazó los datos. Tu borrador permanece en este dispositivo; revisa los campos antes de reintentar.';
  jest.mocked(saveLocalEvent).mockResolvedValue({
    ...draft, syncStatus: 'conflict', conflictReason: 'rejected', pendingState: 'borrador', serverSnapshot: event,
  });
  await render(<EventForm userId={organizer.id} original={draft} done={jest.fn()} back={jest.fn()} />);
  await fill('Sala o lugar', 'B-306');
  await press('Guardar borrador');
  expect(screen.getByText(rejection)).toBeVisible();
  expect(screen.queryByText('La actividad cambió en el servidor. Tu edición sigue protegida en este dispositivo.')).toBeNull();
});

test('P09: el detalle identifica cambios que aún no confirmó el servidor', async () => {
  await render(<EventDetail item={{ ...event, lugar: 'B-305', syncStatus: 'pending' }} account={organizer} reload={jest.fn()} />);
  expect(screen.getByText(/guardada en este dispositivo/)).toBeVisible();
  expect(screen.getByText('B-305')).toBeVisible();
});

test.each([{ ...organizer, organizador: false }, { ...organizer, id: 'otra' }])('P15: ficha pública de solo lectura para cuenta sin gestión', async account => {
  await render(<EventDetail item={event} account={account} reload={jest.fn()} />);
  expect(screen.getByText('B-204')).toBeVisible();
  expect(button('Compartir evento')).toBeVisible();
  expect(screen.queryByRole('button', { name: /Editar|Cancelar|Eliminar|Publicar/i })).toBeNull();
  expect(button('Actualizar ficha')).toBeEnabled();
});

test('P01: cancelar exige motivo y confirmación; no elimina la publicación', async () => {
  const reload = jest.fn();
  await render(<EventDetail item={event} account={organizer} reload={reload} />);
  await press('Cancelar actividad');
  await press('Confirmar cancelación');
  expect(screen.getByText('Escribe el motivo de la cancelación.')).toBeVisible();
  expect(updateEvent).not.toHaveBeenCalled();
  await fill('Motivo de cancelación', '  Sala cerrada ');
  await press('Confirmar cancelación');
  expect(updateEvent).toHaveBeenCalledWith(event, { estado: 'cancelado', motivo_cancelacion: 'Sala cerrada' });
  expect(removeDraft).not.toHaveBeenCalled();
  expect(reload).toHaveBeenCalled();
});

test('P03: eliminar exige confirmación; volver no borra', async () => {
  await render(<EventDetail item={draft} account={organizer} reload={jest.fn()} />);
  expect(screen.queryByRole('button', { name: 'Compartir evento' })).toBeNull();
  await press('Eliminar borrador');
  await press('Volver sin cambios');
  expect(removeDraft).not.toHaveBeenCalled();
  await press('Eliminar borrador');
  await press('Confirmar eliminación');
  expect(removeDraft).toHaveBeenCalledWith(draft);
  expect(mockRouter.dismissTo).toHaveBeenCalledWith('/');
});

test('P18: perder el último cupo no inscribe en la lista sin consentimiento', async () => {
  jest.mocked(participate).mockResolvedValueOnce({ ...available, libres: 0, resultado: 'sin_cupos' })
    .mockResolvedValueOnce({ ...available, libres: 0, estado: 'espera', posicion: 2 });
  await render(<EventDetail item={event} account={student} reload={jest.fn()} />);
  await press('Inscribirme');
  expect(screen.getByText(/Se ocupó el último cupo/)).toBeVisible();
  expect(participate).toHaveBeenCalledTimes(1);
  await press('Unirme a la lista de espera');
  expect(screen.getByText(/Lugar 2 en la fila/)).toBeVisible();
  expect(button('Salir de la lista')).toBeEnabled();
});

test('P19: el reintento de una aceptación conserva su operación y solo confirma con respuesta', async () => {
  jest.mocked(randomUUID).mockReturnValueOnce('40000000-0000-4000-8000-000000000009');
  jest.mocked(availability).mockResolvedValue(offer);
  jest.mocked(participate).mockRejectedValueOnce(new Error('red'))
    .mockResolvedValueOnce({ ...available, estado: 'confirmada', libres: 0 });
  await render(<EventDetail item={event} account={student} reload={jest.fn()} />);
  await press('Aceptar cupo');
  expect(screen.queryByText('Inscripción confirmada')).toBeNull();
  await press('Reintentar');
  const calls = jest.mocked(participate).mock.calls;
  expect(calls[1]).toEqual([offer, 'aceptar', calls[0]![2]]);
  expect(screen.getByText('Inscripción confirmada')).toBeVisible();
  await press('Retirarme');
  await press('Volver sin cambios');
  expect(participate).toHaveBeenCalledTimes(2);
});

test('P21/P25: ni el titular ni un participante con el plazo cerrado pueden pedir un cupo', async () => {
  const detail = (account: typeof student) => <EventDetail item={event} account={account} reload={jest.fn()} />;
  await render(detail(organizer));
  expect(screen.getByText('Organizas esta actividad.')).toBeVisible();
  expect(screen.queryByText('Inscribirme')).toBeNull();
  jest.mocked(availability).mockResolvedValue({ ...available, ahora: available.cierre, libres: 0 });
  await screen.rerender(<EventDetail key="otra" item={event} account={student} reload={jest.fn()} />);
  expect(screen.getByText('Inscripciones cerradas')).toBeVisible();
  expect(screen.queryByText('Unirme a la lista de espera')).toBeNull();
});

test('P20: la oferta visible vence sin tocar la pantalla y ya no se puede aceptar', async () => {
  jest.useFakeTimers();
  try {
    jest.mocked(readAccount).mockResolvedValue(student);
    jest.mocked(listEvents).mockResolvedValue({ items: [], more: false });
    jest.mocked(myAgenda).mockResolvedValue([{ evento: event, reserva: { ...offer, ahora: '2030-03-15T19:59:58Z' } }]);
    await render(<SessionId.Provider value={student.id}><Agenda /></SessionId.Provider>);
    await press('Mi agenda');
    expect(button('Aceptar cupo')).toBeEnabled();
    expect(screen.getByText('Queda menos de 1 min')).toBeVisible();
    jest.mocked(myAgenda).mockResolvedValue([{ evento: event, reserva: { ...available, estado: 'vencida' } }]);
    await act(async () => { await jest.advanceTimersByTimeAsync(2000); });
    expect(screen.getByText('La oferta venció')).toBeVisible();
    expect(screen.queryByText('Aceptar cupo')).toBeNull();
  } finally {
    jest.useRealTimers();
  }
});

test('P24: al rechazar desde Mi agenda desaparece la oferta y se conserva el historial', async () => {
  jest.mocked(readAccount).mockResolvedValue(student);
  jest.mocked(listEvents).mockResolvedValue({ items: [], more: false });
  jest.mocked(myAgenda).mockResolvedValue([{ evento: event, reserva: offer }]);
  const rejected: Reservation = { ...available, estado: 'rechazada' };
  jest.mocked(participate).mockResolvedValue(rejected);
  await render(<SessionId.Provider value={student.id}><Agenda /></SessionId.Provider>);
  await press(`Ver oferta: ${event.titulo}`);
  expect(screen.getByText(/Acepta antes del/)).toBeVisible();
  await press('Rechazar oferta');
  expect(participate).not.toHaveBeenCalled();
  jest.mocked(myAgenda).mockResolvedValue([{ evento: event, reserva: rejected }]);
  await press('Confirmar rechazo');
  expect(screen.queryByText('Aceptar cupo')).toBeNull();
  expect(screen.getByText('Rechazaste la oferta')).toBeVisible();
});

test('P10: una consulta tardía no reemplaza los resultados del filtro actual', async () => {
  const previous = Promise.withResolvers<{ items: typeof listing[]; more: boolean }>();
  jest.mocked(readAccount).mockResolvedValue(organizer);
  jest.mocked(listEvents).mockReturnValueOnce(previous.promise).mockResolvedValueOnce({ items: [], more: false });
  await render(<SessionId.Provider value={organizer.id}><Agenda /></SessionId.Provider>);
  expect(screen.getByRole('button', { name: 'Buscar y filtrar' }).props.accessibilityState).toMatchObject({ expanded: false });
  await press('Buscar y filtrar');
  expect(screen.getByRole('button', { name: 'Ocultar filtros' }).props.accessibilityState).toMatchObject({ expanded: true });
  await press('Charla');
  expect(screen.getByText('Sin resultados')).toBeVisible();
  await act(async () => previous.resolve({ items: [listing], more: false }));
  expect(screen.getByText('Sin resultados')).toBeVisible();
  expect(screen.queryByText(event.titulo)).toBeNull();
});

test('P04: al cerrar sesión se cancelan los recordatorios de la cuenta actual', async () => {
  const actions: string[] = [];
  const signOut = jest.fn().mockImplementation(async () => { actions.push('signOut'); return { error: null }; });
  jest.mocked(cancelLocalRemindersForUser).mockImplementation(async () => { actions.push('cancel'); });
  jest.mocked(client).mockReturnValue({ auth: { signOut } } as unknown as SupabaseClient);
  jest.mocked(readAccount).mockResolvedValue(student);
  jest.mocked(listEvents).mockResolvedValue({ items: [], more: false });
  await render(<SessionId.Provider value={student.id}><Agenda /></SessionId.Provider>);

  await press('Cerrar sesión');
  await waitFor(() => expect(actions).toEqual(['cancel', 'signOut']));
});

test('P11: el fallo al retirar recordatorios no bloquea cerrar sesión', async () => {
  const signOut = jest.fn().mockResolvedValue({ error: null });
  jest.mocked(cancelLocalRemindersForUser).mockRejectedValueOnce(new Error('cleanup failed'));
  jest.mocked(client).mockReturnValue({ auth: { signOut } } as unknown as SupabaseClient);
  jest.mocked(readAccount).mockResolvedValue(student);
  jest.mocked(listEvents).mockResolvedValue({ items: [], more: false });
  await render(<SessionId.Provider value={student.id}><Agenda /></SessionId.Provider>);

  await press('Cerrar sesión');
  await waitFor(() => expect(signOut).toHaveBeenCalledTimes(1));
});

test('P04: Agenda reconcilia eventos confirmados con preferencias de perfil', async () => {
  const preferences: UserPreferences = { categorias_interes: [], recordatorios_activos: true, anticipacion_minutos: 60 };
  const confirmed: Reservation = { ...available, estado: 'confirmada', libres: 19 };
  jest.mocked(readAccount).mockResolvedValue(student);
  jest.mocked(listEvents).mockResolvedValue({ items: [], more: false });
  jest.mocked(readProfile).mockResolvedValue({ nombre: 'Ana', preferencias: preferences });
  jest.mocked(myAgenda).mockResolvedValue([{ evento: event, reserva: confirmed }]);

  await render(<SessionId.Provider value={student.id}><Agenda /></SessionId.Provider>);
  await waitFor(() => expect(reconcileLocalReminders).toHaveBeenCalledWith(
    student.id, [{ evento: event, reserva: confirmed }], preferences,
  ));
});
test('P11/P15: la agenda se abre al recibir foco y retira la gestión tras revocar el permiso', async () => {
  const agenda = () => <SessionId.Provider value={organizer.id}><Agenda /></SessionId.Provider>;
  jest.mocked(readAccount).mockResolvedValue(organizer);
  jest.mocked(listEvents).mockResolvedValue({ items: [listing], more: false });
  jest.mocked(useIsFocused).mockReturnValue(false);
  await render(agenda());
  expect(screen.getByText('Cargando…')).toBeVisible();
  jest.mocked(useIsFocused).mockReturnValue(true);
  await screen.rerender(agenda());
  await press('Mis eventos');
  expect(button('Crear actividad')).toBeVisible();

  jest.mocked(readAccount).mockResolvedValue({ ...organizer, organizador: false });
  await press('Actualizar');
  expect(screen.getByText('Agenda del campus')).toBeVisible();
  expect(screen.queryByText('Crear actividad')).toBeNull();
  expect(screen.queryByText('Mis eventos')).toBeNull();
});

test('P07/P15: solo el titular habilitado puede empezar un borrador desde su lista vacía', async () => {
  jest.mocked(readAccount).mockResolvedValue(organizer);
  jest.mocked(listEvents).mockResolvedValue({ items: [], more: false });
  await render(<SessionId.Provider value={organizer.id}><Agenda /></SessionId.Provider>);
  expect(screen.queryByText('Crear actividad')).toBeNull();
  await press('Mis eventos');
  await press('Crear actividad');
  expect(mockRouter.push).toHaveBeenCalledWith('/editor');
  jest.mocked(readAccount).mockResolvedValue({ ...organizer, organizador: false });
  await press('Actualizar');
  expect(screen.queryByText('Crear actividad')).toBeNull();
});

test('P07/P10/P11: carga, reintento, vacío y actualización de la lista sin controles de organizador', async () => {
  const pending = Promise.withResolvers<{ items: typeof listing[]; more: boolean }>();
  jest.mocked(readAccount).mockResolvedValue({ ...organizer, organizador: false });
  jest.mocked(listEvents).mockReturnValueOnce(pending.promise).mockResolvedValueOnce({ items: [], more: false })
    .mockResolvedValueOnce({ items: [listing], more: false });
  await render(<SessionId.Provider value={organizer.id}><Agenda /></SessionId.Provider>);
  expect(screen.getByText('Cargando…')).toBeVisible();
  await act(async () => pending.reject(new Error('network')));
  await press('Reintentar');
  expect(screen.getByText('No hay actividades próximas')).toBeVisible();
  await press('Actualizar');
  expect(screen.getByRole('button', { name: /Introducción a Git.*B-204/ })).toBeVisible();
  expect(screen.queryByText('Mis eventos')).toBeNull();
});
