import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Summary } from '@/components/ActivityCard';
import { EventPlaces, useReturnToApp } from '@/components/Participation';
import { UniversityCalendarButton } from '@/components/UniversityCalendarButton';
import { PlaceInsights } from '@/components/PlaceInsights';
import { EventShareButton } from '@/components/EventShareButton';
import { Button, colors, Field, focusAccessibility, Message, Page, Request, s, Status, type FocusTarget } from '@/components/ui';
import { explain } from '@/data/client';
import {
  getEvent, readAccount, removeDraft, subscribeToLocalChanges, syncPending, updateEvent, type LocalDetail,
} from '@/data/events';
import { useUserId } from '@/data/session';
import { actions, closeMargin, formatTime, status, type Account } from '@/events/model';
import { useClock, useQuery, useSubmit } from '@/hooks/useRequest';

export default function DetailRoute() {
  const uid = useUserId();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const query = useQuery(useCallback(() => Promise.all([getEvent(uid, id), readAccount(uid)]), [id, uid]));
  const refresh = useCallback(() => {
    void syncPending(uid).then(query.reload, query.reload);
  }, [uid, query.reload]);
  useEffect(() => subscribeToLocalChanges(uid, query.reload), [uid, query.reload]);
  useReturnToApp(refresh);
  return <Page>
    <Button label="Volver a la agenda" tone="plain" onPress={() => router.dismissTo('/')} />
    <Request {...query}>
      {query.data && <EventDetail item={query.data[0]} account={query.data[1]} reload={refresh} />}
    </Request>
  </Page>;
}

export function EventDetail({ item, account, reload }: { item: LocalDetail; account: Account; reload: () => void }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState('');
  const confirmHeadingRef = useRef<FocusTarget>(null);
  const confirmTriggerRef = useRef<FocusTarget>(null);
  const pendingConfirmFocus = useRef<'confirmation' | 'trigger' | undefined>(undefined);
  const [missing, setMissing] = useState(false);
  const request = useSubmit();
  useEffect(() => {
    const target = pendingConfirmFocus.current === 'confirmation' ? confirmHeadingRef.current
      : pendingConfirmFocus.current === 'trigger' ? confirmTriggerRef.current : undefined;
    pendingConfirmFocus.current = undefined;
    focusAccessibility(target);
  }, [confirming]);
  const now = useClock(useMemo(() => [item], [item]));
  const allowed = actions(item, account, now);
  const titular = account.organizador && item.organizador_id === account.id;
  const control = titular && item.estado === 'publicado' && !!item.inicio && !!item.fin &&
    now >= Date.parse(item.inicio) - closeMargin && now < Date.parse(item.fin);
  function confirm() {
    if (allowed.cancel && !reason.trim()) { setMissing(true); return; }
    void request.submit(async () => {
      if (allowed.remove) {
        await removeDraft(item);
        router.dismissTo('/');
      } else if (allowed.cancel) {
        await updateEvent(item, { estado: 'cancelado', motivo_cancelacion: reason.trim() });
        reload();
      }
    });
  }
  return <>
    {item.syncStatus === 'pending' && <Status>
      Tu edición está guardada en este dispositivo. El servidor aún no confirma el cambio.
    </Status>}
    {item.syncStatus === 'conflict' && <View style={s.panel}>
      <Text style={s.heading}>Conflicto por resolver</Text>
      <Message>{item.conflictReason === 'permission'
        ? 'El servidor rechazó esta operación por permisos o sesión. La edición local se conserva.'
        : 'La actividad cambió o dejó de estar disponible. La edición local se conserva.'}</Message>
      {item.serverSnapshot && <>
        <Text style={s.label}>Versión actual del servidor</Text>
        <Summary item={item.serverSnapshot} />
      </>}
    </View>}
    <Status style={[s.tag, item.estado === 'cancelado' && { color: colors.red }]}>
      {item.estado === 'publicado' ? 'Publicado · ' : ''}{status(item, now)}
    </Status>
    <Summary item={item}>
      {item.estado === 'publicado' ? <EventPlaces id={item.id} owner={titular} refresh={reload} /> : null}
    </Summary>
    <EventShareButton item={item} />
    {item.inicio && item.fin && <UniversityCalendarButton userId={account.id} item={item} />}
    <PlaceInsights userId={account.id} item={item} />
    {item.motivo_cancelacion && <View style={s.panel}>
      <Text style={s.label}>Motivo de cancelación</Text><Text style={s.body}>{item.motivo_cancelacion}</Text>
    </View>}
    <View style={{ gap: 4 }}>
      <Text style={s.body}>Organiza: {item.nombre_organizador}</Text>
      <Text style={s.muted}>Actualizado el {formatTime(item.actualizado_en)} · Versión {item.version}</Text>
    </View>
    {control && !confirming && <Button label="Tomar asistencia"
      onPress={() => router.push({ pathname: '/asistencia/[id]', params: { id: item.id } })} />}
    {allowed.edit && !confirming && <Button label={allowed.remove ? 'Editar o publicar' : 'Editar actividad'}
      onPress={() => router.push({ pathname: '/editor', params: { id: item.id } })} />}
    {(allowed.remove || allowed.cancel) && (confirming ? <View style={s.panel}>
      <Text ref={confirmHeadingRef} style={s.heading} accessibilityRole="header">{allowed.remove ? '¿Eliminar el borrador?' : '¿Cancelar la actividad?'}</Text>
      <Text style={s.muted}>{allowed.remove ? 'Esta acción es definitiva.' : 'Se retirará del catálogo y conservarás la ficha.'}</Text>
      {allowed.cancel && <Field label="Motivo de cancelación" multiline value={reason} editable={!request.pending}
        onChangeText={text => { setReason(text); setMissing(false); }} error={missing ? 'Escribe el motivo de la cancelación.' : undefined} />}
      <Button label={allowed.remove ? 'Confirmar eliminación' : 'Confirmar cancelación'} tone="danger" busy={request.pending} onPress={confirm} />
      <Button label="Volver sin cambios" tone="secondary" disabled={request.pending} onPress={() => {
        pendingConfirmFocus.current = 'trigger'; setConfirming(false); request.clear();
      }} />
    </View> : <Button ref={confirmTriggerRef} tone="danger" label={allowed.remove ? 'Eliminar borrador' : 'Cancelar actividad'} onPress={() => {
      pendingConfirmFocus.current = 'confirmation'; setConfirming(true);
    }} />)}
    {!!request.error && <Message>{explain(request.error)}</Message>}
    <Button label="Actualizar ficha" tone="plain" onPress={reload} disabled={request.pending} />
  </>;
}
