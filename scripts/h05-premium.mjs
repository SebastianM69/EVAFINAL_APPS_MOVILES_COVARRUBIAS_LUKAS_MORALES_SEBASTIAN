import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const projectId = process.env.AGENDA_H05_PROJECT_ID;
const baseUrl = process.env.AGENDA_H05_URL;
const publishableKey = process.env.AGENDA_H05_PUBLISHABLE_KEY;
const database = process.env.AGENDA_H05_DB_CONTAINER;
assert.match(projectId ?? '', /^agenda-h05-[a-z0-9-]+$/, 'El proyecto debe ser un stack local exclusivo H05.');
assert.equal(database, `supabase_db_${projectId}`, 'El contenedor DB debe coincidir con el stack H05.');
assert.ok(publishableKey?.startsWith('sb_publishable_'), 'Falta la clave publicable efímera del stack H05.');
const endpoint = new URL(baseUrl ?? '');
assert.equal(endpoint.protocol, 'http:');
assert.equal(endpoint.hostname, '127.0.0.1', 'La API de prueba debe enlazar solo a loopback.');
assert.ok(!/h01|h03|h04/i.test(`${projectId} ${database}`), 'Se rechaza cualquier stack anterior a H05.');

const root = fileURLToPath(new URL('../', import.meta.url));
const inspected = JSON.parse(execFileSync('docker', ['inspect', database], { cwd: root, encoding: 'utf8' }))[0];
assert.equal(inspected.State?.Running, true, 'El contenedor H05 debe estar activo.');
const networks = Object.keys(inspected.NetworkSettings?.Networks ?? {});
assert.ok(networks.some(name => name.includes(projectId)), 'La base debe estar en la red exclusiva H05.');
const bindings = Object.values(inspected.HostConfig?.PortBindings ?? {}).flatMap(value => value ?? []);
assert.ok(bindings.every(binding => binding.HostIp === '127.0.0.1'), 'La base H05 solo puede publicar puertos en loopback.');

const gatewayName = `supabase_kong_${projectId}`;
const gateway = JSON.parse(execFileSync('docker', ['inspect', gatewayName], { cwd: root, encoding: 'utf8' }))[0];
assert.equal(gateway.State?.Running, true, 'La puerta de enlace H05 debe estar activa.');
const gatewayNetworks = Object.keys(gateway.NetworkSettings?.Networks ?? {});
assert.ok(gatewayNetworks.some(name => networks.includes(name)), 'DB y API deben pertenecer al mismo stack H05.');
const gatewayBindings = Object.values(gateway.HostConfig?.PortBindings ?? {}).flatMap(value => value ?? []);
assert.ok(gatewayBindings.length > 0 && gatewayBindings.every(binding => binding.HostIp === '127.0.0.1'),
  'La API H05 solo puede publicar puertos en loopback.');
assert.ok(gatewayBindings.some(binding => binding.HostPort === endpoint.port),
  'La URL REST debe apuntar a la puerta de enlace H05, no a H01/H03/H04.');

const accounts = [];
const runSql = sql => execFileSync('docker', [
  'exec', '-i', database, 'psql', '-XqAt', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1',
], { cwd: root, input: sql, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 }).trim();

async function json(response) {
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

async function createAccount(alias, run) {
  const email = `${alias}-${run}@example.test`;
  const password = `${randomUUID()}Aa1!`;
  const response = await fetch(`${endpoint.origin}/auth/v1/signup`, {
    method: 'POST',
    headers: { apikey: publishableKey, 'content-type': 'application/json' },
    body: JSON.stringify({ email, password, data: { nombre: `H05 ${alias}` } }),
    signal: AbortSignal.timeout(15000),
  });
  const data = await json(response);
  if (data?.user?.id) accounts.push({ id: data.user.id });
  assert.ok(response.ok, `Registro sintético H05 rechazado (HTTP ${response.status}).`);
  assert.ok(data?.access_token && data?.user?.id, 'Auth local no entregó una sesión de prueba.');
  const account = { id: data.user.id, token: data.access_token };
  accounts[accounts.length - 1] = account;
  return account;
}

async function api(actor, method, path, body) {
  const headers = { apikey: publishableKey, accept: 'application/json' };
  if (actor) headers.authorization = `Bearer ${actor.token}`;
  if (body !== undefined) {
    headers['content-type'] = 'application/json';
    if (method === 'PATCH') headers.prefer = 'return=representation';
  }
  const response = await fetch(`${endpoint.origin}/rest/v1/${path}`, {
    method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(15000),
  });
  return { ok: response.ok, status: response.status, data: await json(response) };
}

function expectedSqlFailure(response, code) {
  assert.equal(response.ok, false, `La operación debía rechazarse (HTTP ${response.status}).`);
  assert.equal(response.data?.code, code, `SQLSTATE esperado ${code}.`);
}

const run = randomUUID();
const eventIds = Array.from({ length: 5 }, () => randomUUID());
const enrollmentIds = Array.from({ length: 5 }, () => randomUUID());

try {
  const first = await createAccount('participante-a', run);
  const second = await createAccount('participante-b', run);
  const free = await createAccount('sin-premium', run);
  const organizer = await createAccount('organizador', run);
  const events = [
    { id: eventIds[0], attendee: first, type: 'taller', days: 15 },
    { id: eventIds[1], attendee: first, type: 'charla', days: 15 },
    { id: eventIds[2], attendee: first, type: 'taller', days: 15 },
    { id: eventIds[3], attendee: first, type: 'taller', days: 61 },
    { id: eventIds[4], attendee: second, type: 'otra', days: 15 },
  ];
  const eventSql = events.map((event, index) => `(
    '${event.id}'::uuid, '${organizer.id}'::uuid, 'H05 sintético ${index + 1}', '${event.type}', 'Fixture H05',
    now() - make_interval(days => ${event.days}), now() - make_interval(days => ${event.days - 1}),
    'Campus de prueba', 'Sala sintética', 10, 'publicado'
  )`).join(',');
  const enrollmentSql = events.map((event, index) => `(
    '${enrollmentIds[index]}'::uuid, '${event.id}'::uuid, '${event.attendee.id}'::uuid, 'confirmada', ${index + 1},
    now() - make_interval(days => ${event.days + 1}), now() - make_interval(days => ${event.days})
  )`).join(',');
  const attendanceSql = events.map((event, index) => `(
    '${enrollmentIds[index]}'::uuid, '${organizer.id}'::uuid, 'Participante sintético',
    now() - make_interval(days => ${event.days}), '${index === 1 ? 'qr' : 'manual'}'
  )`).join(',');
  runSql(`
    begin;
    update public.permisos set premium = true where id in ('${first.id}', '${second.id}');
    update public.permisos set organizador = true where id = '${organizer.id}';
    insert into public.eventos (id, organizador_id, titulo, tipo, descripcion, inicio, fin, sede, lugar, aforo, estado)
    values ${eventSql};
    insert into public.inscripciones (id, evento_id, estudiante_id, estado, turno, inscrita_en, actualizada_en)
    values ${enrollmentSql};
    insert into public.asistencias (inscripcion_id, marcada_por, nombre, registrada_en, metodo)
    values ${attendanceSql};
    commit;
  `);

  const ownProfile = await api(first, 'GET', `perfiles?select=id,nombre,preferencias&id=eq.${first.id}`);
  assert.ok(ownProfile.ok && ownProfile.data.length === 1 && ownProfile.data[0].id === first.id,
    'La cuenta debe leer su perfil.');
  const otherProfile = await api(first, 'GET', `perfiles?select=id,nombre,preferencias&id=eq.${second.id}`);
  assert.ok(otherProfile.ok && otherProfile.data.length === 0, 'La cuenta no debe leer perfiles ajenos.');

  const preferences = { categorias_interes: ['taller', 'charla'], recordatorios_activos: true, anticipacion_minutos: 60 };
  const saved = await api(first, 'PATCH', `perfiles?id=eq.${first.id}&select=id,preferencias`, { preferencias: preferences });
  assert.ok(saved.ok && saved.data.length === 1 && JSON.stringify(saved.data[0].preferencias) === JSON.stringify(preferences),
    'Las preferencias propias deben persistir por REST.');
  const reread = await api(first, 'GET', `perfiles?select=id,preferencias&id=eq.${first.id}`);
  assert.deepEqual(reread.data[0]?.preferencias, preferences, 'La cuenta debe recuperar sus preferencias guardadas.');
  const wrongAccountWrite = await api(first, 'PATCH', `perfiles?id=eq.${second.id}&select=id,preferencias`, {
    preferencias: { categorias_interes: ['otra'], recordatorios_activos: false, anticipacion_minutos: 15 },
  });
  assert.ok(wrongAccountWrite.ok && wrongAccountWrite.data.length === 0, 'REST no debe modificar preferencias ajenas.');
  const secondProfile = await api(second, 'GET', `perfiles?select=id,preferencias&id=eq.${second.id}`);
  assert.deepEqual(secondProfile.data[0]?.preferencias, {}, 'La preferencia de la segunda cuenta debe quedar intacta.');

  const forgedPreferences = await api(free, 'PATCH', `perfiles?id=eq.${free.id}&select=id,preferencias`, {
    preferencias: { premium: true, organizador: true },
  });
  assert.ok(forgedPreferences.ok && forgedPreferences.data.length === 1, 'Las preferencias propias siguen siendo editables.');
  const forgedPermission = await api(free, 'PATCH', `permisos?id=eq.${free.id}&select=id,premium`, { premium: true });
  expectedSqlFailure(forgedPermission, '42501');
  assert.equal(runSql(`select premium::text from public.permisos where id = '${free.id}';`), 'false',
    'La API no debe conceder premium desde preferencias o permisos.');
  expectedSqlFailure(await api(free, 'POST', 'rpc/resumen_premium', { p_dias: 90 }), '42501');
  expectedSqlFailure(await api(null, 'POST', 'rpc/resumen_premium', { p_dias: 90 }), '42501');

  const recent = await api(first, 'POST', 'rpc/resumen_premium', { p_dias: 30 });
  assert.ok(recent.ok && recent.data.reduce((sum, row) => sum + row.participaciones, 0) === 3,
    'El período de 30 días debe agrupar asistencias recientes.');
  assert.equal(recent.data.length, 2, 'El período reciente debe agrupar por categoría.');
  const all = await api(first, 'POST', 'rpc/resumen_premium', { p_dias: 90 });
  assert.ok(all.ok && all.data.reduce((sum, row) => sum + row.participaciones, 0) === 4,
    'El resumen debe incluir solo las asistencias de la primera cuenta.');
  assert.equal(all.data.length, 3, 'El resumen debe agrupar por mes y categoría.');
  assert.equal(new Set(all.data.map(row => row.periodo)).size, 2, 'El resumen debe separar períodos mensuales.');
  assert.deepEqual(new Set(all.data.map(row => row.categoria)), new Set(['taller', 'charla']));

  const secondSummary = await api(second, 'POST', 'rpc/resumen_premium', { p_dias: 90 });
  assert.ok(secondSummary.ok && secondSummary.data.reduce((sum, row) => sum + row.participaciones, 0) === 1,
    'La segunda cuenta solo debe recibir su propia asistencia.');
  assert.deepEqual(secondSummary.data.map(row => row.categoria), ['otra']);
  expectedSqlFailure(await api(second, 'POST', 'rpc/resumen_premium', { p_dias: 45 }), '22023');

  runSql(`update public.permisos set premium = false where id = '${first.id}';`);
  expectedSqlFailure(await api(first, 'POST', 'rpc/resumen_premium', { p_dias: 90 }), '42501');
  assert.ok((await api(second, 'POST', 'rpc/resumen_premium', { p_dias: 90 })).ok,
    'La revocación de una cuenta no debe afectar a otra.');

  console.log('P11 REST: preferencias, aislamiento, autorización premium, consulta y revocación PASS.');
} finally {
  if (accounts.length) {
    const ids = accounts.map(account => `'${account.id}'`).join(',');
    const events = eventIds.map(id => `'${id}'`).join(',');
    runSql(`delete from public.eventos where id in (${events}); delete from auth.users where id in (${ids});`);
  }
}
