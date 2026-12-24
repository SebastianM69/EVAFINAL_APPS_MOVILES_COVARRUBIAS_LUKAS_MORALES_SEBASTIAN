import { z } from 'zod';
import { client, Notice } from './client';

const fecha = z.iso.datetime({ offset: true });
const asistencia = z.object({
  inscripcion_id: z.uuid(), nombre: z.string().min(1),
  registrada_en: fecha.nullable(), metodo: z.enum(['qr', 'manual']).nullable(),
});
const lista = z.object({
  evento_id: z.uuid(), ahora: fecha, inicio: fecha, fin: fecha, filas: z.array(asistencia), mas: z.boolean(),
});
const codigoQr = z.string().regex(/^AGU1:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
const asistenciaPersonal = z.object({ registrada_en: fecha, metodo: z.enum(['qr', 'manual']) });
const credencial = z.discriminatedUnion('resultado', [
  z.object({
    evento_id: z.uuid(), resultado: z.literal('disponible'), codigo: codigoQr,
    valida_desde: fecha, vence: fecha, ahora: fecha, asistencia: z.null(),
  }),
  z.object({
    evento_id: z.uuid(), resultado: z.literal('ya_registrada'), codigo: z.null(),
    valida_desde: fecha, vence: fecha, ahora: fecha, asistencia: asistenciaPersonal,
  }),
]);
const respuestaMarca = z.object({
  evento_id: z.uuid(), inscripcion_id: z.uuid().nullable(), nombre: z.string().nullable(),
  resultado: z.enum(['registrada', 'ya_registrada', 'codigo_invalido', 'inscripcion_invalida', 'control_cerrado']),
  metodo: z.enum(['qr', 'manual']).nullable(), registrada_en: fecha.nullable(), ahora: fecha,
});
const marcaExitosa = z.object({
  evento_id: z.uuid(), inscripcion_id: z.uuid(), nombre: z.string().min(1),
  resultado: z.enum(['registrada', 'ya_registrada']), metodo: z.enum(['qr', 'manual']),
  registrada_en: fecha, ahora: fecha,
});

export type RosterEntry = z.infer<typeof asistencia>;
export type Credential = z.infer<typeof credencial>;
export type AttendanceMark = z.infer<typeof marcaExitosa>;

function checkEvent(id: string, value: { evento_id: string }) {
  if (value.evento_id !== id) throw new Notice('La respuesta no corresponde a esta actividad. Actualiza la ficha.');
}

export async function listAttendance(eventId: string, search = '', offset = 0) {
  const { data } = await client().rpc('lista_asistencia', {
    p_evento: eventId, p_busqueda: search, p_limite: 50, p_offset: offset,
  }).throwOnError();
  const result = lista.parse(data);
  checkEvent(eventId, result);
  return result;
}

export async function myCredential(eventId: string) {
  const { data } = await client().rpc('mi_credencial', { p_evento: eventId }).throwOnError();
  const result = credencial.parse(data);
  checkEvent(eventId, result);
  return result;
}

async function registrar(eventId: string, method: 'qr' | 'manual', value: string) {
  const { data } = await client().rpc('registrar_asistencia', {
    p_evento: eventId, p_metodo: method, p_codigo: method === 'qr' ? value : null,
    p_inscripcion: method === 'manual' ? value : null,
  }).throwOnError();
  const result = respuestaMarca.parse(data);
  checkEvent(eventId, result);
  if (result.resultado === 'control_cerrado') throw new Notice('El control de asistencia está cerrado.');
  if (result.resultado === 'codigo_invalido') throw new Notice('El código QR no corresponde a una inscripción confirmada de esta actividad.');
  if (result.resultado === 'inscripcion_invalida') throw new Notice('Solo se puede marcar a una persona con inscripción confirmada.');
  return marcaExitosa.parse(result);
}

export function markAttendanceQr(eventId: string, code: string) {
  return registrar(eventId, 'qr', code);
}

export function markAttendanceManual(eventId: string, inscriptionId: string) {
  return registrar(eventId, 'manual', inscriptionId);
}
