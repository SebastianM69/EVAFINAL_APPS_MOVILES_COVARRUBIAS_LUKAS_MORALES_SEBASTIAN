import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

let api = 'http://127.0.0.1:54321';
let db = process.env.AGENDA_DB_CONTAINER ?? 'supabase_db_agenda-universitaria-h01';
assert.match(db, /^(?:supabase_db_agenda-universitaria-h01|h0[23]-local-[0-9a-f]{8}-db)$/);
const opciones = { cwd: new URL('../', import.meta.url), encoding: 'utf8', stdio: 'pipe' };
let publicable;
let paso;
const h03ReviewLabel = 'cl.agendauniversitaria.review';
const h03RunLabel = 'cl.agendauniversitaria.run';
const localEnvFile = resolve(fileURLToPath(new URL('../', import.meta.url)), '.env.local');

function variableH03(name, value) {
  paso = `Validar ${name}`;
  assert.ok(value);
  return value;
}

function dockerJson(args) {
  return JSON.parse(execFileSync('docker', args, opciones));
}

function dockerText(args) {
  return execFileSync('docker', args, opciones).trim();
}

function publishedPorts(container) {
  return Object.values(container.HostConfig?.PortBindings ?? {}).flatMap(bindings => bindings ?? []);
}

function containerName(container) {
  return container.Name?.replace(/^\//, '');
}

function validarContenedorH03(container, runId, networkName) {
  const name = containerName(container);
  paso = `Validar contenedor H03 ${name ?? ''}`;
  assert.ok(name?.startsWith(`h03-local-${runId.slice(0, 8)}-`));
  assert.equal(container.State?.Running, true);
  assert.equal(container.HostConfig?.AutoRemove, true);
  assert.ok(!container.HostConfig?.RestartPolicy?.Name || container.HostConfig.RestartPolicy.Name === 'no');
  assert.equal(container.Config?.Labels?.[h03ReviewLabel], 'h03');
  assert.equal(container.Config?.Labels?.[h03RunLabel], runId);
  assert.deepEqual(Object.keys(container.NetworkSettings?.Networks ?? {}), [networkName]);
  assert.equal((container.HostConfig?.Binds ?? []).length, 0);
  assert.equal((container.HostConfig?.Mounts ?? []).length, 0);
  assert.ok((container.Mounts ?? []).every(mount => mount.Type === 'tmpfs'));
  assert.ok(publishedPorts(container).every(binding => binding.HostIp === '127.0.0.1'));
}

function validarEntornoH03() {
  const runId = variableH03('AGENDA_H03_RUN_ID', process.env.AGENDA_H03_RUN_ID);
  paso = 'Validar AGENDA_H03_RUN_ID';
  assert.match(runId, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  const shortId = runId.slice(0, 8);
  const dbName = variableH03('AGENDA_H03_DB_CONTAINER', process.env.AGENDA_H03_DB_CONTAINER);
  paso = 'Validar nombre de la base aislada H03';
  assert.equal(dbName, `h03-local-${shortId}-db`);
  const apiName = variableH03('AGENDA_H03_API_CONTAINER', process.env.AGENDA_H03_API_CONTAINER);
  paso = 'Validar nombre del gateway H03';
  assert.match(apiName, new RegExp(`^h03-local-${shortId}-[a-z0-9-]+$`));
  assert.notEqual(apiName, dbName);
  const networkName = variableH03('AGENDA_H03_NETWORK', process.env.AGENDA_H03_NETWORK);
  paso = 'Validar nombre de red H03';
  assert.equal(networkName, `h03-local-${shortId}`);

  const apiText = variableH03('AGENDA_H03_API_URL', process.env.AGENDA_H03_API_URL);
  paso = 'Validar URL HTTP local H03';
  const apiUrl = new URL(apiText);
  assert.equal(apiUrl.protocol, 'http:');
  assert.equal(apiUrl.hostname, '127.0.0.1');
  assert.ok(apiUrl.port);
  assert.equal(apiUrl.pathname, '/');
  assert.equal(apiUrl.search, '');
  assert.equal(apiUrl.hash, '');
  assert.equal(apiUrl.username, '');
  assert.equal(apiUrl.password, '');

  const envFile = variableH03('AGENDA_H03_ENV_FILE', process.env.AGENDA_H03_ENV_FILE);
  paso = 'Validar archivo H03 separado de .env.local';
  assert.notEqual(resolve(envFile), localEnvFile);
  assert.ok(existsSync(envFile));
  const config = parseEnv(readFileSync(envFile, 'utf8'));
  paso = 'Validar URL y clave publicable del entorno H03';
  assert.ok(config.EXPO_PUBLIC_SUPABASE_URL);
  assert.equal(new URL(config.EXPO_PUBLIC_SUPABASE_URL).origin, apiUrl.origin);
  const key = config.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  assert.match(key, /^sb_publishable_[A-Za-z0-9_-]+$/);

  paso = 'Inspeccionar red efímera H03';
  const [network] = dockerJson(['network', 'inspect', networkName]);
  assert.ok(network);
  assert.equal(network.Name, networkName);
  assert.equal(network.Driver, 'bridge');
  assert.equal(network.Labels?.[h03ReviewLabel], 'h03');
  assert.equal(network.Labels?.[h03RunLabel], runId);
  const ids = Object.keys(network.Containers ?? {});
  assert.ok(ids.length >= 2);
  const containers = ids.map(id => dockerJson(['inspect', id])[0]);
  assert.ok(containers.every(Boolean));
  containers.forEach(container => validarContenedorH03(container, runId, networkName));

  paso = 'Verificar pertenencia de DB y API al stack H03';
  const database = containers.find(container => containerName(container) === dbName);
  const gateway = containers.find(container => containerName(container) === apiName);
  assert.ok(database);
  assert.ok(gateway);
  const pgData = '/var/lib/postgresql/data';
  paso = 'Verificar PostgreSQL en tmpfs sin puerto publicado';
  assert.ok(database.HostConfig?.Tmpfs?.[pgData]);
  assert.equal(publishedPorts(database).length, 0);
  paso = 'Verificar directorio de datos PostgreSQL en tmpfs';
  const dataDirectory = dockerText(['exec', dbName, 'psql', '-XqAt', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'postgres', '-c', 'show data_directory;']);
  assert.equal(dataDirectory, pgData);
  const dataMountType = dockerText(['exec', dbName, 'sh', '-c', `awk '$2 == "${pgData}" {print $3}' /proc/mounts`]);
  assert.equal(dataMountType, 'tmpfs');
  paso = 'Verificar gateway HTTP solo en 127.0.0.1';
  const gatewayPorts = publishedPorts(gateway);
  assert.ok(gatewayPorts.some(binding => binding.HostPort === apiUrl.port));
  assert.ok(gatewayPorts.every(binding => binding.HostIp === '127.0.0.1'));

  return { api: apiUrl.origin, db: dbName, publicable: key };
}

function clavePublicable() {
  const archivo = process.env.AGENDA_ENV_FILE ?? new URL('../.env.local', import.meta.url);
  const configuracion = existsSync(archivo) ? parseEnv(readFileSync(archivo, 'utf8')) : {};
  const clave = configuracion.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (clave) return clave;

  // La CLI también entrega secretos. Capturar sus dos flujos y no reenviar el resultado.
  const args = ['--no-install', 'supabase', 'status', '-o', 'json'];
  const salida = process.platform === 'win32'
    ? execFileSync('cmd.exe', ['/d', '/c', 'npx', ...args], opciones)
    : execFileSync('npx', args, opciones);
  return JSON.parse(salida).PUBLISHABLE_KEY;
}

export async function ejecutar(tarea, { h03Aislado = false } = {}) {
  try {
    if (h03Aislado) {
      const entorno = validarEntornoH03();
      api = entorno.api;
      db = entorno.db;
      publicable = entorno.publicable;
    } else {
      paso = 'Obtener la clave publicable local (.env.local o Supabase CLI)';
      publicable = clavePublicable();
    }
    assert.match(publicable, /^sb_publishable_[A-Za-z0-9_-]+$/);
    await tarea();
  } catch (error) {
    // No volcar excepciones de procesos, respuestas de Auth ni diffs con datos de cuentas.
    const origen = error.stack?.match(/(?:rest|demo|local|reservas|correo)\.mjs:\d+:\d+/)?.[0];
    console.error('FALLO:', paso, origen ?? '');
    process.exitCode = 1;
  }
}

export function sql(consulta) {
  const anterior = paso;
  paso = `Verificación o preparación local con ${db}`;
  const resultado = execFileSync('docker', [
    'exec', '-i', db, 'psql', '-XqAt', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'postgres',
  ], { ...opciones, input: consulta }).trim();
  paso = anterior;
  return resultado;
}

export function permisos(id, organizador, premium = false) {
  const cambios = `organizador = ${organizador}, premium = ${premium}`;
  assert.equal(sql(`update public.permisos set ${cambios} where id = '${id}' returning id;`), id);
}

export async function solicitud(actor, metodo, ruta, datos) {
  const peticion = `${actor.alias} ${metodo} ${ruta}`;
  paso = peticion;
  const headers = { apikey: publicable };
  if (actor.token) headers.Authorization = `Bearer ${actor.token}`;
  if (datos !== undefined) headers['Content-Type'] = 'application/json';
  if (ruta.startsWith('/rest/') && metodo !== 'GET') headers.Prefer = 'return=representation';
  const respuesta = await fetch(api + ruta, {
    method: metodo, headers, body: JSON.stringify(datos), redirect: 'error', signal: AbortSignal.timeout(15000),
  });
  const texto = await respuesta.text();
  const cuerpo = texto ? JSON.parse(texto) : null;
  const codigo = !respuesta.ok && /^(?:[0-9A-Z]{5}|PGRST\d{3})$/.test(cuerpo?.code)
    ? ` ${cuerpo.code}` : '';
  paso = `${peticion} → HTTP ${respuesta.status}${codigo}`;
  console.log(paso);
  return { estado: respuesta.status, cuerpo };
}

export async function sesion(alias, email, password, alta) {
  const registro = alta !== undefined;
  const ruta = registro ? '/auth/v1/signup' : '/auth/v1/token?grant_type=password';
  const { estado, cuerpo } = await solicitud({ alias }, 'POST', ruta, { email, password, data: alta });
  assert.equal(estado, 200);
  assert.equal(cuerpo.user.email, email);
  assert.match(cuerpo.user.id, /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/);
  assert.ok(cuerpo.access_token);
  return { alias, id: cuerpo.user.id, token: cuerpo.access_token, metadata: cuerpo.user.user_metadata };
}

export async function salir(actor) {
  const respuesta = await solicitud(actor, 'POST', '/auth/v1/logout?scope=local');
  assert.equal(respuesta.estado, 204);
  delete actor.token;
}
