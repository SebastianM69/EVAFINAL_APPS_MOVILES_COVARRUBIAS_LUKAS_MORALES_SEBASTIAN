import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useIsFocused } from 'expo-router';
import { AppState } from 'react-native';
import { closeMargin, type Activity } from '@/events/model';

// Descarta una respuesta de otra ruta, consulta o sesión aunque llegue más tarde.
export function useQuery<T>(load: () => Promise<T>) {
  const focused = useIsFocused();
  const [revision, reload] = useReducer((n: number) => n + 1, 0);
  const request = useMemo(() => ({ load, focused, revision }), [load, focused, revision]);
  const [result, setResult] = useState<{ request: typeof request; data?: T; error?: unknown }>();
  useEffect(() => {
    if (!request.focused) return;
    let active = true;
    request.load().then(
      data => { if (active) setResult({ request, data }); },
      error => { if (active) setResult({ request, error }); },
    );
    return () => { active = false; };
  }, [request]);
  // El nuevo intento ya está pendiente al renderizar, incluso si la respuesta es inmediata.
  const current = result?.request === request ? result : undefined;
  return { pending: !current, data: current?.data, error: current?.error, reload };
}

export function useSubmit() {
  const active = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>();
  async function submit(action: () => Promise<void>) {
    if (active.current) return;
    active.current = true;
    setPending(true);
    setError(undefined);
    try {
      await action();
    } catch (cause) {
      setError(cause);
    } finally {
      active.current = false;
      setPending(false);
    }
  }
  return { pending, error, submit, clear: () => setError(undefined) };
}

export function useClock(items: readonly Activity[] | undefined) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!items?.length) return;
    const refresh = () => setNow(Date.now());
    const listener = AppState.addEventListener('change', state => { if (state === 'active') refresh(); });
    // Recalcular solo al cruzar un límite, no redibujar la ficha cada segundo.
    let next = Infinity;
    for (const item of items) {
      if (item.estado !== 'publicado' || !item.inicio || !item.fin) continue;
      const start = Date.parse(item.inicio);
      for (const boundary of [start - closeMargin, start, Date.parse(item.fin)]) {
        if (boundary > now) next = Math.min(next, boundary);
      }
    }
    const timer = next < Infinity ? setTimeout(refresh, Math.min(next - Date.now(), 2_147_483_647)) : undefined;
    return () => { clearTimeout(timer); listener.remove(); };
  }, [items, now]);
  return now;
}
