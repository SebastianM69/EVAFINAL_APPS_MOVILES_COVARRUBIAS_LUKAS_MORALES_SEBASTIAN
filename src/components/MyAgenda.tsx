import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { type AgendaItem } from '@/data/reservations';
import { ActivityCard } from './ActivityCard';
import { Participation, personalStatus } from './Participation';
import { Button, colors, s } from './ui';

export function MyAgenda({ items, reload }: { items: AgendaItem[]; reload: () => void }) {
  const router = useRouter();
  if (!items.length) return <View style={s.panel}>
    <Text style={s.heading}>Aún no tienes inscripciones</Text>
    <Text style={s.body}>En Explorar puedes elegir una actividad y pedir un cupo o sumarte a la lista de espera.</Text>
  </View>;
  const offers: AgendaItem[] = [], upcoming: AgendaItem[] = [], history: AgendaItem[] = [];
  for (const item of items) {
    const { evento, reserva } = item;
    if (reserva.estado === 'oferta') offers.push(item);
    else if ((reserva.estado === 'confirmada' || reserva.estado === 'espera') && evento.fin &&
        Date.parse(evento.fin) > Date.parse(reserva.ahora)) upcoming.push(item);
    else history.push(item);
  }
  offers.sort((a, b) => Date.parse(a.reserva.vence!) - Date.parse(b.reserva.vence!));
  const byDate = (a: AgendaItem, b: AgendaItem) => Date.parse(a.evento.inicio!) - Date.parse(b.evento.inicio!);
  function card({ evento, reserva }: AgendaItem) {
    const offer = reserva.estado === 'oferta';
    const open = () => router.push({ pathname: '/eventos/[id]', params: { id: evento.id } });
    const activity = <ActivityCard item={evento} now={Date.parse(reserva.ahora)} onPress={open}
      note={offer ? undefined : personalStatus(reserva)} />;
    if (!offer) return <View key={evento.id} style={{ gap: 4 }}>
      {activity}
      {reserva.estado === 'confirmada' && evento.estado === 'publicado' && evento.fin &&
        Date.parse(evento.fin) > Date.parse(reserva.ahora) && <Button label="Ver mi QR" accessibilityLabel={`Ver mi QR de ${evento.titulo}`} tone="secondary"
          onPress={() => router.push({ pathname: '/qr/[id]', params: { id: evento.id } })} />}
      {evento.motivo_cancelacion && <Text style={s.muted}>Motivo: {evento.motivo_cancelacion}</Text>}
    </View>;
    return <View key={evento.id} style={[s.panel, { borderColor: colors.teal, borderWidth: 2 }]}>
      {activity}
      <Participation reservation={reserva} changed={reload} />
    </View>;
  }
  return <View style={s.group}>
    {offers.map(card)}
    {upcoming.length > 0 && <Text accessibilityRole="header" style={s.tag}>Próximas y en curso</Text>}
    {upcoming.sort(byDate).map(card)}
    {history.length > 0 && <Text accessibilityRole="header" style={s.tag}>Historial y cancelaciones</Text>}
    {history.sort((a, b) => byDate(b, a)).map(card)}
  </View>;
}
