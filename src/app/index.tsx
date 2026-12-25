import { useCallback, useEffect, useState } from 'react';
import { Image, Keyboard, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ActivityCard } from '@/components/ActivityCard';
import { MyAgenda } from '@/components/MyAgenda';
import { freePlaces, useDeadline, useReturnToApp } from '@/components/Participation';
import { PersonalCalendarImport } from '@/components/PersonalCalendarImport';
import { Types } from '@/components/Types';
import { Button, colors, Field, Heading, Message, Page, Request, s } from '@/components/ui';
import { explain } from '@/data/client';
import {
  listEvents, pendingEventCount, readAccount, subscribeToLocalChanges, syncPending,
} from '@/data/events';
import { cancelLocalRemindersForUser, reconcileLocalReminders } from '@/data/local-reminders';
import { readProfile } from '@/data/profile';
import { myAgenda } from '@/data/reservations';
import { signOut, useUserId } from '@/data/session';
import { closeMargin, type Fields } from '@/events/model';
import { useClock, useQuery, useSubmit } from '@/hooks/useRequest';

export default function Agenda() {
  const id = useUserId();
  const router = useRouter();
  const [section, setSection] = useState('Explorar');
  const [filters, setFilters] = useState<'closed' | 'editing' | 'submitted'>('closed');
  const expanded = filters !== 'closed';
  const [text, setText] = useState('');
  const [title, setTitle] = useState('');
  const [type, setType] = useState<Fields['tipo']>(null);
  const [page, setPage] = useState(0);
  const profile = useQuery(useCallback(() => readAccount(id), [id]));
  const pending = useQuery(useCallback(() => pendingEventCount(id), [id]));
  const account = profile.data;
  const ownTab = account?.organizador ? 'Mis eventos' : pending.data ? 'Cambios pendientes' : undefined;
  const requestedOwnSection = section === 'Mis eventos' || section === 'Cambios pendientes';
  const currentSection = requestedOwnSection ? ownTab ?? 'Explorar' : section;
  const own = currentSection === 'Mis eventos' || currentSection === 'Cambios pendientes';
  const personal = currentSection === 'Mi agenda';
  const agenda = useQuery(myAgenda);
  const reminderProfile = useQuery(useCallback(() => readProfile(id), [id]));
  const [reminderNotice, setReminderNotice] = useState<{ userId: string; message: string }>();
  const reminderNoticeText = reminderProfile.error
    ? 'No se pudieron leer tus preferencias para sincronizar los recordatorios.'
    : reminderNotice?.userId === id ? reminderNotice.message : undefined;
  const reloadProfile = profile.reload;
  const reloadPending = pending.reload;
  const reloadAgenda = agenda.reload;
  useReturnToApp(reloadAgenda);
  useEffect(() => subscribeToLocalChanges(id, () => {
    reloadProfile(); reloadPending(); reloadAgenda();
  }), [id, reloadProfile, reloadPending, reloadAgenda]);
  useEffect(() => {
    const preferences = reminderProfile.data?.preferencias;
    if (agenda.pending || agenda.error || agenda.data === undefined || reminderProfile.pending || !preferences) return;
    let active = true;
    void reconcileLocalReminders(id, agenda.data, preferences).then(
      result => {
        if (active) setReminderNotice(result === 'permission-denied'
          ? { userId: id, message: 'El permiso de notificaciones está desactivado; no recibirás recordatorios.' }
          : undefined);
      },
      () => {
        if (active) setReminderNotice({ userId: id, message: 'No se pudieron actualizar los recordatorios locales. Actualiza la agenda e inténtalo de nuevo.' });
      },
    );
    return () => { active = false; };
  }, [id, agenda.data, agenda.error, agenda.pending, reminderProfile.data?.preferencias, reminderProfile.pending]);
  let offers = 0, offerTitle = '', next = Infinity;
  for (const { evento, reserva } of agenda.data ?? []) {
    if (reserva.vence) {
      offers++;
      offerTitle = evento.titulo;
      next = Math.min(next, Date.parse(reserva.vence) - Date.parse(reserva.ahora));
    } else if (personal && reserva.estado === 'espera') {
      next = Math.min(next, Date.parse(reserva.cierre) - Date.parse(reserva.ahora));
    } else if (personal && reserva.estado === 'confirmada' && evento.inicio && evento.fin) {
      const now = Date.parse(reserva.ahora);
      const start = Date.parse(evento.inicio), end = Date.parse(evento.fin);
      if (end > now) next = Math.min(next, (start > now ? start : end) - now);
    }
  }
  useDeadline(next, agenda.reload);
  function refresh() {
    const reload = () => { reloadProfile(); reloadPending(); reloadAgenda(); };
    void syncPending(id).then(reload, reload);
  }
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
      <View style={s.inline}>
        <Button label="Perfil" tone="secondary" onPress={() => router.push('/perfil')} />
        <Button label="Cerrar sesión" tone="plain" onPress={() => out.submit(async () => {
          try {
            await cancelLocalRemindersForUser(id);
          } finally {
            await signOut();
          }
        })} busy={out.pending} />
      </View>
    </View>
    {!!out.error && <Message>{explain(out.error)}</Message>}
    {reminderNoticeText && <Message>{reminderNoticeText}</Message>}
    <Request {...profile}>
      {account && <>
        <View style={styles.switcher}>
          {['Explorar', 'Mi agenda', ...(ownTab ? [ownTab] : [])].map(label => {
            const selected = label === currentSection;
            return <Button key={label} label={label} style={styles.tab} selected={selected}
              tone={selected ? 'primary' : 'secondary'} onPress={() => {
                clear(); setFilters('closed'); setSection(label);
                if (label === 'Mi agenda') agenda.reload();
              }} />;
          })}
        </View>
        {!personal && offers > 0 && <Button takeFocus tone="secondary"
          label={offers === 1 ? `Ver oferta: ${offerTitle}` : `Ver ${offers} ofertas de cupo`}
          onPress={() => { setSection('Mi agenda'); agenda.reload(); }} />}
        <View style={styles.section}>
          <Heading>{personal ? 'Mi agenda' : own ? currentSection : 'Agenda del campus'}</Heading>
          <View style={s.between}>
            {!personal && <Button icon="buscar" label={expanded ? 'Ocultar filtros' : 'Buscar y filtrar'} tone="plain"
              expanded={expanded} takeFocus={!expanded && !offers} onPress={() => setFilters(expanded ? 'closed' : 'editing')} />}
            <Button icon="actualizar" label="Actualizar" takeFocus={personal} onPress={refresh} tone="plain" />
          </View>
        </View>
        {personal ? <>
          <PersonalCalendarImport userId={id} />
          <Request {...agenda}>
            {agenda.data && <MyAgenda items={agenda.data} reload={agenda.reload} />}
          </Request>
        </> : <>
        {expanded && <View style={s.group}>
          <Field label="Buscar por título" value={text} onChangeText={setText} returnKeyType="search"
            onFocus={() => setFilters('editing')} onSubmitEditing={search} />
          <Button label="Buscar" takeFocus={filters === 'submitted'} onPress={search} />
          <Text style={s.label}>Filtrar por tipo</Text>
          <Types value={type} onChange={next => { setPage(0); setType(next); }} />
        </View>}
        {(!!title || !!type) && <Button label="Quitar filtros" onPress={clear} tone="secondary" />}
        <Results userId={id} owner={own ? id : null} allowCreate={!!account.organizador}
          title={title} type={type} page={page} setPage={setPage} />
        </>}
      </>}
    </Request>
  </Page>;
}

function Results({ userId, owner, allowCreate, title, type, page, setPage }: {
  userId: string; owner: string | null; allowCreate: boolean;
  title: string; type: Fields['tipo']; page: number; setPage: (page: number) => void;
}) {
  const router = useRouter();
  const query = useQuery(useCallback(() => listEvents(userId, owner, title, type, page), [userId, owner, title, type, page]));
  useEffect(() => subscribeToLocalChanges(userId, query.reload), [userId, query.reload]);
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
    {owner && allowCreate && <Button icon="crear" label="Crear actividad" onPress={() => router.push('/editor')} />}
    <Request {...query}>
      {query.data && !empty && <View style={s.group}>
        {!query.data.items.length && <View style={s.panel}>
          <Text style={s.heading}>Sin resultados</Text>
          <Text style={s.muted}>{page ? 'Vuelve a la página anterior.' : 'Prueba con otro título o quita los filtros.'}</Text>
        </View>}
        {query.data.items.map(item => <ActivityCard key={item.id} item={item} now={now}
          note={item.estado === 'publicado' && item.inicio && item.cupos_libres !== null
            ? now >= Date.parse(item.inicio) - closeMargin ? 'Inscripciones cerradas' : freePlaces(item.cupos_libres)
            : undefined}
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
  switcher: { flexDirection: 'row', flexWrap: 'wrap', backgroundColor: colors.tint, borderRadius: 18, padding: 4, gap: 4 },
  tab: { flexGrow: 1, flexBasis: 94, paddingHorizontal: 4 },
  section: { gap: 4, marginTop: 4 },
  empty: { alignItems: 'center', gap: 10, paddingTop: 14, paddingBottom: 4 },
  illustration: { width: '64%', height: 'auto', maxWidth: 218, aspectRatio: 210 / 138, resizeMode: 'contain', marginBottom: 10 },
  center: { textAlign: 'center' },
  description: { textAlign: 'center', maxWidth: 322, color: colors.muted },
});
