import { useCallback, useState } from 'react';
import { Keyboard, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ActivityCard } from '@/components/ActivityCard';
import { Types } from '@/components/Types';
import { Button, Field, Heading, Message, Page, Request, s } from '@/components/ui';
import { explain } from '@/data/client';
import { listEvents, readAccount } from '@/data/events';
import { signOut, useUserId } from '@/data/session';
import { type Fields } from '@/events/model';
import { useClock, useQuery, useSubmit } from '@/hooks/useRequest';

export default function Agenda() {
  const id = useUserId();
  const router = useRouter();
  const [mine, setMine] = useState(false);
  const [filters, setFilters] = useState(false);
  const [text, setText] = useState('');
  const [title, setTitle] = useState('');
  const [type, setType] = useState<Fields['tipo']>(null);
  const [page, setPage] = useState(0);
  const profile = useQuery(useCallback(() => readAccount(id), [id]));
  const account = profile.data;
  const own = !!account?.organizador && mine;
  const out = useSubmit();
  function clear() {
    setText(''); setTitle(''); setType(null); setPage(0);
  }
  function search() {
    Keyboard.dismiss();
    setPage(0); setTitle(text.trim());
  }
  return <Page>
    <View style={s.between}>
      <View style={{ flexShrink: 1 }}>
        <Text style={s.tag}>{account?.organizador ? 'Organizador' : account ? 'Estudiante' : 'Mi cuenta'}</Text>
        <Text style={s.label}>{account?.nombre}</Text>
      </View>
      <Button label="Cerrar sesión" tone="plain" onPress={() => out.submit(signOut)} busy={out.pending} />
    </View>
    {!!out.error && <Message>{explain(out.error)}</Message>}
    <Request {...profile}>
      {account && <>
        {account.organizador && <View style={s.inline}>
          <Button selected={!own} label="Explorar" tone={own ? 'secondary' : 'primary'} onPress={() => { clear(); setMine(false); }} />
          <Button selected={own} label="Mis eventos" tone={own ? 'primary' : 'secondary'} onPress={() => { clear(); setMine(true); }} />
        </View>}
        <Heading>{own ? 'Mis eventos' : 'Agenda del campus'}</Heading>
        {own && <Button label="Crear actividad" onPress={() => router.push('/editor')} />}
        <View style={s.between}>
          <Button label={filters ? 'Ocultar filtros' : 'Buscar y filtrar'} tone="plain" onPress={() => setFilters(!filters)} />
          <Button label="Actualizar" onPress={profile.reload} tone="plain" />
        </View>
        {filters && <View style={s.group}>
          <Field label="Buscar por título" value={text} onChangeText={setText} returnKeyType="search" onSubmitEditing={search} />
          <Button label="Buscar" onPress={search} />
          <Text style={s.label}>Filtrar por tipo</Text>
          <Types value={type} onChange={next => { setPage(0); setType(next); }} />
        </View>}
        {(!!title || !!type) && <Button label="Quitar filtros" onPress={clear} tone="secondary" />}
        <Results owner={own ? id : null} title={title} type={type} page={page} setPage={setPage} />
      </>}
    </Request>
  </Page>;
}

function Results({ owner, title, type, page, setPage }: {
  owner: string | null; title: string; type: Fields['tipo']; page: number; setPage: (page: number) => void;
}) {
  const router = useRouter();
  const query = useQuery(useCallback(() => listEvents(owner, title, type, page), [owner, title, type, page]));
  const now = useClock(query.data?.items);
  return <Request {...query}>
    {query.data && <View style={s.group}>
      {!query.data.items.length && <View style={s.panel}>
        <Text style={s.heading}>{type || title || page ? 'Sin resultados' : owner ? 'Aún no tienes eventos' : 'No hay actividades próximas'}</Text>
        <Text style={s.muted}>{type || title || page ? 'Cambia la búsqueda o vuelve a la página anterior.' :
          owner ? 'Crea tu primer taller. Puedes empezar solo con el título.' : 'Actualiza la agenda para consultar las nuevas publicaciones.'}</Text>
      </View>}
      {query.data.items.map(item => <ActivityCard key={item.id} item={item} now={now}
        onPress={() => router.push({ pathname: '/eventos/[id]', params: { id: item.id } })} />)}
      <View style={s.between}>
        {page > 0 && <Button label="Anterior" tone="secondary" onPress={() => setPage(page - 1)} />}
        {query.data.more && <Button label="Siguiente" tone="secondary" onPress={() => setPage(page + 1)} />}
      </View>
    </View>}
  </Request>;
}
