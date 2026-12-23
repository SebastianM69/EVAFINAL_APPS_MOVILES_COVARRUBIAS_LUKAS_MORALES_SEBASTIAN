import { useCallback, useState } from 'react';
import { Image, Keyboard, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ActivityCard } from '@/components/ActivityCard';
import { Types } from '@/components/Types';
import { Button, colors, Field, Heading, Message, Page, Request, s } from '@/components/ui';
import { explain } from '@/data/client';
import { listEvents, readAccount } from '@/data/events';
import { signOut, useUserId } from '@/data/session';
import { type Fields } from '@/events/model';
import { useClock, useQuery, useSubmit } from '@/hooks/useRequest';

export default function Agenda() {
  const id = useUserId();
  const [mine, setMine] = useState(false);
  const [filters, setFilters] = useState<'closed' | 'editing' | 'submitted'>('closed');
  const expanded = filters !== 'closed';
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
    setFilters('submitted');
    setPage(0); setTitle(text.trim());
  }
  return <Page>
    <View style={s.between}>
      <View style={styles.profile}>
        <Image accessible={false} source={require('../assets/marca.png')} style={styles.logo} />
        <View style={styles.identity}>
          <Text style={s.tag}>{account?.organizador ? 'Organizador' : account ? 'Estudiante' : 'Mi cuenta'}</Text>
          <Text style={[s.label, styles.name]}>{account?.nombre}</Text>
        </View>
      </View>
      <Button label="Cerrar sesión" tone="plain" onPress={() => out.submit(signOut)} busy={out.pending} />
    </View>
    {!!out.error && <Message>{explain(out.error)}</Message>}
    <Request {...profile}>
      {account && <>
        {account.organizador && <View style={styles.switcher}>
          <View style={styles.tab}>
            <Button selected={!own} label="Explorar" tone={own ? 'secondary' : 'primary'} onPress={() => { clear(); setMine(false); }} />
          </View>
          <View style={styles.tab}>
            <Button selected={own} label="Mis eventos" tone={own ? 'primary' : 'secondary'} onPress={() => { clear(); setMine(true); }} />
          </View>
        </View>}
        <View style={styles.section}>
          <Heading>{own ? 'Mis eventos' : 'Agenda del campus'}</Heading>
          <View style={s.between}>
            <Button icon="buscar" label={expanded ? 'Ocultar filtros' : 'Buscar y filtrar'} tone="plain"
              takeFocus={!expanded} onPress={() => setFilters(expanded ? 'closed' : 'editing')} />
            <Button icon="actualizar" label="Actualizar" onPress={profile.reload} tone="plain" />
          </View>
        </View>
        {expanded && <View style={s.group}>
          <Field label="Buscar por título" value={text} onChangeText={setText} returnKeyType="search"
            onFocus={() => setFilters('editing')} onSubmitEditing={search} />
          <Button label="Buscar" takeFocus={filters === 'submitted'} onPress={search} />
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
  const empty = query.data?.items.length === 0 && !type && !title && page === 0;
  return <>
    {empty && <View style={styles.empty}>
      <Image accessible={false} source={owner ? require('../assets/borrador.png') : require('../assets/agenda.png')}
        style={styles.illustration} />
      <Text style={[s.heading, styles.center]}>{owner ? 'Aún no tienes eventos' : 'No hay actividades próximas'}</Text>
      <Text style={[s.body, styles.description]}>{owner
        ? 'Empieza con un título y guarda tu borrador. Podrás añadir los detalles antes de publicar.'
        : 'Aquí verás los talleres y charlas del campus en cuanto se publiquen.'}</Text>
    </View>}
    {owner && <Button icon="crear" label="Crear actividad" onPress={() => router.push('/editor')} />}
    <Request {...query}>
      {query.data && !empty && <View style={s.group}>
        {!query.data.items.length && <View style={s.panel}>
          <Text style={s.heading}>Sin resultados</Text>
          <Text style={s.muted}>{page ? 'Vuelve a la página anterior.' : 'Prueba con otro título o quita los filtros.'}</Text>
        </View>}
        {query.data.items.map(item => <ActivityCard key={item.id} item={item} now={now}
          onPress={() => router.push({ pathname: '/eventos/[id]', params: { id: item.id } })} />)}
        {(page > 0 || query.data.more) && <View style={s.between}>
          {page > 0 && <Button label="Anterior" tone="secondary" onPress={() => setPage(page - 1)} />}
          {query.data.more && <Button label="Siguiente" tone="secondary" onPress={() => setPage(page + 1)} />}
        </View>}
      </View>}
    </Request>
  </>;
}

const styles = StyleSheet.create({
  profile: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  logo: { width: 44, height: 44 },
  identity: { flexShrink: 1, gap: 2 },
  name: { fontSize: 18 },
  switcher: { flexDirection: 'row', backgroundColor: colors.tint, borderRadius: 18, padding: 4, gap: 4 },
  tab: { flex: 1 },
  section: { gap: 4, marginTop: 4 },
  empty: { alignItems: 'center', gap: 10, paddingTop: 14, paddingBottom: 4 },
  illustration: { width: '64%', height: 'auto', maxWidth: 218, aspectRatio: 210 / 138, resizeMode: 'contain', marginBottom: 10 },
  center: { textAlign: 'center' },
  description: { textAlign: 'center', maxWidth: 322, color: colors.muted },
});
