import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { SupabaseClient } from '@supabase/supabase-js';
import { useIsFocused } from 'expo-router';
import { EventForm } from '@/components/EventForm';
import { EventDetail } from '@/app/eventos/[id]';
import Access from '@/app/acceso';
import Agenda from '@/app/index';
import { SessionId } from '@/data/session';
import { Changed, client } from '@/data/client';
import { createDraft, listEvents, readAccount, removeDraft, updateEvent } from '@/data/events';
import { event, organizer } from './fixtures';

const mockRouter = { dismissTo: jest.fn(), push: jest.fn() };
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useIsFocused: jest.fn(),
}));
jest.mock('expo-crypto', () => ({ randomUUID: () => '40000000-0000-4000-8000-000000000002' }));
jest.mock('@/data/events');
jest.mock('@/data/client', () => ({ ...jest.requireActual('@/data/client'), client: jest.fn() }));
const draft = { ...event, estado: 'borrador' as const, version: 1 };
const button = (name: string) => screen.getByRole('button', { name });
const press = async (name: string) => { await fireEvent.press(button(name)); };
const fill = async (field: string, text: string) => { await fireEvent.changeText(screen.getByLabelText(field), text); };

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useIsFocused).mockReturnValue(true);
  jest.mocked(updateEvent).mockReset();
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

test('P01/P07: error de fecha junto al campo, revisión editable, guardado bloqueado durante envío', async () => {
  const done = jest.fn();
  const pending = Promise.withResolvers<typeof event>();
  jest.mocked(updateEvent).mockReturnValue(pending.promise);
  await render(<EventForm original={draft} done={done} back={jest.fn()} />);
  await fill('Inicio', '310220301800');
  await press('Publicar');
  expect(screen.getByText('Usa una fecha y hora válidas de Santiago.')).toBeVisible();
  expect(updateEvent).not.toHaveBeenCalled();
  await fill('Inicio', '150320301800');
  await press('Publicar');
  expect(screen.getByText('Aforo: 20')).toBeVisible();
  await press('Volver a editar');
  await fill('Sala o lugar', 'B-305');
  await press('Publicar');
  expect(screen.getByText('B-305')).toBeVisible();
  await press('Confirmar publicación');
  expect(button('Confirmar publicación')).toBeDisabled();
  await press('Confirmar publicación');
  expect(updateEvent).toHaveBeenCalledTimes(1);
  expect(done).not.toHaveBeenCalled();
  await act(async () => pending.resolve(event));
  expect(done).toHaveBeenCalledWith(event.id);
});

test('P01: si falla la publicación se conserva el formulario y no se duplica el alta', async () => {
  jest.mocked(createDraft).mockResolvedValue(draft);
  jest.mocked(updateEvent).mockRejectedValueOnce(new TypeError('network')).mockResolvedValueOnce(event);
  const done = jest.fn();
  await render(<EventForm done={done} back={jest.fn()} />);
  await fill('Título', 'Introducción a Git');
  await press('Taller');
  await fill('Descripción', event.descripcion!);
  await fill('Sede', 'Centro');
  await fill('Sala o lugar', 'B-204');
  await fill('Inicio', '150320301800');
  await fill('Término', '150320301930');
  await fill('Aforo', '20');
  await press('Publicar');
  await press('Confirmar publicación');
  expect(screen.getByText(/Ya tienes un borrador/)).toBeVisible();
  expect(done).not.toHaveBeenCalled();
  await press('Volver a editar');
  expect(screen.getByLabelText('Sala o lugar')).toHaveDisplayValue('B-204');
  await press('Publicar');
  await press('Confirmar publicación');
  expect(createDraft).toHaveBeenCalledTimes(1);
  expect(done).toHaveBeenCalledWith(event.id);
});

test('P10: conflicto conserva la sala propuesta; recargar exige acción explícita', async () => {
  jest.mocked(updateEvent).mockRejectedValue(new Changed());
  const done = jest.fn();
  await render(<EventForm original={draft} done={done} back={jest.fn()} />);
  await fill('Sala o lugar', 'B-305');
  await press('Guardar borrador');
  expect(screen.getByText(/No se guardó el cambio/)).toBeVisible();
  expect(screen.getByLabelText('Sala o lugar')).toHaveDisplayValue('B-305');
  expect(button('Guardar borrador')).toBeDisabled();
  expect(done).not.toHaveBeenCalled();
  await press('Descartar mis cambios y recargar ficha');
  expect(done).toHaveBeenCalledWith(draft.id);
});

test.each([{ ...organizer, organizador: false }, { ...organizer, id: 'otra' }])('P15: ficha pública de solo lectura para cuenta sin gestión', async account => {
  await render(<EventDetail item={event} account={account} reload={jest.fn()} />);
  expect(screen.getByText('B-204')).toBeVisible();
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
  await press('Eliminar borrador');
  await press('Volver sin cambios');
  expect(removeDraft).not.toHaveBeenCalled();
  await press('Eliminar borrador');
  await press('Confirmar eliminación');
  expect(removeDraft).toHaveBeenCalledWith(draft);
  expect(mockRouter.dismissTo).toHaveBeenCalledWith('/');
});

test('P10: una consulta tardía no reemplaza los resultados del filtro actual', async () => {
  const previous = Promise.withResolvers<{ items: typeof event[]; more: boolean }>();
  jest.mocked(readAccount).mockResolvedValue(organizer);
  jest.mocked(listEvents).mockReturnValueOnce(previous.promise).mockResolvedValueOnce({ items: [], more: false });
  await render(<SessionId.Provider value={organizer.id}><Agenda /></SessionId.Provider>);
  await press('Buscar y filtrar');
  await press('Charla');
  expect(screen.getByText('Sin resultados')).toBeVisible();
  await act(async () => previous.resolve({ items: [event], more: false }));
  expect(screen.getByText('Sin resultados')).toBeVisible();
  expect(screen.queryByText(event.titulo)).toBeNull();
});

test('P11/P15: la agenda se abre al recibir foco y retira la gestión tras revocar el permiso', async () => {
  const agenda = () => <SessionId.Provider value={organizer.id}><Agenda /></SessionId.Provider>;
  jest.mocked(readAccount).mockResolvedValue(organizer);
  jest.mocked(listEvents).mockResolvedValue({ items: [event], more: false });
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

test('P07/P10/P11: carga, reintento, vacío y actualización de la lista sin controles de organizador', async () => {
  const pending = Promise.withResolvers<{ items: typeof event[]; more: boolean }>();
  jest.mocked(readAccount).mockResolvedValue({ ...organizer, organizador: false });
  jest.mocked(listEvents).mockReturnValueOnce(pending.promise).mockResolvedValueOnce({ items: [], more: false })
    .mockResolvedValueOnce({ items: [event], more: false });
  await render(<SessionId.Provider value={organizer.id}><Agenda /></SessionId.Provider>);
  expect(screen.getByText('Cargando…')).toBeVisible();
  await act(async () => pending.reject(new Error('network')));
  await press('Reintentar');
  expect(screen.getByText('No hay actividades próximas')).toBeVisible();
  await press('Actualizar');
  expect(screen.getByRole('button', { name: /Introducción a Git.*B-204/ })).toBeVisible();
  expect(screen.queryByText('Mis eventos')).toBeNull();
});
