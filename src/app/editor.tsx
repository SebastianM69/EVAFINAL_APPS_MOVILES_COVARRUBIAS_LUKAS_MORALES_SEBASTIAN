import { useCallback } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Message, Page, Request } from '@/components/ui';
import { EventForm } from '@/components/EventForm';
import { getEvent, readAccount } from '@/data/events';
import { useUserId } from '@/data/session';
import { actions } from '@/events/model';
import { useQuery } from '@/hooks/useRequest';

export default function Editor() {
  const uid = useUserId();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const query = useQuery(useCallback(async () => {
    const [account, item] = await Promise.all([readAccount(uid), id ? getEvent(uid, id) : undefined]);
    return { item, allowed: item ? actions(item, account, Date.now()).edit : account.organizador };
  }, [uid, id]));
  const back = () => router.canGoBack() ? router.back() : router.replace('/');
  if (query.data?.allowed) return <EventForm userId={uid} original={query.data.item} back={back}
    done={eventId => router.dismissTo({ pathname: '/eventos/[id]', params: { id: eventId } })} />;
  return <Page>
    <Button label="Volver" tone="plain" onPress={back} />
    <Request {...query}><Message>No tienes permiso o terminó el plazo para editar esta actividad.</Message></Request>
  </Page>;
}
