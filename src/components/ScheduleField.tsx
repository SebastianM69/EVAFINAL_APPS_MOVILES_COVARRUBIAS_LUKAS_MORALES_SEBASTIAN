import { useState, type ComponentProps, type Dispatch, type SetStateAction } from 'react';
import { Keyboard, Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Temporal } from '@js-temporal/polyfill';
import { wallTime, zone } from '@/events/model';
import { Button, colors, Message, s } from './ui';

const months = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const digits = (n: number) => String(n).padStart(2, '0');
type Props = {
  label: 'Inicio' | 'Término'; value: string; start?: string; error?: string;
  disabled: boolean; onChange: (value: string) => void; ref?: ComponentProps<typeof Button>['ref'];
};

export function ScheduleField({ label, value, start, error, disabled, onChange, ref }: Props) {
  const [open, setOpen] = useState(false);
  const name = label.toLowerCase();
  return <View style={{ gap: 6 }}>
    <Text style={s.label}>{label}</Text>
    <View style={styles.row}>
      <Button ref={ref} accessibilityHint={error} label={value || 'Elegir fecha y hora'}
        accessibilityLabel={value ? `Cambiar ${name}, ${value}` : `Elegir ${name}`}
        tone="plain" style={[styles.field, !!error && { borderColor: colors.red }]} disabled={disabled}
        onPress={() => { Keyboard.dismiss(); setOpen(true); }} />
      {!!value && <Button label="Quitar" accessibilityLabel={`Quitar ${name}`} tone="plain" disabled={disabled} onPress={() => onChange('')} />}
    </View>
    {error && <Message>{error}</Message>}
    {open && <Picker label={label} value={value} start={start} onCancel={() => setOpen(false)}
      onChange={next => { setOpen(false); onChange(next); }} />}
  </View>;
}

// Keep the selection local until acceptance. An empty end suggests one hour after the start.
function Picker({ label, value, start, onCancel, onChange }: Pick<Props, 'label' | 'value' | 'start' | 'onChange'> & { onCancel: () => void }) {
  const [choice, setChoice] = useState(() => wallTime(value) ?? wallTime(start ?? '')?.add({ hours: 1 }) ??
    Temporal.Instant.fromEpochMilliseconds(Date.now()).toZonedDateTimeISO(zone).toPlainDateTime().add({ hours: 2 }).with({ minute: 0 }));
  const [time, setTime] = useState(false);
  const date = `${digits(choice.day)}/${digits(choice.month)}/${choice.year}`;
  const clock = `${digits(choice.hour)}:${digits(choice.minute)}`;
  return <Modal transparent onRequestClose={onCancel}>
    <View style={styles.shade}>
      <View style={styles.sheet} accessibilityViewIsModal>
        <Text accessibilityRole="header" style={s.heading}>{label} de la actividad</Text>
        <Text style={s.muted}>Hora de Santiago · 24 horas</Text>
        <View style={styles.row}>
          <Button style={styles.tab} label={date} accessibilityLabel={`Fecha, ${date}`} tone={time ? 'secondary' : 'primary'}
            selected={!time} onPress={() => setTime(false)} />
          <Button style={styles.tab} label={clock} accessibilityLabel={`Hora, ${clock}`} tone={time ? 'primary' : 'secondary'}
            selected={time} onPress={() => setTime(true)} />
        </View>
        <ScrollView style={{ flexGrow: 0 }} key={time ? 'clock' : 'calendar'}>
          {time ? <TimeGrid choice={choice} onSelect={setChoice} /> : <Calendar choice={choice} onSelect={setChoice} />}
        </ScrollView>
        <View style={styles.row}>
          <Button label="Cancelar" tone="plain" style={styles.tab} onPress={onCancel} />
          <Button label={time ? 'Listo' : 'Elegir hora'} style={styles.tab}
            onPress={() => time ? onChange(`${date} ${clock}`) : setTime(true)} />
        </View>
      </View>
    </View>
  </Modal>;
}

type Selection = { choice: Temporal.PlainDateTime; onSelect: Dispatch<SetStateAction<Temporal.PlainDateTime>> };
function Calendar({ choice, onSelect }: Selection) {
  const [first, setFirst] = useState(() => choice.toPlainDate().with({ day: 1 }));
  const title = `${months[first.month - 1]} de ${first.year}`;
  const current = choice.year === first.year && choice.month === first.month;
  return <View style={styles.gridBody}>
    <View style={styles.row}>
      <Button label="←" tone="secondary" accessibilityLabel="Mes anterior" onPress={() => setFirst(month => month.subtract({ months: 1 }))} />
      <Text accessibilityLiveRegion="polite" style={[s.label, styles.month]}>{title}</Text>
      <Button label="→" tone="secondary" accessibilityLabel="Mes siguiente" onPress={() => setFirst(month => month.add({ months: 1 }))} />
    </View>
    <View style={styles.grid}>
      {['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'].map(day => <Text key={day} style={[s.tag, styles.weekday]}>{day}</Text>)}
      {Array.from({ length: first.dayOfWeek - 1 }, (_, i) => <View key={`offset${i}`} style={styles.day} />)}
      {Array.from({ length: first.daysInMonth }, (_, i) => {
        const day = i + 1;
        const selected = current && choice.day === day;
        return <Button key={day} label={String(day)} accessibilityLabel={`${day} de ${title}`}
          selected={selected} tone={selected ? 'primary' : 'plain'} style={styles.day}
          onPress={() => onSelect(prev => prev.with({ day, month: first.month, year: first.year }))} />;
      })}
    </View>
  </View>;
}

function TimeGrid({ choice, onSelect }: Selection) {
  function stepMinute(step: -1 | 1) {
    onSelect(prev => prev.with({ minute: prev.minute + step }, { overflow: 'constrain' }));
  }
  return <View style={styles.gridBody}>
    <Text style={s.label}>Hora</Text>
    <View style={styles.grid}>
      {Array.from({ length: 24 }, (_, hour) => <Button key={hour} label={digits(hour)} accessibilityLabel={`Hora ${digits(hour)}`}
        selected={hour === choice.hour} tone={hour === choice.hour ? 'primary' : 'plain'} style={styles.number}
        onPress={() => onSelect(prev => prev.with({ hour }))} />)}
    </View>
    <View style={s.between}>
      <Text style={s.label}>Minutos</Text>
      <View style={styles.row}>
        <Button label="−1 min" accessibilityLabel="Restar un minuto" tone="secondary" disabled={choice.minute === 0} onPress={() => stepMinute(-1)} />
        <Button label="+1 min" accessibilityLabel="Sumar un minuto" tone="secondary" disabled={choice.minute === 59} onPress={() => stepMinute(1)} />
      </View>
    </View>
    <View style={styles.grid}>
      {Array.from({ length: 12 }, (_, i) => i * 5).map(minute => <Button key={minute} label={digits(minute)} accessibilityLabel={`Minuto ${digits(minute)}`}
        selected={minute === choice.minute} tone={minute === choice.minute ? 'primary' : 'plain'} style={styles.number}
        onPress={() => onSelect(prev => prev.with({ minute }))} />)}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  field: { flex: 1, minHeight: 52, borderRadius: 12, borderColor: colors.line, borderWidth: 1, backgroundColor: colors.white },
  shade: { flex: 1, backgroundColor: 'rgba(20,39,77,0.52)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8, paddingVertical: 24 },
  sheet: { width: '100%', maxWidth: 460, maxHeight: '100%', borderRadius: 22, padding: 14, gap: 10, backgroundColor: colors.white },
  tab: { flex: 1, paddingHorizontal: 6 },
  gridBody: { gap: 8, paddingVertical: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  month: { textAlign: 'center', flex: 1 },
  weekday: { width: '14.2857%', textAlign: 'center', paddingVertical: 10 },
  day: { width: '14.2857%', minHeight: 46, paddingHorizontal: 0, paddingVertical: 4 },
  number: { width: '16.6666%', minHeight: 48, paddingHorizontal: 0, paddingVertical: 4 },
});
