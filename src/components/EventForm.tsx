import { useRef, useState, type ComponentRef } from 'react';
import { Keyboard, type ScrollView, Text, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { Changed, explain } from '@/data/client';
import { createDraft, updateEvent } from '@/data/events';
import { formData, maskDate, validate, type Activity, type Errors, type Fields, type FormData } from '@/events/model';
import { useSubmit } from '@/hooks/useRequest';
import { Summary } from './ActivityCard';
import { Types } from './Types';
import { Button, Field, Heading, Message, Page, s } from './ui';

type Props = { original?: Activity; back: () => void; done: (id: string) => void };
export function EventForm({ original, back, done }: Props) {
  const [id] = useState(() => original?.id ?? randomUUID());
  const [base, setBase] = useState(original);
  const [data, setData] = useState(() => formData(original));
  const [review, setReview] = useState<Fields>();
  const [errors, setErrors] = useState<Errors>({});
  const request = useSubmit();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const published = base?.estado === 'publicado';
  const conflict = request.error instanceof Changed;
  function change<K extends keyof FormData>(key: K, value: FormData[K]) {
    setData(previous => ({ ...previous, [key]: value }));
    setErrors(previous => ({ ...previous, [key]: undefined }));
  }
  function field(key: Exclude<keyof FormData, 'tipo'>) {
    return { value: data[key], error: errors[key], editable: !request.pending,
      onChangeText: (text: string) => change(key, key === 'inicio' || key === 'fin' ? maskDate(text) : text) };
  }
  function top() {
    Keyboard.dismiss();
    scroll.current?.scrollTo({ y: 0, animated: false });
  }
  function save(publish: boolean) {
    const result = validate(data, publish, Date.now());
    setErrors(result.errors ?? {});
    if (result.errors) { setReview(undefined); top(); return; }
    const fields = result.value;
    if (publish && !review) { setReview(fields); top(); return; }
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
      done(id);
    });
  }
  const dateHint = 'DD/MM/AAAA HH:mm · Hora de Santiago';
  return <Page scrollRef={scroll}>
    <Button label={review ? 'Volver a editar' : 'Volver sin guardar'} tone="plain" disabled={request.pending}
      onPress={review ? () => { setReview(undefined); top(); } : back} />
    {review ? <>
      <Heading>{published ? 'Revisar cambios' : 'Revisar publicación'}</Heading>
      <Summary item={review} />
      <Button label={published ? 'Guardar cambios' : 'Confirmar publicación'} busy={request.pending} disabled={conflict} onPress={() => save(true)} />
    </> : <>
      <Heading>{base ? 'Editar actividad' : 'Crear actividad'}</Heading>
      {!published && <Text style={s.muted}>Para un borrador basta el título. Para publicar, completa todos los campos.</Text>}
      {Object.values(errors).some(Boolean) && <Message>Revisa los campos indicados.</Message>}
      <Field label="Título" {...field('titulo')} />
      <View style={s.group}>
        <Text style={s.label}>Tipo de actividad</Text>
        <Types value={data.tipo} onChange={type => change('tipo', type)} disabled={request.pending} />
        {errors.tipo && <Message>{errors.tipo}</Message>}
      </View>
      <Field label="Descripción" {...field('descripcion')} multiline />
      <Field label="Sede" {...field('sede')} />
      <Field label="Sala o lugar" {...field('lugar')} />
      <Field label="Inicio" {...field('inicio')} hint={dateHint} inputMode="numeric" />
      <Field label="Término" {...field('fin')} hint={dateHint} inputMode="numeric" />
      <Field label="Aforo" {...field('aforo')} inputMode="numeric" />
      <Button label={published ? 'Revisar cambios' : 'Publicar'} onPress={() => save(true)} disabled={conflict || request.pending} />
      {!published && <Button label="Guardar borrador" tone="secondary" busy={request.pending} disabled={conflict} onPress={() => save(false)} />}
    </>}
    {!!request.error && <Message>{explain(request.error)}</Message>}
    {!!request.error && !original && base && <Text style={s.body}>Ya tienes un borrador en Mis eventos.</Text>}
    {conflict && <Button label="Descartar mis cambios y recargar ficha" tone="secondary" onPress={() => done(id)} />}
  </Page>;
}
