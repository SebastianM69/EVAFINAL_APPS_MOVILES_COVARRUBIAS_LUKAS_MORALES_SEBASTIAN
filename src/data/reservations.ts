import { z } from 'zod';
import { row } from '@/events/model';
import { client, Notice } from './client';

const time = z.iso.datetime({ offset: true });
const reservation = z.object({
  evento_id: z.uuid(), aforo: z.int().positive(), libres: z.int().nonnegative(),
  estado: z.enum(['sin_inscripcion', 'confirmada', 'espera', 'oferta', 'retirada', 'rechazada', 'vencida', 'cerrada', 'cancelada']),
  posicion: z.int().positive().nullable(), oferta_id: z.uuid().nullable(), vence: time.nullable(),
  ahora: time, cierre: time, resultado: z.string(),
}).refine(r => r.libres <= r.aforo && (r.estado === 'espera') === !!r.posicion &&
  (r.estado === 'oferta' ? !!r.oferta_id && !!r.vence && Date.parse(r.vence) <= Date.parse(r.cierre) : !r.oferta_id && !r.vence));
const entry = z.object({ evento: row, reserva: reservation }).refine(r => r.evento.id === r.reserva.evento_id);
export type Reservation = z.infer<typeof reservation>;
export type AgendaItem = z.infer<typeof entry>;
export type Action = 'inscribir' | 'esperar' | 'retirar' | 'aceptar' | 'rechazar';

async function rpc(name: string, args: { p_evento: string; [key: string]: string | boolean | null }) {
  const { data } = await client().rpc(name, args).throwOnError();
  const result = reservation.parse(data);
  if (result.evento_id !== args.p_evento) throw new Notice('La respuesta no corresponde a esta actividad. Actualiza la ficha.');
  return result;
}

export function availability(id: string) {
  return rpc('disponibilidad_evento', { p_evento: id });
}

export async function myAgenda() {
  const { data } = await client().rpc('mi_agenda').throwOnError();
  return z.array(entry).parse(data);
}

export function participate(item: Reservation, action: Action, operation: string) {
  const args = { p_evento: item.evento_id, p_operacion: operation };
  switch (action) {
    case 'retirar': return rpc('retirar_inscripcion', args);
    case 'aceptar': case 'rechazar':
      return rpc('responder_oferta', { ...args, p_oferta: item.oferta_id, p_aceptar: action === 'aceptar' });
    case 'inscribir': case 'esperar': return rpc('inscribirme', { ...args, p_espera: action === 'esperar' });
  }
}
