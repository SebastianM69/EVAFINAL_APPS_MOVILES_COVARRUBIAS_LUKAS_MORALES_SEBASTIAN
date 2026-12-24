import { useCallback } from 'react';
import { Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AttendanceCredential } from '@/components/AttendanceControl';
import { Button, Heading, Page, Request, s } from '@/components/ui';
import { getEvent } from '@/data/events';
import { useQuery } from '@/hooks/useRequest';

export default function PersonalQrRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const query = useQuery(useCallback(() => getEvent(id), [id]));
  return <Page>
    <Button label="Volver a Mi agenda" tone="plain" onPress={() => router.dismissTo('/')} />
    <Request {...query}>
      {query.data && <>
        <Heading>Mi código QR</Heading>
        <Text style={s.muted}>{query.data.titulo}</Text>
        <AttendanceCredential eventId={id} />
      </>}
    </Request>
  </Page>;
}
