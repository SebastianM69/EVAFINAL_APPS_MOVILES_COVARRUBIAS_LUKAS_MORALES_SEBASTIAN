import { useMemo, useRef, useState, type ComponentRef, type PropsWithChildren } from 'react';
import { Alert, Image, Keyboard, type ScrollView, StyleSheet, Text, type TextInput, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { usePreventRemove } from 'expo-router';
import { Changed, explain } from '@/data/client';
import { createDraft, updateEvent } from '@/data/events';
import { formData, maxCapacity, validate, type Activity, type Errors, type Fields, type FormData } from '@/events/model';
import { useSubmit } from '@/hooks/useRequest';
import { Summary } from './ActivityCard';
import { ScheduleField } from './ScheduleField';
import { Types } from './Types';
import { Button, colors, display, Field, Heading, Input, Message, Page, s } from './ui';

const icons = {
  'Información general': require('../assets/datos.png'),
  'Ubicación': require('../assets/ubicacion.png'),
  'Programación': require('../assets/calendario.png'),
  'Aforo': require('../assets/aforo.png'),
};

function Section({ title, children }: PropsWithChildren<{ title: keyof typeof icons }>) {
  return <View style={styles.section}>
    <View style={styles.sectionTitle}>
      <Image accessible={false} source={icons[title]} style={styles.icon} />
      <Text accessibilityRole="header" style={[s.heading, { flexShrink: 1 }]}>{title}</Text>
      <View style={styles.rule} />
    </View>
    {children}
  </View>;
}

type Props = { original?: Activity; back: () => void; done: (id: string) => void };
export function EventForm({ original, back, done }: Props) {
  const [id] = useState(() => original?.id ?? randomUUID());
  const [base, setBase] = useState(original);
  const saved = useMemo(() => formData(base), [base]);
  const [data, setData] = useState(saved);
  const [review, setReview] = useState<Fields>();
  const [errors, setErrors] = useState<Errors>({});
  const [leaving, setLeaving] = useState(false);
  const request = useSubmit();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const capacityInput = useRef<ComponentRef<typeof TextInput>>(null);
  const published = base?.estado === 'publicado';
  const conflict = request.error instanceof Changed;
  const dirty = (Object.keys(saved) as (keyof FormData)[]).some(key => saved[key] !== data[key]);
  const capacity = /^\d*$/.test(data.aforo) ? Number(data.aforo) : NaN;
  const reviewLabel = published ? 'Revisar cambios' : 'Revisar publicación';

  function top() {
    Keyboard.dismiss();
    scroll.current?.scrollTo({ y: 0, animated: false });
  }
  function edit() {
    setReview(undefined);
    top();
  }
  const release = usePreventRemove(!leaving && (dirty || !!review || request.pending), ({ repeat }) => {
    if (request.pending) return;
    if (review) { edit(); return; }
    confirmExit(repeat);
  });
  function confirmExit(proceed: () => void) {
    const exit = () => { setLeaving(true); proceed(); };
    if (!dirty) { exit(); return; }
    Alert.alert('¿Salir sin guardar?', 'Perderás los cambios que hiciste en esta actividad.', [
      { text: 'Seguir editando', style: 'cancel' },
      { text: 'Descartar cambios', style: 'destructive', onPress: exit },
    ]);
  }
  function showDetail() {
    release();
    done(id);
  }
  function revealCapacity() {
    if (capacityInput.current?.isFocused()) scroll.current?.scrollToEnd({ animated: false });
  }
  function change<K extends keyof FormData>(key: K, value: FormData[K] | ((previous: FormData[K]) => FormData[K])) {
    setData(previous => ({ ...previous, [key]: typeof value === 'function' ? value(previous[key]) : value }));
    setErrors(previous => previous[key] ? { ...previous, [key]: undefined } : previous);
  }
  function field(key: 'titulo' | 'descripcion' | 'sede' | 'lugar' | 'aforo') {
    return { value: data[key], error: errors[key], editable: !request.pending,
      onChangeText: (text: string) => change(key, text) };
  }
  function save(publish: boolean) {
    const result = validate(data, publish, Date.now());
    setErrors(result.errors ?? {});
    top();
    if (result.errors) { setReview(undefined); return; }
    const fields = result.value;
    if (publish && !review) { setReview(fields); return; }
    void request.submit(async () => {
      let current = base;
      if (!current) {
        current = await createDraft(id, fields);
        // Si falla el segundo paso, editar el borrador ya creado, no repetir el alta.
        setBase(current);
      }
      if (base || publish) {
        await updateEvent(current, { ...fields, estado: publish ? 'publicado' : 'borrador' });
      }
      setLeaving(true);
      showDetail();
    });
  }

  const footer = <View style={styles.bar}>
    <View style={styles.actions}>
      {review ? <Button label={published ? 'Guardar cambios' : 'Confirmar publicación'} style={styles.primary}
        busy={request.pending} disabled={conflict} onPress={() => save(true)} /> : <>
        {!published && <Button label="Guardar borrador" tone="secondary" style={styles.draft}
          busy={request.pending} disabled={conflict} onPress={() => save(false)} />}
        <Button label={reviewLabel} style={styles.primary} onPress={() => save(true)} disabled={conflict || request.pending} />
      </>}
    </View>
  </View>;
  return <Page scrollRef={scroll} footer={footer} onLayout={revealCapacity}>
    <View style={styles.header}>
      <Button label={review ? 'Volver a editar' : 'Volver'} icon="volver" tone="plain" disabled={request.pending}
        onPress={review ? edit : () => confirmExit(() => { release(); back(); })} />
      <View style={styles.brand}>
        <Image source={require('../assets/marca.png')} accessible={false} style={styles.logo} />
        <Text style={styles.brandText}>Agenda universitaria</Text>
      </View>
    </View>
    <View style={styles.intro}>
      <View style={{ flex: 1, gap: 6 }}>
        <Heading>{review ? reviewLabel : base ? 'Editar actividad' : 'Crear actividad'}</Heading>
        {!review && !published && <Text style={s.muted}>Para guardar un borrador basta con el título.</Text>}
      </View>
      {!review && <Image source={require('../assets/borrador.png')} accessible={false} resizeMode="contain" style={styles.art} />}
    </View>
    {!!request.error && <Message>{explain(request.error)}</Message>}
    {!!request.error && !original && base && <Text style={s.body}>Ya tienes un borrador en Mis eventos.</Text>}
    {conflict && <Button label="Descartar mis cambios y recargar ficha" tone="secondary" onPress={() => confirmExit(showDetail)} />}
    {review ? <Summary item={review} /> : <>
      {Object.values(errors).some(Boolean) && <Message>Revisa los campos indicados.</Message>}
      <Section title="Información general">
        <Field label="Título" {...field('titulo')} placeholder="Ej. Robótica para principiantes" />
        <View style={s.group}>
          <Text style={s.label}>Tipo de actividad</Text>
          <Types value={data.tipo} onChange={type => change('tipo', type)} disabled={request.pending} />
          {errors.tipo && <Message>{errors.tipo}</Message>}
        </View>
        <Field label="Descripción" {...field('descripcion')} placeholder="¿De qué trata y a quién se dirige?" multiline />
      </Section>
      <Section title="Ubicación">
        <Field label="Sede" {...field('sede')} placeholder="Ej. Campus Centro" />
        <Field label="Sala o lugar" {...field('lugar')} placeholder="Ej. Edificio B, sala 204" />
      </Section>
      <Section title="Programación">
        <Text style={s.muted}>Hora de Santiago. Para publicar, el inicio debe quedar a más de 30 minutos.</Text>
        <ScheduleField label="Inicio" value={data.inicio} error={errors.inicio} disabled={request.pending}
          onChange={value => change('inicio', value)} />
        <ScheduleField label="Término" value={data.fin} start={data.inicio} error={errors.fin} disabled={request.pending}
          onChange={value => change('fin', value)} />
      </Section>
      <Section title="Aforo">
        <Text style={s.muted}>Número de plazas para la actividad.</Text>
        <View style={styles.stepper}>
          <Button label="−" accessibilityLabel="Disminuir aforo" tone="secondary" style={styles.step}
            disabled={request.pending || !(capacity > 1 && capacity <= maxCapacity)}
            onPress={() => change('aforo', previous => String(Math.max(1, Number(previous) - 1)))} />
          <Input accessibilityLabel="Aforo" {...field('aforo')} inputMode="numeric" placeholder="Plazas" style={styles.count}
            ref={capacityInput} onFocus={revealCapacity} />
          <Button label="+" accessibilityLabel="Aumentar aforo" tone="secondary" style={styles.step}
            disabled={request.pending || !(capacity < maxCapacity)}
            onPress={() => change('aforo', previous => String(Math.min(maxCapacity, Number(previous) + 1)))} />
        </View>
        {errors.aforo && <Message>{errors.aforo}</Message>}
      </Section>
    </>}
  </Page>;
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 9, flexShrink: 1 },
  logo: { width: 34, height: 34 },
  brandText: { flexShrink: 1, fontFamily: display, fontSize: 17, color: colors.ink, letterSpacing: -0.5 },
  intro: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  art: { width: 78, height: 74 },
  section: { gap: 14, paddingVertical: 6 },
  sectionTitle: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 23, height: 23 },
  rule: { flex: 1, backgroundColor: colors.tint, height: 2 },
  stepper: { flexDirection: 'row', gap: 12 },
  step: { width: 54 },
  count: { textAlign: 'center', flex: 1, fontVariant: ['tabular-nums'] },
  bar: { backgroundColor: colors.white, borderTopColor: colors.tint, borderTopWidth: 1 },
  actions: { flexDirection: 'row', paddingVertical: 12, paddingHorizontal: 14, gap: 8, alignSelf: 'center', width: '100%', maxWidth: 640 },
  draft: { flex: 1, paddingHorizontal: 6 },
  primary: { flex: 1.12, paddingHorizontal: 6 },
});
