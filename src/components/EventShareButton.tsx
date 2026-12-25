import { useEffect, useRef, useState } from 'react';
import { Modal, ScrollView, Share, Text, View } from 'react-native';
import type { LocalDetail } from '@/data/events';
import { formatTime } from '@/events/model';
import { Button, colors, focusAccessibility, Message, Status, s, type FocusTarget } from './ui';

type ShareableEvent = Pick<LocalDetail, 'estado' | 'titulo' | 'descripcion' | 'inicio' | 'fin' | 'sede' | 'lugar'>;

export function buildPublicEventMessage(item: ShareableEvent) {
  const location = [item.lugar, item.sede].map(value => value?.trim()).filter(Boolean).join(' · ');
  return [
    item.titulo.trim(),
    item.descripcion?.trim(),
    item.inicio ? `Inicio: ${formatTime(item.inicio)}` : undefined,
    item.fin ? `Fin: ${formatTime(item.fin)}` : undefined,
    location ? `Ubicación: ${location}` : undefined,
  ].filter((line): line is string => !!line).join('\n\n');
}

export function EventShareButton({ item }: { item: ShareableEvent }) {
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<'cancelled' | 'error'>();
  const triggerRef = useRef<FocusTarget>(null);
  const headingRef = useRef<FocusTarget>(null);
  const wasVisible = useRef(false);
  useEffect(() => {
    if (visible) {
      wasVisible.current = true;
      focusAccessibility(headingRef.current);
    } else if (wasVisible.current) {
      wasVisible.current = false;
      focusAccessibility(triggerRef.current);
    }
  }, [visible]);
  if (item.estado !== 'publicado') return null;

  const message = buildPublicEventMessage(item);
  function closePreview() {
    if (busy) return;
    setVisible(false);
    setFeedback(undefined);
  }
  async function share() {
    setBusy(true);
    setFeedback(undefined);
    try {
      const result = await Share.share({ message, title: item.titulo }, { dialogTitle: 'Compartir evento' });
      if (result.action === Share.dismissedAction) {
        setFeedback('cancelled');
        focusAccessibility(headingRef.current);
      } else setVisible(false);
    } catch {
      setFeedback('error');
      focusAccessibility(headingRef.current);
    } finally {
      setBusy(false);
    }
  }

  return <View style={s.group}>
    <Button ref={triggerRef} label="Compartir evento" tone="secondary"
      accessibilityHint="Revisa el contenido público antes de abrir el menú nativo para compartir."
      onPress={() => { setFeedback(undefined); setVisible(true); }} />
    {visible && <Modal visible animationType="slide" onRequestClose={closePreview}>
      <View accessibilityViewIsModal style={{ flex: 1, backgroundColor: colors.paper, padding: 20, paddingTop: 48, gap: 16 }}>
        <Text ref={headingRef} accessibilityRole="header" style={s.heading}>Vista previa del evento</Text>
        <Text style={s.muted}>Se compartirá solo la información pública que aparece a continuación.</Text>
        <ScrollView contentContainerStyle={s.panel} accessibilityLabel="Contenido público para compartir">
          <Text selectable style={s.body}>{message}</Text>
        </ScrollView>
        {feedback === 'cancelled' && <Status>Compartir cancelado. La actividad sigue intacta; puedes volver a intentarlo.</Status>}
        {feedback === 'error' && <Message>No se pudo abrir la opción para compartir. El evento no se modificó.</Message>}
        <Button label={busy ? 'Abriendo menú de compartir…' : 'Abrir menú de compartir'} busy={busy}
          accessibilityHint="Abre la hoja nativa con la vista previa. No modifica la actividad."
          onPress={() => { void share(); }} />
        <Button label="Cancelar" tone="secondary" disabled={busy} onPress={closePreview} />
      </View>
    </Modal>}
  </View>;
}
