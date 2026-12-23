import { Temporal } from '@js-temporal/polyfill';
import { z } from 'zod';

export const zone = 'America/Santiago';
export const types = { taller: 'Taller', charla: 'Charla', otra: 'Otra actividad' };
const time = z.iso.datetime({ offset: true });
const fields = z.object({
  titulo: z.string().trim().min(1),
  tipo: z.enum(['taller', 'charla', 'otra']).nullable(),
  descripcion: z.string().nullable(),
  inicio: time.nullable(), fin: time.nullable(), zona: z.literal(zone),
  sede: z.string().nullable(), lugar: z.string().nullable(),
  aforo: z.int().positive().nullable(),
});
export const row = fields.extend({
  id: z.uuid(), organizador_id: z.uuid(), version: z.int().positive(),
  estado: z.enum(['borrador', 'publicado', 'cancelado']),
  motivo_cancelacion: z.string().nullable(), actualizado_en: time,
});
export type Activity = z.infer<typeof row>;
export type Fields = z.infer<typeof fields>;
export type Account = { id: string; nombre: string; organizador: boolean };
export type FormData = Record<Exclude<keyof Fields, 'zona' | 'tipo'>, string> & {
  tipo: Fields['tipo'];
};
export type Errors = Partial<Record<keyof FormData, string>>;
export const closeMargin = 30 * 60_000;
export const maxCapacity = 2_147_483_647;

const local = new Intl.DateTimeFormat('en-GB', {
  timeZone: zone, day: '2-digit', month: '2-digit', year: 'numeric',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
export function formatTime(value: string | null) {
  if (!value) return '';
  const parts = Object.fromEntries(local.formatToParts(new Date(value)).map(p => [p.type, p.value]));
  return parts.day + '/' + parts.month + '/' + parts.year + ' ' + parts.hour + ':' + parts.minute;
}

export function formData(item?: Activity): FormData {
  return {
    titulo: item?.titulo ?? '', tipo: item?.tipo ?? null, descripcion: item?.descripcion ?? '',
    inicio: formatTime(item?.inicio ?? null), fin: formatTime(item?.fin ?? null),
    sede: item?.sede ?? '', lugar: item?.lugar ?? '', aforo: item?.aforo?.toString() ?? '',
  };
}

export function wallTime(value: string) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const [, day, month, year, hour, minute] = match;
  try {
    return Temporal.PlainDateTime.from(`${year}-${month}-${day}T${hour}:${minute}`, { overflow: 'reject' });
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}

// Do not normalize skipped or repeated wall times during a Chilean DST transition.
function parseTime(value: string) {
  try {
    return wallTime(value)?.toZonedDateTime(zone, { disambiguation: 'reject' }).toInstant().toString() ?? null;
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}

export function validate(data: FormData, publish: boolean, now: number):
  { errors: Errors; value?: never } | { errors?: never; value: Fields } {
  const errors: Errors = {};
  if (!data.titulo.trim()) errors.titulo = 'Escribe el título.';
  if (publish) {
    if (!data.tipo) errors.tipo = 'Elige un tipo de actividad.';
    if (!data.descripcion.trim()) errors.descripcion = 'Describe la actividad.';
    if (!data.sede.trim()) errors.sede = 'Indica la sede.';
    if (!data.lugar.trim()) errors.lugar = 'Indica la sala o el lugar.';
  }
  const capacity = data.aforo.trim();
  const aforo = capacity ? Number(capacity) : null;
  if (aforo === null) {
    if (publish) errors.aforo = 'Indica cuántos cupos tendrá la actividad.';
  } else if (!/^\d+$/.test(capacity) || aforo < 1) {
    errors.aforo = 'Usa un número entero mayor que cero.';
  } else if (aforo > maxCapacity) {
    errors.aforo = 'El aforo es demasiado alto. Reduce la cantidad de cupos.';
  }
  const inicio = data.inicio ? parseTime(data.inicio) : null;
  const fin = data.fin ? parseTime(data.fin) : null;
  if (!inicio && (publish || data.inicio)) errors.inicio = 'Usa una fecha y hora válidas de Santiago.';
  if (!fin && (publish || data.fin)) errors.fin = 'Usa una fecha y hora válidas de Santiago.';
  if (inicio && fin && Date.parse(fin) <= Date.parse(inicio)) errors.fin = 'El término debe ser posterior al inicio.';
  if (publish && inicio && Date.parse(inicio) <= now + closeMargin) {
    errors.inicio = 'El inicio debe quedar a más de 30 minutos.';
  }
  if (Object.keys(errors).length) return { errors };
  return { value: {
    titulo: data.titulo.trim(), tipo: data.tipo, descripcion: data.descripcion.trim() || null,
    sede: data.sede.trim() || null, lugar: data.lugar.trim() || null, zona: zone,
    inicio, fin, aforo,
  } };
}

export function actions(item: Activity, account: Account, now: number) {
  const owner = account.organizador && item.organizador_id === account.id;
  const draft = item.estado === 'borrador';
  const open = item.estado === 'publicado' && item.fin !== null && now < Date.parse(item.fin);
  return {
    edit: owner && (draft || (open && !!item.inicio && now < Date.parse(item.inicio) - closeMargin)),
    remove: owner && draft, cancel: owner && open,
  };
}

export function status(item: Activity, now: number) {
  if (item.estado === 'borrador') return 'Borrador';
  if (item.estado === 'cancelado') return 'Cancelado';
  if (item.fin && now >= Date.parse(item.fin)) return 'Finalizado';
  if (item.inicio && now >= Date.parse(item.inicio)) return 'En curso';
  return 'Próximo';
}
