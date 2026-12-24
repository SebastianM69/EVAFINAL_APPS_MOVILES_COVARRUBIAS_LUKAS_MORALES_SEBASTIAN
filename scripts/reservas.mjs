import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { buscar, buzon, despachar } from './correo.mjs';
import { ejecutar, permisos, sesion, solicitud, sql } from './local.mjs';

const corrida = randomUUID();
const aliases = ['titular', 'ana', 'bruno', 'carla', 'diego'];
const correo = nombre => `${nombre}-${corrida}@example.test`;
const evento = randomUUID();
const ruta = `eventos?id=eq.${evento}`;
const hora = minutos => new Date(Date.now() + minutos * 60000).toISOString();
const datos = {
  id: evento, titulo: 'Introducción a Git', descripcion: 'Práctica en equipos', tipo: 'taller',
  sede: 'Campus Central', lugar: 'B-204', inicio: hora(1440), fin: hora(1530), aforo: 1,
};
const rest = (actor, metodo, url, cuerpo) => solicitud(actor, metodo, '/rest/v1/' + url, cuerpo);
async function rpc(actor, nombre, args) {
  const { estado, cuerpo } = await rest(actor, 'POST', `rpc/${nombre}`, args);
  assert.equal(estado, 200);
  if (nombre !== 'mi_agenda') assert.equal(cuerpo.evento_id, evento);
  return cuerpo;
}
const pedir = (actor, espera, id = randomUUID()) => rpc(actor, 'inscribirme', {
  p_evento: evento, p_operacion: id, p_espera: espera,
});
const retirar = (actor, id = randomUUID()) => rpc(actor, 'retirar_inscripcion', { p_evento: evento, p_operacion: id });
const responder = (actor, oferta, aceptar, id = randomUUID()) => rpc(actor, 'responder_oferta', {
  p_evento: evento, p_operacion: id, p_oferta: oferta, p_aceptar: aceptar,
});
const ver = actor => rpc(actor, 'disponibilidad_evento', { p_evento: evento });
const agenda = actor => rpc(actor, 'mi_agenda', {});

function contar(confirmadas, esperando, ofertas) {
  const conteos = sql(`select count(*) filter(where estado='confirmada'), count(*) filter(where estado='espera'),
      count(*) filter(where estado='oferta'), count(distinct estudiante_id) = count(*)
    from public.inscripciones where evento_id='${evento}';`);
  assert.equal(conteos, `${confirmadas}|${esperando}|${ofertas}|t`);
  assert.ok(confirmadas + ofertas <= datos.aforo);
  console.log(`  BD · ${confirmadas} confirmada(s), ${esperando} en espera, ${ofertas} oferta(s), sin duplicados`);
}

async function editar(titular, version, cambios) {
  const r = await rest(titular, 'PATCH', `${ruta}&version=eq.${version}`, cambios);
  assert.equal(r.estado, 200);
  assert.equal(r.cuerpo.length, 1);
  assert.equal(r.cuerpo[0].version, version + 1);
  assert.equal(r.cuerpo[0].id, evento);
}

function reponer(id) {
  // Adelantar el siguiente intento, nunca el vencimiento de la reserva.
  assert.match(id, /^[a-f0-9-]{36}$/);
  assert.equal(sql(`update private.avisos set proximo_intento=now() where oferta_id='${id}' and estado='pendiente' returning intentos;`), '1');
}

async function verificarMensaje(actor, oferta) {
  const { messages } = await buscar(oferta.oferta_id);
  assert.equal(messages.length, 1);
  const mensaje = await buzon('message/' + messages[0].ID);
  assert.deepEqual(mensaje.To.map(t => t.Address), [correo(actor.alias)]);
  assert.equal(mensaje.Subject, 'Hay un cupo disponible en ' + datos.titulo);
  const fechas = sql(`select to_char(inicio at time zone zona, 'DD/MM/YYYY HH24:MI'),
      to_char(o.vence at time zone zona, 'DD/MM/YYYY HH24:MI:SS') from public.eventos e, private.ofertas o
      where e.id='${evento}' and o.id='${oferta.oferta_id}';`);
  for (const dato of [...fechas.split('|'), 'B-204', 'Mi agenda', 'hora de Santiago']) assert.ok(mensaje.Text.includes(dato));
  assert.equal((await ver(actor)).vence, oferta.vence);
  assert.equal(await despachar(oferta.oferta_id), null);
  console.log(`  P24 · un mensaje para ${actor.alias}, actividad, fecha y plazo de Santiago correctos; leer no confirma`);
}

async function probar(titular, ana, bruno, carla, diego) {
  permisos(titular.id, true);
  permisos(carla.id, true);
  assert.equal((await rest(titular, 'POST', 'eventos', datos)).estado, 201);
  await editar(titular, 1, { estado: 'publicado' });
  assert.equal((await pedir(titular, true)).resultado, 'propio');
  assert.equal((await rest({ alias: 'sin sesión' }, 'POST', 'rpc/mi_agenda', {})).estado, 401);
  assert.equal((await rest(ana, 'POST', 'inscripciones', { evento_id: evento, estudiante_id: bruno.id, estado: 'confirmada' })).estado, 403);
  contar(0, 0, 0);

  const actores = [ana, bruno];
  const ids = actores.map(() => randomUUID());
  const solicitudes = await Promise.all(actores.map((persona, i) => pedir(persona, true, ids[i])));
  assert.deepEqual(solicitudes.map(s => s.estado).sort(), ['confirmada', 'espera']);
  const ganador = solicitudes.findIndex(s => s.estado === 'confirmada');
  const primera = actores[1 - ganador];
  assert.equal((await pedir(actores[ganador], true, ids[ganador])).estado, 'confirmada');
  assert.equal((await pedir(actores[ganador], false)).estado, 'confirmada');
  assert.equal((await pedir(carla, false)).resultado, 'sin_cupos');
  assert.deepEqual(await agenda(carla), []);
  contar(1, 1, 0);
  const privadas = await rest(primera, 'GET', 'inscripciones?select=estudiante_id,estado');
  assert.deepEqual(privadas.cuerpo, [{ estudiante_id: primera.id, estado: 'espera' }]);
  assert.equal((await rest(primera, 'PATCH', 'inscripciones?evento_id=eq.' + evento, { estado: 'confirmada' })).estado, 403);
  assert.equal((await pedir(carla, true)).posicion, 2);
  console.log('P02/P15/P18 · carrera simultánea, reintentos, consentimiento explícito y privacidad correctos');

  const retiro = randomUUID();
  await retirar(actores[ganador], retiro);
  assert.equal((await retirar(actores[ganador], retiro)).estado, 'retirada');
  const [{ reserva: oferta }] = await agenda(primera);
  assert.equal(oferta.estado, 'oferta');
  assert.equal((await ver(carla)).posicion, 1);
  assert.equal((await responder(diego, oferta.oferta_id, true)).resultado, 'oferta_invalida');
  assert.equal((await pedir(diego, false)).resultado, 'sin_cupos');
  contar(0, 1, 1);
  // Una caída antes de la entrega. El siguiente intento entrega una sola vez.
  assert.equal(await despachar(oferta.oferta_id, () => buzon('no-disponible')), 'pendiente');
  assert.equal((await buscar(oferta.oferta_id)).messages.length, 0);
  reponer(oferta.oferta_id);
  const doble = await Promise.all([despachar(oferta.oferta_id), despachar(oferta.oferta_id)]);
  assert.ok(doble.includes('enviado') && doble.includes(null));
  await verificarMensaje(primera, oferta);
  const aceptacion = randomUUID();
  for (let n = 0; n < 2; n++) assert.equal((await responder(primera, oferta.oferta_id, true, aceptacion)).estado, 'confirmada');
  contar(1, 1, 0);
  await retirar(primera);
  const segunda = await ver(carla);
  assert.equal(segunda.estado, 'oferta');
  // Ahora se pierde la respuesta después de que el buzón aceptó el mensaje.
  assert.equal(await despachar(segunda.oferta_id, async (...args) => {
    await buzon(...args);
    throw new TypeError('Corte después de la entrega');
  }), 'pendiente');
  reponer(segunda.oferta_id);
  assert.equal(await despachar(segunda.oferta_id), 'enviado');
  await verificarMensaje(carla, segunda);
  assert.equal((await responder(carla, segunda.oferta_id, true)).estado, 'confirmada');
  await editar(titular, 2, { lugar: 'B-305' });
  assert.equal((await agenda(carla))[0].evento.lugar, 'B-305');
  assert.equal((await pedir(diego, true)).estado, 'espera');
  await retirar(carla);
  const demorada = await ver(diego);
  assert.equal(demorada.estado, 'oferta');
  // Simular un aviso tardío en este único taller sintético, sin esperar una hora.
  assert.match(demorada.oferta_id, /^[a-f0-9-]{36}$/);
  sql(`update private.ofertas set emitida_en = now() - interval '61 minutes', vence = now() - interval '1 minute'
       where id = '${demorada.oferta_id}';`);
  await despachar(demorada.oferta_id);
  assert.equal((await ver(diego)).estado, 'vencida');
  assert.equal(sql(`select estado from private.avisos where oferta_id='${demorada.oferta_id}';`), 'descartado');
  assert.equal((await buscar(demorada.oferta_id)).messages.length, 0);
  assert.equal((await pedir(carla, false)).estado, 'confirmada');
  assert.equal((await pedir(diego, true)).estado, 'espera');
  await retirar(carla);
  const pendiente = await ver(diego);
  await editar(titular, 3, { estado: 'cancelado', motivo_cancelacion: 'Cierre de sede' });
  assert.equal((await responder(diego, pendiente.oferta_id, true)).resultado, 'cancelado');
  assert.equal(await despachar(pendiente.oferta_id), null);
  assert.equal((await buscar(pendiente.oferta_id)).messages.length, 0);
  assert.equal((await agenda(diego))[0].evento.motivo_cancelacion, 'Cierre de sede');
  contar(0, 0, 0);
  console.log('P19/P24/P25 · orden, aceptación repetida, reintentos de correo, caducidad, cambio de sala y cancelación correctos');
}

await ejecutar(async () => {
  console.log('H02 · Supabase y Mailpit locales ·', new Date().toISOString(), process.platform, process.version);
  const cuentas = [];
  try {
    for (const nombre of aliases) cuentas.push(await sesion(nombre, correo(nombre), randomUUID() + 'Aa1!', { corrida, nombre }));
    await probar(...cuentas);
  } finally {
    const correos = aliases.map(nombre => `'${correo(nombre)}'`).join(',');
    assert.equal(sql(`begin;
      create temp table propias on commit drop as select id from auth.users
      where email in (${correos}) and raw_user_meta_data->>'corrida' = '${corrida}';
      delete from public.eventos where id = '${evento}' and organizador_id in (select id from propias);
      delete from auth.users where id in (select id from propias);
      select count(*) from auth.users where id in (select id from propias);
      commit;`), '0');
    console.log('Limpieza comprobada: solo cuentas y taller de la ejecución.');
  }
});
