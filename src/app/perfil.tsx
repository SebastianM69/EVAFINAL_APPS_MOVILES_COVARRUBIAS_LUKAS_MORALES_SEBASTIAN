import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, colors, Heading, Message, Page, Request, s, Status } from '@/components/ui';
import { explain } from '@/data/client';
import { reconcileLocalReminders, requestLocalReminderPermission } from '@/data/local-reminders';
import {
  emptyPreferences, interestCategories, premiumPeriods, readPremiumSummary, readProfile, reminderLeadTimes,
  savePreferences, type InterestCategory, type PremiumPeriod, type UserPreferences,
} from '@/data/profile';
import { myAgenda } from '@/data/reservations';
import { useUserId } from '@/data/session';
import { types } from '@/events/model';
import { useQuery, useSubmit } from '@/hooks/useRequest';

const month = new Intl.DateTimeFormat('es-CL', { month: 'long', year: 'numeric', timeZone: 'UTC' });

type PreferenceDraft = { userId: string; baseline: UserPreferences; value: UserPreferences };
type ConfirmedPreferences = { userId: string; value: UserPreferences };

export default function Profile() {
  const userId = useUserId();
  const router = useRouter();
  const [period, setPeriod] = useState<PremiumPeriod>(90);
  const profile = useQuery(useCallback(() => readProfile(userId), [userId]));
  const summary = useQuery(useCallback(() => readPremiumSummary(userId, period), [period, userId]), userId);
  const premiumEnabled = summary.data?.enabled;
  const [draft, setDraft] = useState<PreferenceDraft>();
  const [confirmedPreferences, setConfirmedPreferences] = useState<ConfirmedPreferences>();
  const [saved, setSaved] = useState(false);
  const [reminderPermissionDenied, setReminderPermissionDenied] = useState(false);
  const [reminderSyncError, setReminderSyncError] = useState(false);
  const submission = useSubmit();
  const reminderPermission = useSubmit();
  const remotePreferences = confirmedPreferences?.userId === userId
    ? confirmedPreferences.value : profile.data?.preferencias;
  const activeDraft = draft?.userId === userId && remotePreferences
    && JSON.stringify(draft.baseline) === JSON.stringify(remotePreferences)
    ? draft : undefined;
  const preferences = activeDraft?.value ?? remotePreferences ?? emptyPreferences();

  function change(patch: Partial<UserPreferences>) {
    const baseline = activeDraft?.baseline ?? remotePreferences ?? emptyPreferences();
    setDraft({ userId, baseline, value: { ...preferences, ...patch } });
    setSaved(false);
    setReminderSyncError(false);
    submission.clear();
  }

  function toggleCategory(category: InterestCategory) {
    const selected = preferences.categorias_interes.includes(category);
    const categorias_interes = selected
      ? preferences.categorias_interes.filter(value => value !== category)
      : [...preferences.categorias_interes, category];
    change({ categorias_interes });
  }

  async function toggleReminders() {
    if (preferences.recordatorios_activos) {
      setReminderPermissionDenied(false);
      reminderPermission.clear();
      change({ recordatorios_activos: false });
      return;
    }
    setReminderPermissionDenied(false);
    await reminderPermission.submit(async () => {
      const granted = await requestLocalReminderPermission();
      setReminderPermissionDenied(!granted);
      if (granted) change({ recordatorios_activos: true });
    });
  }

  const dirty = !!remotePreferences && JSON.stringify(preferences) !== JSON.stringify(remotePreferences);

  return <Page>
    <Button label="Volver a la agenda" tone="plain" onPress={() => router.dismissTo('/')} />
    <Heading>Perfil</Heading>
    {!!submission.error && <Message>{explain(submission.error)}</Message>}
    <Request {...profile}>
      {profile.data && <>
        <View style={s.panel}>
          <Text style={s.tag}>Cuenta</Text>
          <Text accessibilityRole="header" style={s.heading}>{profile.data.nombre}</Text>
        </View>
        <View style={s.panel}>
          <Text accessibilityRole="header" style={s.heading}>Preferencias</Text>
          <Text style={s.muted}>Elige las categorías que te interesan.</Text>
          <View style={s.inline}>
            {interestCategories.map(category => <Button key={category} label={types[category]}
              tone={preferences.categorias_interes.includes(category) ? 'primary' : 'secondary'}
              selected={preferences.categorias_interes.includes(category)} onPress={() => toggleCategory(category)} />)}
          </View>
          <View style={styles.setting}>
            <Text accessibilityRole="header" style={s.label}>Recordatorios</Text>
            <Text style={s.muted}>Recibirás un aviso local antes de tus actividades confirmadas.</Text>
            <Button label={preferences.recordatorios_activos ? 'Desactivar recordatorios' : 'Activar recordatorios'}
              tone={preferences.recordatorios_activos ? 'primary' : 'secondary'} selected={preferences.recordatorios_activos}
              busy={reminderPermission.pending} disabled={reminderPermission.pending} onPress={toggleReminders} />
            {reminderPermissionDenied && <Message>Permiso denegado. Activa las notificaciones de la app en los ajustes del dispositivo.</Message>}
            {!!reminderPermission.error && <Message>{explain(reminderPermission.error)}</Message>}
            {reminderSyncError && <Message>No se pudieron actualizar los recordatorios locales. Actualiza la agenda e inténtalo de nuevo.</Message>}
          </View>
          <View style={styles.setting}>
            <Text accessibilityRole="header" style={s.label}>Anticipación del recordatorio</Text>
            <View style={s.inline}>
              {reminderLeadTimes.map(minutes => <Button key={minutes} label={`${minutes} min`}
                tone={preferences.anticipacion_minutos === minutes ? 'primary' : 'secondary'}
                selected={preferences.anticipacion_minutos === minutes}
                onPress={() => change({ anticipacion_minutos: minutes })} />)}
            </View>
          </View>
          {saved && <Status style={s.muted}>Preferencias guardadas.</Status>}
          <Button label="Guardar preferencias" busy={submission.pending} disabled={!dirty || profile.pending}
            onPress={() => void submission.submit(async () => {
              const previous = remotePreferences;
              const persisted = await savePreferences(userId, preferences);
              setConfirmedPreferences({ userId, value: persisted });
              setDraft(undefined);
              setSaved(true);
              setReminderSyncError(false);
              if (persisted.recordatorios_activos || previous?.recordatorios_activos) {
                setReminderSyncError(false);
                try {
                  const items = persisted.recordatorios_activos ? await myAgenda() : [];
                  const result = await reconcileLocalReminders(userId, items, persisted);
                  setReminderPermissionDenied(result === 'permission-denied');
                } catch {
                  setReminderSyncError(true);
                }
              }
            })} />
        </View>
      </>}
    </Request>
    <View style={s.panel}>
      <Text accessibilityRole="header" style={s.heading}>Acceso premium</Text>
      {premiumEnabled === undefined ? <Request {...summary}>{null}</Request> : premiumEnabled ? <>
        <Text style={s.muted}>Participaciones registradas por mes y categoría.</Text>
        <View style={s.inline}>
          {premiumPeriods.map(option => <Button key={option.days} label={option.label}
            tone={period === option.days ? 'primary' : 'secondary'} selected={period === option.days}
            onPress={() => setPeriod(option.days)} />)}
        </View>
        {summary.pending && <View style={s.inline}>
          <ActivityIndicator accessibilityLabel="Actualizando el resumen premium" color={colors.blue} />
          <Status>Actualizando el resumen premium…</Status>
        </View>}
        {summary.error && <View style={s.group}>
          <Message>{explain(summary.error)}</Message>
          <Button label="Reintentar resumen" tone="secondary" onPress={summary.reload} />
        </View>}
        {summary.data?.enabled && !summary.pending && !summary.error && (summary.data.rows.length ? summary.data.rows.map(row => <View key={`${row.periodo}-${row.categoria}`} style={styles.summaryRow}>
          <Text style={s.label}>{month.format(new Date(`${row.periodo}T00:00:00.000Z`))} · {types[row.categoria]}</Text>
          <Text style={s.muted}>{row.participaciones} {row.participaciones === 1 ? 'participación' : 'participaciones'}</Text>
        </View>) : !summary.pending && !summary.error
          ? <Text style={s.muted}>Aún no hay asistencias registradas en este período.</Text> : null)}
      </> : <Text style={s.muted}>El acceso no está habilitado. La habilitación y revocación se administran en el backend.</Text>}
    </View>
  </Page>;
}

const styles = StyleSheet.create({
  setting: { gap: 10 },
  summaryRow: { gap: 4, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line },
});
