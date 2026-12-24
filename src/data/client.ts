import 'react-native-url-polyfill/auto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const configured = !!url && !!key?.startsWith('sb_publishable_');
let instance: SupabaseClient | undefined;

export function client() {
  if (!url || !key || !configured) throw new Error('Falta configurar Supabase local.');
  // H01 no persiste credenciales ni datos de una cuenta en el dispositivo.
  instance ??= createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: true, detectSessionInUrl: false },
  });
  return instance;
}

export class Notice extends Error {}
export class Changed extends Notice {
  constructor() {
    super('No se guardó el cambio. La actividad cambió, dejó de estar disponible o ya no tienes permiso.');
  }
}

export function explain(error: unknown) {
  if (error instanceof Notice) return error.message;
  if (typeof error === 'object' && error && 'code' in error) {
    switch (error.code) {
      case 'invalid_credentials': return 'El correo o la contraseña no coinciden.';
      case 'user_already_exists': return 'Ya existe una cuenta con ese correo. Inicia sesión.';
      case 'otp_expired': return 'El código es incorrecto o venció. Solicita uno nuevo.';
      case 'same_password': return 'Elige una contraseña diferente de la anterior.';
      case 'over_email_send_rate_limit': case 'over_request_rate_limit': return 'Demasiados intentos. Espera antes de reintentar.';
      case 'weak_password': return 'Elige una contraseña más segura.';
      case 'email_address_invalid': return 'Revisa el correo electrónico.';
      case '42501': return 'No tienes permiso para esta operación. Actualiza la agenda.';
      case '23514': case 'P0001':
        if ('details' in error && error.details === 'aforo_ocupado') {
          return 'El aforo no puede ser menor que la suma de inscripciones confirmadas y ofertas vigentes.';
        }
        return 'Revisa los datos, el plazo de edición y el estado de la actividad.';
      case '22023': return 'La solicitud no coincide con la operación anterior. Actualiza la ficha.';
      case 'PGRST301': case 'PGRST303': return 'Sesión vencida. Cierra sesión y vuelve a entrar.';
    }
  }
  return 'No se pudo confirmar la operación. Revisa tu conexión e inténtalo de nuevo.';
}
