import { actions, formatTime, formData, status, validate } from '@/events/model';
import { confirmed } from '@/data/events';
import { Changed } from '@/data/client';
import { event, organizer } from './fixtures';

const data = formData(event);
const start = Date.parse(event.inicio!);
const end = Date.parse(event.fin!);
const close = start - 1_800_000;

test('P01: título recortado basta para borrador, no para publicar', () => {
  const draft = { ...formData(), titulo: '  Actividad   ' };
  expect(validate(draft, false, start).value).toMatchObject({ titulo: 'Actividad', aforo: null, inicio: null });
  expect(Object.keys(validate(draft, true, start).errors!).sort()).toEqual(['aforo','descripcion','fin','inicio','lugar','sede','tipo']);
  expect(validate({ ...data, titulo: '  ' }, false, start).errors?.titulo).toBeTruthy();
});

test.each(['0', '-2', '1.5', '1e3'])('P01: aforo inválido %s incluso en borrador', aforo => {
  expect(validate({ ...data, aforo }, false, 0).errors?.aforo).toMatch(/entero mayor que cero/);
});

test('P01: acepta el máximo de cupos y explica el exceso sin exponer el límite de la base', () => {
  expect(validate({ ...data, aforo: '2147483647' }, true, 0).value?.aforo).toBe(2147483647);
  const error = validate({ ...data, aforo: '2147483648' }, false, 0).errors?.aforo;
  expect(error).toMatch(/Reduce la cantidad de cupos/);
  expect(error).not.toMatch(/\d/);
});

test.each(['31/02/2030 18:30', '15/03/2030 25:20', '15/03/2030 12:6', '08/09/2024 00:15', '06/04/2024 23:30'])(
  'P01: fecha inválida, inexistente o ambigua en Santiago: %s', inicio => {
    expect(validate({ ...data, inicio }, false, 0).errors?.inicio).toBeTruthy();
  });

test('P01: hora de Santiago independiente de la zona del equipo, invierno y verano', () => {
  expect(validate({ ...data, inicio: '15/07/2026 18:00', fin: '' }, false, 0).value?.inicio).toBe('2026-07-15T22:00:00Z');
  expect(validate({ ...data, inicio: '15/01/2026 18:00', fin: '' }, false, 0).value?.inicio).toBe('2026-01-15T21:00:00Z');
  expect(formatTime('2026-07-15T22:00:00Z')).toBe('15/07/2026 18:00');
  expect(formatTime('2026-01-15T21:00:00Z')).toBe('15/01/2026 18:00');
  expect(Date.parse(validate(data, true, close - 1).value!.inicio!)).toBe(start);
  expect(validate({ ...data, fin: data.inicio }, false, 0).errors?.fin).toBeTruthy();
  expect(validate({ ...data, inicio: data.fin, fin: data.inicio }, false, 0).errors?.fin).toBeTruthy();
});

test('P01: edición y publicación cierran a los 30 minutos; cancelar solo antes del fin', () => {
  expect(validate(data, true, close).errors?.inicio).toBeTruthy();
  expect(actions(event, organizer, close - 1)).toEqual({ edit: true, cancel: true, remove: false });
  expect(actions(event, organizer, close)).toEqual({ edit: false, cancel: true, remove: false });
  expect(status(event, start - 1)).toBe('Próximo');
  expect(status(event, start)).toBe('En curso');
  expect(actions(event, organizer, end - 1).cancel).toBe(true);
  expect(actions(event, organizer, end).cancel).toBe(false);
  expect(status(event, end)).toBe('Finalizado');
  expect(actions({ ...event, estado: 'cancelado' }, organizer, start)).toEqual({ edit: false, cancel: false, remove: false });
});

test.each([{ ...organizer, organizador: false }, { ...organizer, id: 'otra' }])('P11/P15: sin permiso actual o sin propiedad', actor => {
  for (const estado of ['borrador', 'publicado'] as const) {
    expect(actions({ ...event, estado }, actor, 0)).toEqual({ edit: false, cancel: false, remove: false });
  }
});

test('P03/P10: ni cero, ni dos, ni otra fila, versión o estado son confirmación', () => {
  for (const result of [[], [event, event], [{ ...event, id: organizer.id }], [{ ...event, version: 3 }], [{ ...event, estado: 'borrador' }]]) {
    expect(() => confirmed(result, event.id, 2, 'publicado')).toThrow(Changed);
  }
  expect(() => confirmed([{ ...event, aforo: 'muchos' }], event.id, 2, 'publicado')).toThrow();
  expect(confirmed([event], event.id, 2, 'publicado')).toMatchObject({ id: event.id, version: 2 });
});
