import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Share } from 'react-native';
import { EventShareButton, buildPublicEventMessage } from '@/components/EventShareButton';
import { formatTime } from '@/events/model';
import { event } from './fixtures';

const item = Object.freeze({
  ...event,
  qrCode: 'private-qr-marker',
  accessToken: 'private-credential-marker',
  enrollmentId: 'private-enrollment-marker',
  attendeeEmail: 'private-personal-marker',
});
const share = jest.spyOn(Share, 'share');
const message = [
  event.titulo,
  event.descripcion,
  `Inicio: ${formatTime(event.inicio)}`,
  `Fin: ${formatTime(event.fin)}`,
  `Ubicación: ${event.lugar} · ${event.sede}`,
].join('\n\n');
const snapshot = JSON.stringify(item);

beforeEach(() => {
  share.mockReset();
  share.mockResolvedValue({ action: Share.sharedAction, activityType: undefined });
});

async function openPreview() {
  await fireEvent.press(screen.getByRole('button', { name: 'Compartir evento' }));
}

async function sharePreview() {
  await fireEvent.press(screen.getByRole('button', { name: 'Abrir menú de compartir' }));
}

test('F12/P14: vista previa y Share contienen solo título, descripción, fecha, hora y ubicación', async () => {
  expect(buildPublicEventMessage(item)).toBe(message);
  for (const privateValue of [event.id, event.organizador_id, event.nombre_organizador,
    'private-qr-marker', 'private-credential-marker', 'private-enrollment-marker', 'private-personal-marker']) {
    expect(message).not.toContain(privateValue);
  }

  await render(<EventShareButton item={item} />);
  await openPreview();
  expect(screen.getByText('Vista previa del evento')).toBeVisible();
  expect(screen.getByText(message)).toBeVisible();
  expect(share).not.toHaveBeenCalled();

  await sharePreview();
  await waitFor(() => expect(share).toHaveBeenCalledWith(
    { message, title: event.titulo }, { dialogTitle: 'Compartir evento' },
  ));
  await waitFor(() => expect(screen.queryByText(message)).toBeNull());
  expect(JSON.stringify(item)).toBe(snapshot);
});

test('F12/P14: solo muestra la acción para una actividad publicada', async () => {
  const { rerender } = await render(<EventShareButton item={item} />);
  expect(screen.getByRole('button', { name: 'Compartir evento' })).toBeVisible();
  await rerender(<EventShareButton item={{ ...item, estado: 'borrador' }} />);
  expect(screen.queryByRole('button', { name: 'Compartir evento' })).toBeNull();
  expect(share).not.toHaveBeenCalled();
});

test('F12/P14: cancelar la vista previa no abre Share ni cambia la actividad', async () => {
  await render(<EventShareButton item={item} />);
  await openPreview();
  await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
  expect(screen.queryByText(message)).toBeNull();
  expect(share).not.toHaveBeenCalled();
  expect(JSON.stringify(item)).toBe(snapshot);
});

test('F12/P14: cancelar la hoja nativa informa y conserva la vista previa', async () => {
  share.mockResolvedValueOnce({ action: Share.dismissedAction, activityType: undefined });
  await render(<EventShareButton item={item} />);
  await openPreview();
  await sharePreview();
  expect(await screen.findByRole('status', { name: /Compartir cancelado/ })).toBeVisible();
  expect(screen.getByText(message)).toBeVisible();
  expect(JSON.stringify(item)).toBe(snapshot);
});

test('F12/P14: error nativo es comprensible y no expone errores ni muta el evento', async () => {
  share.mockRejectedValueOnce(new Error('private-native-error-marker'));
  await render(<EventShareButton item={item} />);
  await openPreview();
  await sharePreview();
  expect(await screen.findByText(/No se pudo abrir la opción para compartir/)).toBeVisible();
  expect(screen.queryByText('private-native-error-marker')).toBeNull();
  expect(JSON.stringify(item)).toBe(snapshot);
});
