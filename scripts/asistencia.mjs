import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { ejecutar, permisos, salir, sesion, solicitud, sql } from './local.mjs';

const corrida = randomUUID();
const clave = `${randomUUID()}Aa1!`;
const alias = ['titular', 'presente', 'manual', 'espera', 'organizador2', 'ajeno'];
const correos = Object.fromEntries(alias.map(nombre => [nombre, `${nombre}-${corrida}@example.test`]));
const inicio = new Date(Date.now() + 10 * 60_000);
inicio.setSeconds(0, 0);
const fin = new Date(inicio.getTime() + 90 * 60_000);
const idEvento = randomUUID();
const idEventoAjeno = randomUUID();
const idInscripciones = {};
async function http(actor, method, route, data) {
  return solicitud(actor, method, route, data);
}

async function rpc(actor, name, args) {
  const { estado, cuerpo } = await http(actor, 'POST', `/rest/v1/rpc/${name}`, args);
  assert.equal(estado, 200);
  return cuerpo;
}

const marcar = (actor, evento, method, data) => rpc(actor, 'registrar_asistencia', {
  p_evento: evento,
  p_metodo: method,
  p_codigo: method === 'qr' ? data : null,
  p_inscripcion: method === 'manual' ? data : null,
});

function preparar(actores) {
  const { titular, organizador2 } = actores;
  permisos(titular.id, true);
  permisos(organizador2.id, true);
  const evento = (id, owner, numero) => `(
    '${id}', '${owner}', 'Taller H03 ${numero}', 'taller', 'Actividad sintética de asistencia.',
    '${inicio.toISOString()}', '${fin.toISOString()}', 'Campus de prueba', 'Sala H03-${numero}', 2, 'publicado'
  )`;
  // H01 impide publicar dentro de 30 minutos; este fixture solo habilita la ventana H03.
  sql(`insert into public.eventos
    (id, organizador_id, titulo, tipo, descripcion, inicio, fin, sede, lugar, aforo, estado)
    values ${evento(idEvento, titular.id, 'A')}, ${evento(idEventoAjeno, organizador2.id, 'B')};`);

  const fixtures = [
    ['presente', idEvento, 'confirmada'],
    ['manual', idEvento, 'confirmada'],
    ['espera', idEvento, 'espera'],
    ['ajeno', idEventoAjeno, 'confirmada'],
    ['titular', idEventoAjeno, 'confirmada'],
  ];
  const rows = fixtures.map(([persona, eventoId, estado]) => {
    idInscripciones[persona] = randomUUID();
    return `('${idInscripciones[persona]}', '${eventoId}', '${actores[persona].id}', '${estado}', nextval('private.turnos'), now(), now())`;
  });
  // Inscripciones administrativas sintéticas evitan probar reservas fuera del alcance H03.
  sql(`insert into public.inscripciones
    (id, evento_id, estudiante_id, estado, turno, inscrita_en, actualizada_en)
    values ${rows.join(',')};`);
  console.log('H03 · datos sintéticos preparados para probar la ventana abierta');
}

await ejecutar(async () => {
  console.log('H03 · Control de asistencia ·', new Date().toISOString(), process.platform, process.version);
  const actores = {};
  try {
    for (const nombre of alias) {
      actores[nombre] = await sesion(nombre, correos[nombre], clave, { nombre, corrida });
    }
    preparar(actores);

    const credencial = await rpc(actores.presente, 'mi_credencial', { p_evento: idEvento });
    assert.match(credencial.codigo, /^AGU1:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    for (const [persona, evento] of [['titular', idEvento], ['espera', idEvento], ['organizador2', idEventoAjeno]]) {
      const { estado } = await http(actores[persona], 'POST', '/rest/v1/rpc/mi_credencial', { p_evento: evento });
      assert.equal(estado, 403);
    }

    const credencialAjena = await rpc(actores.ajeno, 'mi_credencial', { p_evento: idEventoAjeno });
    const otroEvento = await marcar(actores.titular, idEvento, 'qr', credencialAjena.codigo);
    assert.equal(otroEvento.resultado, 'codigo_invalido');

    const enEspera = await marcar(actores.titular, idEvento, 'manual', idInscripciones.espera);
    assert.equal(enEspera.resultado, 'inscripcion_invalida');
    assert.equal(enEspera.nombre, null);

    const carreras = await Promise.all([
      marcar(actores.titular, idEvento, 'qr', credencial.codigo),
      marcar(actores.titular, idEvento, 'manual', idInscripciones.presente),
    ]);
    assert.deepEqual(carreras.map(row => row.resultado).sort(), ['registrada', 'ya_registrada']);
    const primera = carreras.find(row => row.resultado === 'registrada');
    const duplicada = carreras.find(row => row.resultado === 'ya_registrada');
    assert.equal(primera.nombre, 'presente');
    assert.equal(duplicada.nombre, primera.nombre);
    assert.equal(duplicada.inscripcion_id, primera.inscripcion_id);
    assert.equal(duplicada.metodo, primera.metodo);
    assert.equal(duplicada.registrada_en, primera.registrada_en);
    assert.equal(await sql(`select count(*) from public.asistencias where inscripcion_id='${idInscripciones.presente}';`), '1');

    const manual = await marcar(actores.titular, idEvento, 'manual', idInscripciones.manual);
    assert.equal(manual.resultado, 'registrada');
    assert.equal(manual.metodo, 'manual');
    const lista = await rpc(actores.titular, 'lista_asistencia', {
      p_evento: idEvento, p_busqueda: 'pres', p_limite: 10, p_offset: 0,
    });
    assert.equal(lista.filas.length, 1);
    assert.equal(lista.filas[0].nombre, 'presente');
    assert.equal(lista.filas[0].metodo, primera.metodo);

    const qrTrasMarca = await rpc(actores.presente, 'mi_credencial', { p_evento: idEvento });
    assert.equal(qrTrasMarca.resultado, 'ya_registrada');
    assert.equal(qrTrasMarca.codigo, null);
    assert.equal(qrTrasMarca.asistencia.metodo, primera.metodo);

    const incorrecto = await http(actores.organizador2, 'POST', '/rest/v1/rpc/registrar_asistencia', {
      p_evento: idEvento, p_metodo: 'manual', p_codigo: null, p_inscripcion: idInscripciones.presente,
    });
    assert.equal(incorrecto.estado, 403);
    const anonimo = await http({ alias: 'anónimo' }, 'POST', '/rest/v1/rpc/registrar_asistencia', {
      p_evento: idEvento, p_metodo: 'manual', p_codigo: null, p_inscripcion: idInscripciones.ajeno,
    });
    assert.equal(anonimo.estado, 401);

    const qrTitularEnEventoAjeno = await rpc(actores.titular, 'mi_credencial', { p_evento: idEventoAjeno });
    const marcaTitularEnEventoAjeno = await marcar(actores.organizador2, idEventoAjeno, 'qr', qrTitularEnEventoAjeno.codigo);
    assert.equal(marcaTitularEnEventoAjeno.resultado, 'registrada');
    assert.equal(marcaTitularEnEventoAjeno.nombre, 'titular');

    console.log('P22/P23 · QR y manual concurrentes conservan una marca, nombre, método y hora; rechazo por evento/rol/espera; organizador participa en evento ajeno');
  } finally {
    await Promise.allSettled(Object.values(actores).filter(actor => actor.token).map(actor => salir(actor)));
    const ids = `'${idEvento}','${idEventoAjeno}'`;
    const where = `raw_user_meta_data->>'corrida'='${corrida}'`;
    const usuarios = sql(`select coalesce(string_agg(quote_literal(id::text), ','), 'NULL') from auth.users where ${where};`);
    sql(`delete from public.eventos where id in (${ids}) and organizador_id in (select id from auth.users where ${where});`);
    sql(`delete from auth.users where ${where};`);
    assert.equal(sql(`select count(*) from auth.users where id in (${usuarios});`), '0');
    assert.equal(sql(`select count(*) from public.eventos where id in (${ids});`), '0');
    assert.equal(sql(`select count(*) from public.inscripciones where evento_id in (${ids});`), '0');
    const marcas = Object.values(idInscripciones).filter(Boolean).map(id => `'${id}'`).join(',');
    if (marcas) assert.equal(sql(`select count(*) from public.asistencias where inscripcion_id in (${marcas});`), '0');
    if (marcas) assert.equal(sql(`select count(*) from private.credenciales_asistencia where inscripcion_id in (${marcas});`), '0');
    console.log('Limpieza H03 verificada para identidades y eventos sintéticos de esta corrida.');
  }
}, { h03Aislado: true });
