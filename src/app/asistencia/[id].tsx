import { useCallback } from 'react';
import { Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AttendanceControl } from '@/components/AttendanceControl';
import { Button, Heading, Page, Request, s } from '@/components/ui';
import { getEvent, readAccount } from '@/data/events';
import { useUserId } from '@/data/session';
import { useQuery } from '@/hooks/useRequest';

export default function AttendanceRoute() {
  const accountId = useUserId();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const load = useCallback(async () => {
    const [item, account] = await Promise.all([getEvent(accountId, id), readAccount(accountId)]);
    return { item, allowed: account.organizador && item.organizador_id === accountId };
  }, [accountId, id]);
  const query = useQuery(load);
  return <Page>
    <Button label="Volver a la actividad" tone="plain" onPress={() => router.dismissTo({ pathname: '/eventos/[id]', params: { id } })} />
    <Request {...query}>
      {query.data?.allowed ? <>
        <Heading>Asistencia</Heading>
        <Text style={s.muted}>{query.data.item.titulo} · {query.data.item.lugar}</Text>
        <AttendanceControl eventId={id} />
      </> : <Text style={s.body}>Solo la persona organizadora habilitada puede registrar asistencia.</Text>}
    </Request>
  </Page>;
}
