import { createContext, useContext } from 'react';
import { createClient } from '@supabase/supabase-js';
import { client, Notice } from './client';

export const SessionId = createContext<string | null>(null);
export function useUserId() {
  const id = useContext(SessionId);
  if (!id) throw new Error('Esta pantalla requiere una sesión.');
  return id;
}

export async function signOut() {
  const { error } = await client().auth.signOut({ scope: 'local' });
  if (error) throw error;
}

export async function changePassword(email: string, token: string, password: string) {
  // Verificar un OTP crea una sesión: mantenerla fuera de la navegación principal.
  const { auth } = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL!, process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'recuperacion' },
  });
  const { error } = await auth.verifyOtp({ email, token, type: 'recovery' });
  if (error) throw error;
  try {
    const result = await auth.updateUser({ password });
    if (result.error) throw new Notice('No se cambió la contraseña. Solicita otro código y elige una contraseña diferente.');
  } finally {
    await auth.signOut({ scope: 'local' });
  }
}
