import { z } from 'zod';
import { row, type Activity, type Fields } from '@/events/model';
import { Changed, client, Notice } from './client';

const detail = row.extend({ nombre_organizador: z.string() });
const listing = row.extend({ cupos_libres: z.int().nonnegative().nullable() });
export type Detail = z.infer<typeof detail>;
export const pageSize = 20;

export async function readAccount(id: string) {
  const api = client();
  const [profile, access] = await Promise.all([
    api.from('perfiles').select('nombre').eq('id', id).single().throwOnError(),
    api.from('permisos').select('organizador').eq('id', id).single().throwOnError(),
  ]);
  return { id, nombre: z.string().parse(profile.data.nombre), organizador: z.boolean().parse(access.data.organizador) };
}

export async function listEvents(owner: string | null, title: string, type: Fields['tipo'], page: number) {
  let query = client().from('eventos').select('*,cupos_libres', { count: 'exact' });
  query = owner ? query.eq('organizador_id', owner) : query.eq('estado', 'publicado').gt('fin', 'now');
  if (title) query = query.ilike('titulo', '%' + title.replace(/[\\%_]/g, '\\$&') + '%');
  if (type) query = query.eq('tipo', type);
  const offset = page * pageSize;
  const { data, count } = await query.order('inicio', { nullsFirst: true }).order('id')
    .range(offset, offset + pageSize - 1).throwOnError();
  return { items: z.array(listing).parse(data), more: (count ?? 0) > offset + pageSize };
}

export async function getEvent(id: string) {
  const { data } = await client().from('eventos').select('*,nombre_organizador')
    .eq('id', id).maybeSingle().throwOnError();
  if (!data) throw new Notice('Esta actividad ya no está disponible para tu cuenta.');
  const item = detail.parse(data);
  if (item.id !== id) throw new Notice('La ficha recibida no corresponde a la actividad.');
  return item;
}

export function confirmed(data: unknown, id: string, version: number, state: Activity['estado']) {
  const items = z.array(row).parse(data);
  const [item] = items;
  if (items.length !== 1 || !item || item.id !== id || item.version !== version || item.estado !== state) {
    throw new Changed();
  }
  return item;
}

export async function createDraft(id: string, fields: Fields) {
  const { data, error } = await client().from('eventos').insert({ id, ...fields }).select();
  // Tras perder una respuesta se reintenta con el mismo UUID, nunca con otra alta.
  if (error?.code === '23505') throw new Changed();
  if (error) throw error;
  return confirmed(data, id, 1, 'borrador');
}

export async function updateEvent(item: Activity, change:
  | (Fields & { estado: 'borrador' | 'publicado' })
  | { estado: 'cancelado'; motivo_cancelacion: string }) {
  const { data } = await client().from('eventos').update(change)
    .eq('id', item.id).eq('version', item.version).select().throwOnError();
  return confirmed(data, item.id, item.version + 1, change.estado);
}

export async function removeDraft(item: Activity) {
  const { data } = await client().from('eventos').delete().eq('id', item.id)
    .eq('estado', 'borrador').eq('version', item.version).select().throwOnError();
  confirmed(data, item.id, item.version, 'borrador');
}
