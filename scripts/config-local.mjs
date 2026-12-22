import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

// El estado completo también incluye secretos: nunca imprimirlo ni copiarlo a Expo.
const status = JSON.parse(execFileSync(process.execPath,
  ['node_modules/supabase/dist/supabase.js', 'status', '-o', 'json'],
  { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }));
const { PUBLISHABLE_KEY: key, API_URL: url } = status;
if (url !== 'http://127.0.0.1:54321' || !key?.startsWith('sb_publishable_')) {
  throw new Error('Se requiere la API local y su clave publicable.');
}
writeFileSync('.env.local', 'EXPO_PUBLIC_SUPABASE_URL=' + url +
  '\nEXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=' + key + '\n', { flag: 'wx', mode: 0o600 });
console.log('Configuración local creada sin credenciales administrativas.');
