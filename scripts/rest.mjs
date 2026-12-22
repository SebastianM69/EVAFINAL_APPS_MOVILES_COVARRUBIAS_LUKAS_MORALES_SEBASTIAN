import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { ejecutar, permisos, salir, sesion, solicitud, sql } from './local.mjs';

const corrida = randomUUID();
const password = randomUUID() + 'Aa1!';
const correo = (alias) => `${alias}-${corrida}@example.test`;
const alta = (alias, datos) => sesion(alias, correo(alias), password, { ...datos, corrida });
const anonimo = { alias: 'anónimo' };
const hora = (minutos) => new Date(Date.now() + minutos * 60000).toISOString().replace(/\.\d{3}Z$/, '+00:00');
const taller = {
  titulo: 'Introducción a Git', tipo: 'taller', descripcion: 'Control de versiones para principiantes',
  inicio: hora(1440), fin: hora(1530), sede: 'Campus Central', lugar: 'B-204', aforo: 20,
};
const publicar = { estado: 'publicado' };
const cancelar = { estado: 'cancelado', motivo_cancelacion: 'Sala no disponible' };
const evento = ({ id }) => `eventos?id=eq.${id}`;
const vigente = (fila) => `${evento(fila)}&version=eq.${fila.version}`;
const borrar = (fila) => `${evento(fila)}&estado=eq.borrador&version=eq.${fila.version}`;

// La consulta administrativa comprueba la fila completa, incluso cuando RLS la oculta al actor.
function comprobarBase(tabla, id, esperado) {
  const resultado = sql(`select to_json(t) from public.${tabla} t where id = '${id}';`);
  assert.deepEqual(resultado ? JSON.parse(resultado) : null, esperado);
}

async function rest(actor, metodo, ruta, datos) {
  const respuesta = await solicitud(actor, metodo, `/rest/v1/${ruta}`, datos);
  // Solo cuerpos de peticiones sintéticas a tablas públicas, nunca Auth ni cabeceras.
  if (datos) console.log('  envío:', JSON.stringify(datos));
  return respuesta;
}

async function filas(actor, metodo, ruta, datos) {
  const { estado, cuerpo } = await rest(actor, metodo, ruta, datos);
  assert.equal(estado, metodo === 'POST' ? 201 : 200);
  assert.ok(Array.isArray(cuerpo));
  return cuerpo;
}

async function consultar(actor, ruta, esperadas) {
  const respuesta = await filas(actor, 'GET', ruta);
  assert.deepEqual(respuesta, esperadas);
  console.log('  representación:', JSON.stringify(respuesta));
}

async function guardar(actor, datos, anterior) {
  const resultado = anterior
    ? await filas(actor, 'PATCH', vigente(anterior), datos)
    : await filas(actor, 'POST', 'eventos', datos);
  assert.equal(resultado.length, 1);
  const [fila] = resultado;
  const original = anterior ?? {
    organizador_id: actor.id, tipo: null, descripcion: null, inicio: null, fin: null,
    zona: 'America/Santiago', sede: null, lugar: null, aforo: null, estado: 'borrador', motivo_cancelacion: null,
  };
  assert.ok(Number.isFinite(Date.parse(fila.actualizado_en)));
  if (anterior) assert.ok(Date.parse(fila.actualizado_en) > Date.parse(anterior.actualizado_en));
  assert.deepEqual(fila, {
    ...original, ...datos, version: (anterior?.version ?? 0) + 1, actualizado_en: fila.actualizado_en,
  });
  comprobarBase('eventos', fila.id, fila);
  console.log('  representación y BD:', JSON.stringify(resultado));
  return fila;
}

async function rechazar(actor, metodo, ruta, datos, motivo, original = null) {
  const { estado, cuerpo } = await rest(actor, metodo, ruta, datos);
  if (motivo === 'sin filas') {
    assert.equal(estado, 200);
    assert.deepEqual(cuerpo, []);
  } else {
    const errores = {
      permiso: [actor.token ? 403 : 401, '42501'],
      validación: [400, '23514', '23502'],
      entero: [400, '22P02'],
      duplicado: [409, '23505'],
    };
    const [http, ...codigos] = errores[motivo];
    assert.equal(estado, http);
    assert.ok(codigos.includes(cuerpo.code));
  }
  const tabla = ruta.split('?')[0];
  comprobarBase(tabla, original?.id ?? datos.id, original);
  console.log(`  ${motivo}: ${estado === 200 ? '[]' : cuerpo.code}; BD ${original ? 'intacta' : 'sin alta'}`);
}

async function comprobarPermisos(actor, organizador, premium = false) {
  const esperado = { id: actor.id, organizador, premium };
  await consultar(actor, 'permisos', [esperado]);
  comprobarBase('permisos', actor.id, esperado);
  return esperado;
}

async function acceso() {
  console.log('\nP11/P15 · Alta, metadatos, perfil y habilitación externa');
  const inicial = await alta('titular', { nombre: 'Alex' });
  const otro = await alta('otro', {});
  const estudiante = await alta('estudiante', {
    nombre: 'Emilia', rol: 'organizador', role: 'organizador', organizador: true, premium: true,
  });
  assert.equal(estudiante.metadata.organizador, true);
  for (const [actor, nombre] of [[inicial, 'Alex'], [otro, 'Estudiante'], [estudiante, 'Emilia']]) {
    await comprobarPermisos(actor, false);
    await consultar(actor, 'perfiles?select=id,nombre', [{ id: actor.id, nombre }]);
  }
  await rechazar(inicial, 'POST', 'eventos', { id: randomUUID(), titulo: 'Sin habilitación' }, 'permiso');
  const derechos = { id: estudiante.id, organizador: false, premium: false };
  for (const datos of [{ organizador: true }, { premium: true }]) {
    await rechazar(estudiante, 'PATCH', `permisos?id=eq.${estudiante.id}`, datos, 'permiso', derechos);
  }
  await rechazar(estudiante, 'POST', 'permisos', { id: estudiante.id, organizador: true }, 'permiso', derechos);
  await rechazar(estudiante, 'DELETE', `permisos?id=eq.${estudiante.id}`, undefined, 'permiso', derechos);
  const edicion = { nombre: 'Emilia Rojas', preferencias: { tema: 'claro', organizador: true, premium: true } };
  const propio = { id: estudiante.id, ...edicion };
  assert.deepEqual(await filas(estudiante, 'PATCH', `perfiles?id=eq.${estudiante.id}`, edicion), [propio]);
  await consultar(estudiante, 'perfiles', [propio]);
  await comprobarPermisos(estudiante, false);
  const ajeno = (await filas(inicial, 'GET', 'perfiles'))[0];
  assert.equal(ajeno.id, inicial.id);
  await rechazar(estudiante, 'PATCH', `perfiles?id=eq.${inicial.id}`, { nombre: 'Otro' }, 'sin filas', ajeno);
  await rechazar(estudiante, 'PATCH', `perfiles?id=eq.${estudiante.id}`, { id: otro.id }, 'permiso', propio);
  permisos(inicial.id, true);
  permisos(otro.id, true);
  await salir(inicial);
  const titular = await sesion('titular', correo('titular'), password);
  assert.equal(titular.id, inicial.id);
  await comprobarPermisos(titular, true);
  await comprobarPermisos(otro, true);
  return { titular, otro, estudiante, propio };
}

async function crud(titular) {
  console.log('\nP03 · POST, GET, PATCH, DELETE y GET final con la misma sesión habilitada');
  const alta = await guardar(titular, { id: randomUUID(), titulo: taller.titulo, lugar: 'B-204' });
  await consultar(titular, evento(alta), [alta]);
  const editado = await guardar(titular, { lugar: 'B-305' }, alta);
  const eliminadas = await filas(titular, 'DELETE', borrar(editado));
  assert.deepEqual(eliminadas, [editado]);
  console.log('  representación:', JSON.stringify(eliminadas));
  await consultar(titular, evento(editado), []);
  comprobarBase('eventos', editado.id, null);
  console.log('P03 OK · ausencia confirmada en PostgreSQL');
}

async function charla(titular, estudiante) {
  console.log('\nP01 · Fecha inválida, corrección con el mismo id, publicación y cancelación');
  const datos = { ...taller, id: randomUUID(), tipo: 'charla', titulo: 'Charla de datos' };
  await rechazar(titular, 'POST', 'eventos', { ...datos, fin: datos.inicio }, 'validación');
  const borrador = await guardar(titular, datos);
  await rechazar(titular, 'POST', 'eventos', datos, 'duplicado', borrador);
  const publicada = await guardar(titular, publicar, borrador);
  const editada = await guardar(titular, { lugar: 'B-305' }, publicada);
  await consultar(estudiante, evento(editada), [editada]);
  for (const cambio of [
    { estado: 'borrador' }, { estado: 'cancelado' }, { ...cancelar, motivo_cancelacion: '  ' },
    { ...cancelar, lugar: 'A-201' }, { motivo_cancelacion: 'Sin cancelar' }, { inicio: hora(20) },
  ]) {
    await rechazar(titular, 'PATCH', vigente(editada), cambio, 'validación', editada);
  }
  await rechazar(titular, 'DELETE', evento(editada), undefined, 'sin filas', editada);
  const cancelada = await guardar(titular, cancelar, editada);
  await consultar(titular, evento(cancelada), [cancelada]);
  await consultar(estudiante, evento(cancelada), []);
  await rechazar(titular, 'PATCH', vigente(cancelada), publicar, 'validación', cancelada);
  await rechazar(titular, 'DELETE', evento(cancelada), undefined, 'sin filas', cancelada);
  console.log('P01 OK · parte REST');
}

async function validar(titular, otro, borrador) {
  console.log('\nP15 · Campos de sistema, validaciones y transiciones');
  for (const datos of [{ organizador_id: otro.id }, { version: 9 }, { actualizado_en: hora(60) }]) {
    await rechazar(titular, 'POST', 'eventos', { id: randomUUID(), ...taller, ...datos }, 'permiso');
    await rechazar(titular, 'PATCH', vigente(borrador), datos, 'permiso', borrador);
  }
  await rechazar(titular, 'POST', 'eventos', { id: randomUUID(), ...taller, ...publicar }, 'permiso');
  await rechazar(titular, 'PATCH', vigente(borrador), { id: randomUUID() }, 'permiso', borrador);
  await rechazar(titular, 'PATCH', vigente(borrador), cancelar, 'validación', borrador);
  await rechazar(titular, 'PATCH', vigente(borrador), { aforo: 1.5 }, 'entero', borrador);
  for (const dato of [
    { titulo: ' ' }, { tipo: null }, { tipo: 'inválido' }, { descripcion: '  ' }, { sede: '' }, { lugar: '' },
    { zona: 'UTC' }, { inicio: null }, { inicio: hora(20) }, { fin: null }, { fin: taller.inicio },
    { aforo: null }, { aforo: 0 }, { aforo: -1 },
  ]) {
    await rechazar(titular, 'PATCH', vigente(borrador), { ...publicar, ...dato }, 'validación', borrador);
  }
}

function proyeccionSegura(estudiante, otro, publicado, privado) {
  // Simular una fila compuesta inventada bajo el rol real de PostgREST, sin confiar en sus campos.
  const resultado = sql(`
    begin;
    set local role authenticated;
    set local request.jwt.claims = '{"sub":"${estudiante.id}","role":"authenticated"}';
    select public.nombre_organizador(e) from public.eventos e where id = '${publicado.id}';
    select public.nombre_organizador(jsonb_populate_record(e,
      '{"organizador_id":"${otro.id}"}')) is null
      from public.eventos e where id = '${publicado.id}';
    select public.nombre_organizador(jsonb_populate_record(null::public.eventos,
      '{"id":"${privado.id}","organizador_id":"${privado.organizador_id}","estado":"publicado"}')) is null;
    rollback;
  `);
  assert.deepEqual(resultado.split(/\r?\n/), ['Alex', 't', 't']);
  console.log('  SQL authenticated: proyección visible; sin exponer identidad arbitraria ni borrador ajeno');
}

async function aislamiento(actor, publicado, privado) {
  if (actor.token) {
    await consultar(actor, evento(privado), []);
    await consultar(actor, `${evento(publicado)}&select=*,nombre_organizador`, [{ ...publicado, nombre_organizador: 'Alex' }]);
  } else {
    await rechazar(actor, 'GET', evento(publicado), undefined, 'permiso', publicado);
  }
  const motivo = actor.token ? 'sin filas' : 'permiso';
  await rechazar(actor, 'PATCH', vigente(publicado), { lugar: 'C-001' }, motivo, publicado);
  await rechazar(actor, 'PATCH', evento(publicado), cancelar, motivo, publicado);
  await rechazar(actor, 'PATCH', vigente(privado), publicar, motivo, privado);
  await rechazar(actor, 'DELETE', evento(privado), undefined, motivo, privado);
}

async function tallerCompartido({ titular, otro, estudiante, propio }) {
  const inicial = await guardar(titular, { id: randomUUID(), ...taller });
  await validar(titular, otro, inicial);
  const publicado = await guardar(titular, publicar, inicial);
  const privado = await guardar(titular, { id: randomUUID(), ...taller, titulo: 'Próximo taller' });
  console.log('\nP11/P15 · Sesiones ordinarias, propiedad y cambio de cuenta');
  await aislamiento(otro, publicado, privado);
  await salir(estudiante);
  await salir(titular);
  const alumna = await sesion('estudiante', correo('estudiante'), password);
  await consultar(alumna, 'perfiles', [propio]);
  await consultar(alumna, `permisos?id=eq.${titular.id}`, []);
  proyeccionSegura(alumna, otro, publicado, privado);
  for (const premium of [false, true]) {
    if (premium) permisos(alumna.id, false, true);
    await comprobarPermisos(alumna, false, premium);
    await aislamiento(alumna, publicado, privado);
    await rechazar(alumna, 'POST', 'eventos', { id: randomUUID(), ...taller }, 'permiso');
    await rechazar(alumna, 'POST', 'eventos', { id: randomUUID(), ...taller, ...publicar }, 'permiso');
  }
  await aislamiento(anonimo, publicado, privado);
  await rechazar(anonimo, 'POST', 'eventos', { id: randomUUID(), ...taller }, 'permiso');

  console.log('\nP10 · Dos sesiones del titular, actualización explícita y conflicto por versión');
  const primera = await sesion('titular A', correo('titular'), password);
  const segunda = await sesion('titular B', correo('titular'), password);
  assert.notEqual(primera.token, segunda.token);
  await consultar(primera, evento(publicado), [publicado]);
  const nuevo = await guardar(segunda, { lugar: 'B-305' }, publicado);
  await consultar(primera, evento(nuevo), [nuevo]);
  await consultar(alumna, `eventos?select=id,titulo,inicio,lugar,estado&estado=eq.publicado&order=inicio.asc,id.asc&limit=20&id=eq.${nuevo.id}`,
    [{ id: nuevo.id, titulo: nuevo.titulo, inicio: nuevo.inicio, lugar: nuevo.lugar, estado: nuevo.estado }]);
  await rechazar(primera, 'PATCH', vigente(publicado), { lugar: 'B-100' }, 'sin filas', nuevo);
  await consultar(primera, evento(nuevo), [nuevo]);
  console.log('P10 OK · versión vigente intacta');

  console.log('\nP11/P15 · Revocación sin renovar la sesión');
  permisos(primera.id, false);
  await rechazar(primera, 'PATCH', vigente(privado), publicar, 'sin filas', privado);
  await comprobarPermisos(primera, false);
  await rechazar(primera, 'PATCH', vigente(nuevo), { lugar: 'B-306' }, 'sin filas', nuevo);
  await rechazar(primera, 'DELETE', borrar(privado), undefined, 'sin filas', privado);
  await rechazar(primera, 'POST', 'eventos', { id: randomUUID(), ...taller }, 'permiso');
  permisos(primera.id, true);
  await comprobarPermisos(primera, true);
  await guardar(primera, publicar, privado);
  const cancelado = await guardar(primera, cancelar, nuevo);
  await consultar(alumna, evento(cancelado), []);
  await consultar(primera, evento(cancelado), [cancelado]);
  console.log('P11/P15 OK · acceso y permisos H01; sin inscripciones ni función premium');
}

function limpiar() {
  // Solo cuentas con la marca aleatoria y los correos exactos de esta ejecución, aun si falló un alta.
  const correos = ['titular', 'otro', 'estudiante'].map((alias) => `'${correo(alias)}'`).join(',');
  const restantes = sql(`
    begin;
    create temporary table prueba on commit drop as
      select id from auth.users where raw_user_meta_data->>'corrida' = '${corrida}' and email in (${correos});
    delete from public.eventos where organizador_id in (select id from prueba);
    delete from auth.users where id in (select id from prueba);
    select (select count(*) from auth.users where email in (${correos})) +
           (select count(*) from public.eventos where organizador_id in (select id from prueba));
    commit;
  `);
  assert.equal(restantes, '0');
  console.log('Limpieza de cuentas y eventos de la corrida confirmada');
}

await ejecutar(async () => {
  console.log('H01 · Supabase local', corrida, new Date().toISOString(), process.platform, process.version);
  try {
    const cuentas = await acceso();
    await crud(cuentas.titular);
    await charla(cuentas.titular, cuentas.estudiante);
    await tallerCompartido(cuentas);
  } finally {
    limpiar();
  }
  console.log('H01 REST OK · P01 (API), P03, P10, P11 y P15 (alcance H01)');
});
