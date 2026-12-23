import assert from 'node:assert/strict';
import { ejecutar, permisos, salir, sesion, solicitud, sql } from './local.mjs';

const password = process.env.AGENDA_DEMO_PASSWORD;
delete process.env.AGENDA_DEMO_PASSWORD;

const cuentas = [
  ['organizador', 'Lukas Covarrubias', true],
  ['organizador2', 'Sebastian Morales', true],
  ['estudiante', 'Emilia Rojas', false],
];

async function preparar() {
  for (const [alias, nombre, organizador] of cuentas) {
    const email = `${alias}@agendauniversitaria.com`;
    const existente = sql(`select id from auth.users where email = '${email}';`);
    // Nunca restablecer la contraseña ni adoptar una cuenta preexistente sin autenticarla.
    const alta = { nombre, demo: 'agenda-universitaria-h01' };
    const actor = await sesion(alias, email, password, existente ? undefined : alta);
    try {
      if (existente) assert.equal(actor.id, existente);
      assert.equal(actor.metadata.demo, alta.demo);
      permisos(actor.id, organizador);
      const { estado, cuerpo } = await solicitud(actor, 'GET', '/rest/v1/permisos');
      assert.equal(estado, 200);
      assert.deepEqual(cuerpo, [{ id: actor.id, organizador, premium: false }]);
    } finally {
      await salir(actor);
    }
    console.log(`OK ${alias}: ${existente ? 'verificación' : 'alta'} y permisos`);
  }
}

if (password) {
  await ejecutar(preparar);
} else {
  console.error('Define AGENDA_DEMO_PASSWORD en el entorno para crear o reutilizar las cuentas locales.');
  process.exitCode = 1;
}
