import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

const api = 'http://127.0.0.1:54321';
const db = process.env.AGENDA_DB_CONTAINER ?? 'supabase_db_agenda-universitaria-h01';
assert.match(db, /^(?:supabase_db_agenda-universitaria-h01|h02-local-[0-9a-f]{8}-db)$/);
const opciones = { cwd: new URL('../', import.meta.url), encoding: 'utf8', stdio: 'pipe' };
let publicable;
let paso;

function clavePublicable() {
  const archivo = new URL('../.env.local', import.meta.url);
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

export async function ejecutar(tarea) {
  try {
    paso = 'Obtener la clave publicable local (.env.local o Supabase CLI)';
    publicable = clavePublicable();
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
