import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { formatTime, status, types, type Fields } from '@/events/model';
import type { OfflineActivity } from '@/data/offline-types';
import { colors, display, s } from './ui';

const month = new Intl.DateTimeFormat('es-CL', { timeZone: 'America/Santiago', month: 'short' });

export function ActivityCard({ item, onPress, now, note }: { item: OfflineActivity; onPress: () => void; now: number; note?: string }) {
  const [focused, setFocused] = useState(false);
  const { fontScale } = useWindowDimensions();
  const start = formatTime(item.inicio);
  const state = status(item, now);
  const location = [item.sede, item.lugar].filter(Boolean).join(' · ') || 'Lugar por definir';
  const type = item.tipo ? types[item.tipo] : 'Actividad';
  const syncNote = item.syncStatus === 'pending' ? 'Pendiente de envío'
    : item.syncStatus === 'conflict' ? 'Conflicto · edición conservada' : undefined;
  const notes = [note, syncNote].filter(Boolean);
  return <Pressable accessibilityRole="button" onPress={onPress}
    accessibilityLabel={[item.titulo, type, state, start || 'Fecha por definir', location, ...notes].filter(Boolean).join(', ')}
    onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
    style={({ pressed }) => [card.row, fontScale > 1.3 && { flexDirection: 'column' }, focused && s.focus, pressed && { opacity: 0.7 }]}>
    {item.inicio && <View style={[card.stub, fontScale > 1.3 && { flexDirection: 'row', gap: 10 }]}>
      <Text style={card.day}>{start.slice(0, 2)}</Text>
      <Text style={card.month}>{month.format(new Date(item.inicio))}</Text>
      <Text style={card.hour}>{start.slice(11)}</Text>
    </View>}
    <View style={card.content}>
      <Text style={[s.tag, item.estado === 'cancelado' && { color: colors.red }]}>{type} · {state}</Text>
      <Text style={s.heading}>{item.titulo}</Text>
      <Text style={s.muted}>{location}</Text>
      {!!notes.length && <Text style={s.label}>{notes.join(' · ')}</Text>}
      {!start && <Text style={s.muted}>Fecha por definir</Text>}
    </View>
  </Pressable>;
}

export function Summary({ item, children }: { item: Fields; children?: ReactNode }) {
  return <View style={s.panel}>
    <Text style={s.tag}>{item.tipo ? types[item.tipo] : 'Sin tipo'}</Text>
    <Text style={s.title} accessibilityRole="header">{item.titulo}</Text>
    <View style={card.schedule}>
      <Text style={s.label}>Inicio: {formatTime(item.inicio) || 'Por definir'}</Text>
      <Text style={s.body}>Término: {formatTime(item.fin) || 'Por definir'}</Text>
      <Text style={s.muted}>Hora de Santiago de Chile</Text>
    </View>
    <Text style={s.label}>{item.lugar || 'Lugar por definir'}</Text>
    <Text style={s.body}>{item.sede || 'Sede por definir'}</Text>
    {children ?? <Text style={s.body}>Aforo: {item.aforo ?? 'Por definir'}</Text>}
    {!!item.descripcion && <Text style={s.body}>{item.descripcion}</Text>}
  </View>;
}

const card = StyleSheet.create({
  row: { flexDirection: 'row', borderRadius: 18, backgroundColor: colors.white },
  stub: { alignItems: 'center', justifyContent: 'center', padding: 14, borderRadius: 16, backgroundColor: colors.ink },
  day: { fontFamily: display, fontSize: 30, color: colors.white },
  month: { color: colors.apricot, fontWeight: '700', fontSize: 14, textTransform: 'uppercase' },
  hour: { fontWeight: '600', color: colors.white, fontSize: 16, marginTop: 6, fontVariant: ['tabular-nums'] },
  content: { flexShrink: 1, padding: 16, gap: 6, justifyContent: 'center' },
  schedule: { borderLeftWidth: 4, borderColor: colors.blue, paddingLeft: 12, gap: 6 },
});
