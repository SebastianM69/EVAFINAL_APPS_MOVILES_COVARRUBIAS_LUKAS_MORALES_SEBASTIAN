import { createRef, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type PropsWithChildren } from 'react';
import { AccessibilityInfo, Alert, Image, Keyboard, type ScrollView, StyleSheet, Text, type TextInput, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { usePreventRemove } from 'expo-router';
import { Changed, explain } from '@/data/client';
import { discardLocalConflict, retryLocalConflict, saveLocalEvent } from '@/data/events';
import type { OfflineActivity } from '@/data/offline-types';
import { formData, maxCapacity, validate, type Errors, type Fields, type FormData } from '@/events/model';
import { useSubmit } from '@/hooks/useRequest';
import { Summary } from './ActivityCard';
import { ScheduleField } from './ScheduleField';
import { CampusLocation } from './CampusLocation';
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

type InputHandle = ComponentRef<typeof TextInput>;
type ButtonHandle = ComponentRef<typeof View>;

type Props = { userId: string; original?: OfflineActivity; back: () => void; done: (id: string) => void };
export function EventForm({ userId, original, back, done }: Props) {
  const [id] = useState(() => original?.id ?? randomUUID());
  const [base, setBase] = useState(original);
  const saved = useMemo(() => formData(base), [base]);
  const [data, setData] = useState(saved);
  const [review, setReview] = useState<Fields>();
  const [errors, setErrors] = useState<Errors>({});
  const [leaving, setLeaving] = useState(false);
  const request = useSubmit();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  // El orden visual no depende del orden en que se validan las reglas.
  const [controls] = useState(() => ({
    titulo: createRef<InputHandle>(), tipo: createRef<ButtonHandle>(), descripcion: createRef<InputHandle>(),
    sede: createRef<InputHandle>(), lugar: createRef<InputHandle>(),
    inicio: createRef<ButtonHandle>(), fin: createRef<ButtonHandle>(), aforo: createRef<InputHandle>(),
  }));
  const pendingFocus = useRef<keyof FormData | undefined>(undefined);
  const published = base?.estado === 'publicado';
  const conflict = request.error instanceof Changed || base?.syncStatus === 'conflict';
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
    // Android termina de ajustar el área desplazable al abrir el teclado.
    requestAnimationFrame(() => {
      if (controls.aforo.current?.isFocused()) scroll.current?.scrollToEnd({ animated: false });
    });
  }
  useLayoutEffect(() => {
    // Esperar a que se monten los mensajes, también al volver desde la revisión.
    const key = pendingFocus.current;
    if (!key) return;
    pendingFocus.current = undefined;
    const target = controls[key].current;
    const page = scroll.current;
    if (!target || !page) return;
    if (key === 'tipo' || key === 'inicio' || key === 'fin') Keyboard.dismiss();
    const content = page.getInnerViewRef();
    if (!content) return;
    target.measureLayout(content, (_, y) => {
      // Desplazar antes de enfocar para que Android no alinee el campo con el borde.
      if (key === 'aforo') page.scrollToEnd({ animated: false });
      else page.scrollTo({ y: Math.max(0, y - 52), animated: false });
      target.focus();
      AccessibilityInfo.sendAccessibilityEvent(target, 'focus');
    });
  }, [controls, errors]);
  function change<K extends keyof FormData>(key: K, value: FormData[K] | ((previous: FormData[K]) => FormData[K])) {
    setData(previous => ({ ...previous, [key]: typeof value === 'function' ? value(previous[key]) : value }));
    setErrors(previous => previous[key] ? { ...previous, [key]: undefined } : previous);
  }
  function field(key: 'titulo' | 'descripcion' | 'sede' | 'lugar' | 'aforo') {
    return { ref: controls[key], value: data[key], error: errors[key], editable: !request.pending,
      onChangeText: (text: string) => change(key, text) };
  }
  function save(publish: boolean) {
    const result = validate(data, publish, Date.now());
    setErrors(result.errors ?? {});
    if (result.errors) {
      pendingFocus.current = (Object.keys(controls) as (keyof FormData)[]).find(key => result.errors[key]);
      setReview(undefined);
      return;
    }
    top();
    const fields = result.value;
    if (publish && !review) { setReview(fields); return; }
    void request.submit(async () => {
      const saved = await saveLocalEvent(userId, id, base, fields, publish ? 'publicado' : 'borrador');
      setBase(saved);
      setReview(undefined);
      if (saved.syncStatus === 'conflict') return;
      setLeaving(true);
      showDetail();
    });
  }

  function keepConflict() {
    if (!base) return;
    const targetState = base.pendingState ?? (base.estado === 'publicado' ? 'publicado' : 'borrador');
    const result = validate(data, targetState === 'publicado', Date.now());
    setErrors(result.errors ?? {});
    if (result.errors) {
      pendingFocus.current = (Object.keys(controls) as (keyof FormData)[]).find(key => result.errors[key]);
      setReview(undefined);
      return;
    }
    void request.submit(async () => {
      const saved = await retryLocalConflict(userId, id, result.value, targetState);
      setBase(saved);
      setReview(undefined);
      if (saved.syncStatus === 'conflict') return;
      setLeaving(true);
      showDetail();
    });
  }
  function discardConflict() {
    const hasServerSnapshot = !!base?.serverSnapshot;
    Alert.alert(
      hasServerSnapshot ? '¿Descartar tu edición guardada?' : '¿Eliminar borrador local?',
      hasServerSnapshot
        ? 'Se usará la última versión disponible del servidor.'
        : 'No se pudo leer la versión del servidor. Si continúas, se eliminará permanentemente esta copia local y su operación pendiente.',
      [
        { text: 'Seguir editando', style: 'cancel' },
        { text: hasServerSnapshot ? 'Usar versión del servidor' : 'Eliminar borrador local', style: 'destructive', onPress: () => {
          void request.submit(async () => {
            const saved = await discardLocalConflict(userId, id);
            if (saved.syncStatus === 'conflict') return;
            setLeaving(true);
            if (!saved.serverSnapshot) { release(); back(); return; }
            showDetail();
          });
        } },
      ],
    );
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
    <View style={s.between}>
      <Button label={review ? 'Volver a editar' : 'Volver'} icon="volver" tone="plain" disabled={request.pending}
        takeFocus={!!review} onPress={review ? edit : () => confirmExit(() => { release(); back(); })} />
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
    {base?.syncStatus === 'conflict' && <View style={s.panel}>
      <Text style={s.heading}>Hay un conflicto</Text>
      <Message>{base.conflictReason === 'permission'
        ? 'El servidor rechazó la operación por permisos o sesión. Tu edición sigue protegida en este dispositivo.'
        : base.conflictReason === 'rejected'
          ? 'El servidor rechazó los datos. Tu borrador permanece en este dispositivo; revisa los campos antes de reintentar.'
          : !base.serverSnapshot
            ? 'No se pudo leer la versión del servidor. Tu borrador sigue protegido en este dispositivo.'
            : 'La actividad cambió en el servidor. Tu edición sigue protegida en este dispositivo.'}</Message>
      {base.serverSnapshot && <>
        <Text style={s.label}>Versión actual del servidor</Text>
        <Summary item={base.serverSnapshot} />
      </>}
      <Button label="Conservar mi edición y volver a intentar" busy={request.pending}
        disabled={request.pending} onPress={keepConflict} />
      <Button label={base.serverSnapshot ? 'Descartar mi edición y usar versión del servidor' : 'Descartar borrador local'}
        tone="secondary" busy={request.pending} disabled={request.pending} onPress={discardConflict} />
    </View>}
    {review ? <Summary item={review} /> : <>
      <Section title="Información general">
        <Field label="Título" {...field('titulo')} placeholder="Ej. Robótica para principiantes" />
        <View style={s.group}>
          <Text style={s.label}>Tipo de actividad</Text>
          <Types ref={controls.tipo} error={errors.tipo} value={data.tipo} onChange={type => change('tipo', type)} disabled={request.pending} />
          {errors.tipo && <Message>{errors.tipo}</Message>}
        </View>
        <Field label="Descripción" {...field('descripcion')} placeholder="¿De qué trata y a quién se dirige?" multiline />
      </Section>
      <Section title="Ubicación">
        <Field label="Sede" {...field('sede')} placeholder="Ej. Campus Centro" />
        <Field label="Sala o lugar" {...field('lugar')} placeholder="Ej. Edificio B, sala 204" />
        <CampusLocation disabled={request.pending} onSuggestion={({ sede, lugar }) => {
          if (sede) change('sede', sede);
          if (lugar) change('lugar', lugar);
        }} />
      </Section>
      <Section title="Programación">
        <Text style={s.muted}>Hora de Santiago. Para publicar, el inicio debe quedar a más de 30 minutos.</Text>
        <ScheduleField ref={controls.inicio} label="Inicio" value={data.inicio} error={errors.inicio} disabled={request.pending}
          onChange={value => change('inicio', value)} />
        <ScheduleField ref={controls.fin} label="Término" value={data.fin} start={data.inicio} error={errors.fin} disabled={request.pending}
          onChange={value => change('fin', value)} />
      </Section>
      <Section title="Aforo">
        {errors.aforo
          ? <Message>{errors.aforo}</Message>
          : <Text style={s.muted}>Número de cupos para la actividad.</Text>}
        <View style={styles.stepper} onLayout={revealCapacity}>
          <Button label="−" accessibilityLabel="Disminuir aforo" tone="secondary" style={styles.step}
            disabled={request.pending || !(capacity > 1 && capacity <= maxCapacity)}
            onPress={() => change('aforo', previous => String(Math.max(1, Number(previous) - 1)))} />
          <Input accessibilityLabel="Aforo" {...field('aforo')} inputMode="numeric" placeholder="Cupos" style={styles.count}
            onFocus={revealCapacity} />
          <Button label="+" accessibilityLabel="Aumentar aforo" tone="secondary" style={styles.step}
            disabled={request.pending || !(capacity < maxCapacity)}
            onPress={() => change('aforo', previous => String(Math.min(maxCapacity, Number(previous) + 1)))} />
        </View>
      </Section>
    </>}
  </Page>;
}

const styles = StyleSheet.create({
  brand: { flexDirection: 'row', alignItems: 'center', gap: 9, maxWidth: '100%' },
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
