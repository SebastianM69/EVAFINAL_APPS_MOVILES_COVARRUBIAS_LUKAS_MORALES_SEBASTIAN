import assert from 'node:assert/strict';
import { setTimeout as pausa } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { sql } from './local.mjs';

class ErrorBuzon extends Error {}

// Solo el buzón de Supabase local. No hay contacto con servidores SMTP externos.
export async function buzon(ruta, mensaje) {
  const respuesta = await fetch(`http://127.0.0.1:54324/api/v1/${ruta}`, {
    method: mensaje ? 'POST' : 'GET', redirect: 'error', signal: AbortSignal.timeout(5000),
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(mensaje),
  });
  if (!respuesta.ok) throw new ErrorBuzon(`Mailpit HTTP ${respuesta.status}`);
  return respuesta.json();
}

export function buscar(id) {
  return buzon(`search?query=tag:oferta-${id}`);
}

function mensaje(id, datos) {
  const titulo = datos.titulo.replace(/[\r\n]+/g, ' ');
  return {
    From: { Name: 'Agenda universitaria', Email: 'agenda@agendauniversitaria.com' },
    To: [{ Email: datos.correo }], Tags: [`oferta-${id}`],
    Headers: { 'Message-ID': `<oferta-${id}@agendauniversitaria.com>` },
    Subject: `Hay un cupo disponible en ${titulo}`,
    Text: `${titulo}\n${datos.inicio} · ${datos.sede} · ${datos.lugar}\n\n` +
      `Abre Agenda universitaria, entra a Mi agenda y acepta el cupo antes del ${datos.vence} (hora de Santiago). ` +
      'Si no puedes asistir, recházalo para que otra persona lo aproveche. Leer este correo no confirma tu inscripción.',
  };
}

// Reclamar una entrega por 30 s. Las llamadas HTTP siempre ocurren fuera de la transacción.
export async function despachar(oferta, enviar = buzon) {
  if (oferta) assert.match(oferta, /^[a-f0-9-]{36}$/);
  const fila = sql(`with siguiente as (
      select oferta_id from private.avisos where estado = 'pendiente' and proximo_intento <= clock_timestamp()
      ${oferta ? `and oferta_id = '${oferta}'` : ''}
      order by proximo_intento, oferta_id limit 1 for update skip locked
    ) update private.avisos a set intentos = intentos + 1, proximo_intento = clock_timestamp() + interval '30 seconds'
      from siguiente s where a.oferta_id = s.oferta_id returning a.oferta_id, a.intentos;`);
  if (!fila) return null;
  const [id, intento] = fila.split('|');
  const actual = `oferta_id = '${id}' and estado = 'pendiente' and intentos = ${intento}`;
  function terminar(estado) {
    return sql(`update private.avisos set estado = '${estado}',
        enviado_en = case when '${estado}' = 'enviado' then clock_timestamp() end
      where ${actual} returning estado;`) || 'descartado';
  }
  try {
    // Si Mailpit aceptó el mensaje pero se perdió el acuse, no se vuelve a enviar.
    if (Number(intento) > 1 && (await buscar(id)).messages.length) return terminar('enviado');
    if (Number(intento) > 3) return terminar('fallido');
    const datos = sql(`select json_build_object('correo', u.email, 'titulo', e.titulo, 'sede', e.sede, 'lugar', e.lugar,
        'inicio', to_char(e.inicio at time zone e.zona, 'DD/MM/YYYY HH24:MI'),
        'vence', to_char(o.vence at time zone e.zona, 'DD/MM/YYYY HH24:MI:SS'))
      from private.ofertas o join public.inscripciones i on i.id = o.inscripcion_id
      join public.eventos e on e.id = i.evento_id join auth.users u on u.id = i.estudiante_id
      where o.id = '${id}' and o.estado = 'pendiente' and o.vence > clock_timestamp()
        and i.estado = 'oferta' and e.estado = 'publicado' and exists (select from private.avisos where ${actual});`);
    if (!datos) return terminar('descartado');
    const recibo = await enviar('send', mensaje(id, JSON.parse(datos)));
    if (!recibo.ID) throw new ErrorBuzon('Mailpit no devolvió acuse.');
    return terminar('enviado');
  } catch (error) {
    if (!(error instanceof ErrorBuzon || error instanceof TypeError || error.name === 'TimeoutError')) throw error;
    return terminar(Number(intento) >= 3 ? 'fallido' : 'pendiente');
  }
}

if (pathToFileURL(process.argv[1]).href === import.meta.url) {
  console.log('Correo de ofertas · Mailpit local. Ctrl+C para detener.');
  try {
    do {
      const estado = await despachar();
      if (estado) console.log('Aviso:', estado);
      else if (process.argv.includes('--una-vez')) break;
      else await pausa(5000);
    } while (true);
  } catch {
    console.error('No se pudo procesar la cola local. Revisa Docker y las migraciones.');
    process.exitCode = 1;
  }
}
