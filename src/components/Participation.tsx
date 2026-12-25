import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Text, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { useIsFocused } from 'expo-router';
import { explain } from '@/data/client';
import { availability, participate, type Action, type Reservation } from '@/data/reservations';
import { formatTime } from '@/events/model';
import { useQuery, useSubmit } from '@/hooks/useRequest';
import { Button, colors, focusAccessibility, Message, Request, s, Status, type FocusTarget } from './ui';

const labels = {
  sin_inscripcion: '', confirmada: 'Inscripción confirmada', espera: 'En lista de espera', oferta: 'Tienes un cupo disponible',
  retirada: 'Te retiraste', rechazada: 'Rechazaste la oferta', vencida: 'La oferta venció',
  cerrada: 'Las inscripciones cerraron sin un cupo confirmado', cancelada: 'Actividad cancelada',
};

export function personalStatus(r: Reservation) {
  return r.posicion ? `En espera · Lugar ${r.posicion} en la fila` : labels[r.estado];
}

export function freePlaces(count: number) {
  if (!count) return 'Sin cupos';
  return count === 1 ? '1 cupo disponible' : `${count} cupos disponibles`;
}

export function useReturnToApp(reload: () => void) {
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) return;
    const listener = AppState.addEventListener('change', next => { if (next === 'active') reload(); });
    return () => listener.remove();
  }, [focused, reload]);
}

// Solo medimos la duración indicada por el servidor. Cambiar la hora local no amplía el plazo.
export function useDeadline(duration: number, reload: () => void) {
  useEffect(() => {
    if (!Number.isFinite(duration) || duration <= 0) return;
    const timer = setTimeout(reload, Math.min(duration, 2_147_483_647));
    return () => clearTimeout(timer);
  }, [duration, reload]);
}

function Countdown({ end, server }: { end: string; server: string }) {
  const [limit] = useState(() => performance.now() + Date.parse(end) - Date.parse(server));
  const [remaining, setRemaining] = useState(() => limit - performance.now());
  const minutes = Math.floor(remaining / 60_000);
  useEffect(() => {
    // No interrumpir la lectura cada segundo. La consulta al vencer conserva su propio temporizador.
    if (minutes < 1) return;
    const timer = setTimeout(() => setRemaining(limit - performance.now()), remaining % 60_000 + 1);
    return () => clearTimeout(timer);
  }, [limit, minutes, remaining]);
  return <View style={{ borderLeftWidth: 4, borderColor: colors.teal, paddingLeft: 12, gap: 5 }}>
    <Text style={s.label}>Acepta antes del {formatTime(end)}:{end.slice(17, 19)}</Text>
    <Text style={s.muted}>Hora de Santiago</Text>
    <Text style={[s.heading, { color: colors.teal, fontVariant: ['tabular-nums'] }]}>
      {minutes < 1 ? 'Queda menos de 1 min' : minutes === 1 ? 'Queda 1 min' : `Quedan ${minutes} min`}
    </Text>
  </View>;
}

export function Participation({ reservation: r, changed }: { reservation: Reservation; changed: (next: Reservation) => void }) {
  const request = useSubmit();
  const [confirm, setConfirm] = useState<'retirar' | 'rechazar'>();
  const confirmationRef = useRef<FocusTarget>(null);
  const triggerRef = useRef<FocusTarget>(null);
  const retryRef = useRef<FocusTarget>(null);
  const pendingFocus = useRef<'confirmation' | 'trigger' | 'retry' | undefined>(undefined);
  const retry = useRef<{ action: Action; id: string } | null>(null);
  useEffect(() => {
    const target = pendingFocus.current === 'confirmation' ? confirmationRef.current
      : pendingFocus.current === 'trigger' ? triggerRef.current
        : pendingFocus.current === 'retry' && request.error ? retryRef.current : undefined;
    if (!target) return;
    pendingFocus.current = undefined;
    focusAccessibility(target);
  }, [confirm, request.error]);
  function retryLast() {
    if (retry.current) act(retry.current.action);
  }
  function act(action: Action) {
    pendingFocus.current = 'retry';
    void request.submit(async () => {
      const id = retry.current?.action === action ? retry.current.id : randomUUID();
      retry.current = { action, id };
      const next = await participate(r, action, id);
      retry.current = null;
      pendingFocus.current = undefined;
      setConfirm(undefined);
      changed(next);
    });
  }
  const closed = r.estado === 'cancelada' || Date.parse(r.ahora) >= Date.parse(r.cierre);
  const waiting = r.estado === 'espera';
  const leave = waiting ? 'Salir de la lista' : 'Retirarme';
  const offer = r.estado === 'oferta';
  const label = personalStatus(r);
  return <View style={s.group}>
    {!!label && <Status style={s.heading}>{label}</Status>}
    {r.resultado === 'sin_cupos' && r.estado === 'sin_inscripcion' && <Status>Se ocupó el último cupo. Puedes unirte a la lista de espera.</Status>}
    {r.resultado === 'oferta_invalida' && offer && <Message>La oferta anterior ya no está disponible. Revisa el nuevo plazo.</Message>}
    {offer && r.vence && <Countdown key={r.ahora} end={r.vence} server={r.ahora} />}
    {!offer && !closed && <Text style={s.muted}>Inscripciones hasta el {formatTime(r.cierre)} · Santiago</Text>}
    {closed && r.estado !== 'cancelada' && r.estado !== 'cerrada' && <Text style={s.muted}>Inscripciones cerradas</Text>}
    {!!request.error && <Message>{explain(request.error)}</Message>}
    {!closed && (request.error ? <Button ref={retryRef} label="Reintentar" onPress={retryLast} />
      : confirm ? <>
        <Text ref={confirmationRef} style={s.label} accessibilityRole="header">{confirm === 'rechazar' ? '¿Rechazar el cupo?' : waiting ? '¿Dejar tu lugar en la fila?' : '¿Liberar tu cupo?'}</Text>
        <Button label={confirm === 'rechazar' ? 'Confirmar rechazo' : 'Confirmar retiro'} tone="danger" busy={request.pending} onPress={() => act(confirm)} />
        <Button label="Volver sin cambios" tone="secondary" disabled={request.pending} onPress={() => {
          pendingFocus.current = 'trigger'; setConfirm(undefined);
        }} />
      </> : offer ? <>
        <Button label="Aceptar cupo" busy={request.pending} onPress={() => act('aceptar')} />
        <Button ref={triggerRef} label="Rechazar oferta" tone="plain" disabled={request.pending} onPress={() => {
          pendingFocus.current = 'confirmation'; setConfirm('rechazar');
        }} />
      </> : waiting || r.estado === 'confirmada' ? <Button ref={triggerRef} label={leave} tone="secondary" onPress={() => {
        pendingFocus.current = 'confirmation'; setConfirm('retirar');
      }} />
        : <Button label={r.libres ? 'Inscribirme' : 'Unirme a la lista de espera'} busy={request.pending}
          onPress={() => act(r.libres ? 'inscribir' : 'esperar')} />)}
  </View>;
}

export function EventPlaces({ id, owner, refresh }: { id: string; owner: boolean; refresh: () => void }) {
  const query = useQuery(useCallback(() => availability(id), [id]));
  const [change, setChange] = useState<Reservation>();
  const r = change ?? query.data;
  useDeadline(r ? Date.parse(r.vence ?? r.cierre) - Date.parse(r.ahora) : Infinity, refresh);
  return <Request {...query}>
    {r && <View style={[s.group, { backgroundColor: colors.paper, borderRadius: 14, padding: 14 }]}>
      <Text style={s.label}>{Date.parse(r.ahora) < Date.parse(r.cierre) ? `${freePlaces(r.libres)} · ` : ''}Aforo: {r.aforo}</Text>
      {owner ? <Text style={s.muted}>Organizas esta actividad.</Text>
        : <Participation reservation={r} changed={next => next.estado === 'cancelada' ? refresh() : setChange(next)} />}
    </View>}
  </Request>;
}
