import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, colors, Heading, Message, Page, Request, s } from '@/components/ui';
import { explain } from '@/data/client';
import {
  emptyPreferences, interestCategories, premiumPeriods, readPremiumSummary, readProfile, reminderLeadTimes,
  savePreferences, type InterestCategory, type PremiumPeriod, type UserPreferences,
} from '@/data/profile';
import { useUserId } from '@/data/session';
import { types } from '@/events/model';
import { useQuery, useSubmit } from '@/hooks/useRequest';

const month = new Intl.DateTimeFormat('es-CL', { month: 'long', year: 'numeric', timeZone: 'UTC' });

type PreferenceDraft = { userId: string; baseline: UserPreferences; value: UserPreferences };

export default function Profile() {
  const userId = useUserId();
  const router = useRouter();
  const [period, setPeriod] = useState<PremiumPeriod>(90);
  const profile = useQuery(useCallback(() => readProfile(userId), [userId]));
  const summary = useQuery(useCallback(() => readPremiumSummary(userId, period), [period, userId]));
  const [draft, setDraft] = useState<PreferenceDraft>();
  const [saved, setSaved] = useState(false);
  const submission = useSubmit();
  const remotePreferences = profile.data?.preferencias;
  const activeDraft = draft?.userId === userId && remotePreferences
    && JSON.stringify(draft.baseline) === JSON.stringify(remotePreferences)
    ? draft : undefined;
  const preferences = activeDraft?.value ?? remotePreferences ?? emptyPreferences();

  function change(patch: Partial<UserPreferences>) {
    const baseline = activeDraft?.baseline ?? remotePreferences ?? emptyPreferences();
    setDraft({ userId, baseline, value: { ...preferences, ...patch } });
    setSaved(false);
    submission.clear();
  }

  function toggleCategory(category: InterestCategory) {
    const selected = preferences.categorias_interes.includes(category);
    const categorias_interes = selected
      ? preferences.categorias_interes.filter(value => value !== category)
      : [...preferences.categorias_interes, category];
    change({ categorias_interes });
  }

  const dirty = !!profile.data && JSON.stringify(preferences) !== JSON.stringify(profile.data.preferencias);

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
            <Text style={s.muted}>Guarda tu preferencia. Este hito no programa notificaciones.</Text>
            <Button label={preferences.recordatorios_activos ? 'Desactivar recordatorios' : 'Activar recordatorios'}
              tone={preferences.recordatorios_activos ? 'primary' : 'secondary'} selected={preferences.recordatorios_activos}
              onPress={() => change({ recordatorios_activos: !preferences.recordatorios_activos })} />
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
          {saved && <Text accessibilityRole="status" accessibilityLiveRegion="polite" style={s.muted}>Preferencias guardadas.</Text>}
          <Button label="Guardar preferencias" busy={submission.pending} disabled={!dirty || profile.pending}
            onPress={() => void submission.submit(async () => {
              const persisted = await savePreferences(userId, preferences);
              setDraft({ userId, baseline: persisted, value: persisted });
              setSaved(true);
              profile.reload();
            })} />
        </View>
      </>}
    </Request>
    <View style={s.panel}>
      <Text accessibilityRole="header" style={s.heading}>Acceso premium</Text>
      <Request {...summary}>
        {summary.data?.enabled ? <>
          <Text style={s.muted}>Participaciones registradas por mes y categoría.</Text>
          <View style={s.inline}>
            {premiumPeriods.map(option => <Button key={option.days} label={option.label}
              tone={period === option.days ? 'primary' : 'secondary'} selected={period === option.days}
              onPress={() => setPeriod(option.days)} />)}
          </View>
          {summary.data.rows.length ? summary.data.rows.map(row => <View key={`${row.periodo}-${row.categoria}`} style={styles.summaryRow}>
            <Text style={s.label}>{month.format(new Date(`${row.periodo}T00:00:00.000Z`))} · {types[row.categoria]}</Text>
            <Text style={s.muted}>{row.participaciones} {row.participaciones === 1 ? 'participación' : 'participaciones'}</Text>
          </View>) : <Text style={s.muted}>Aún no hay asistencias registradas en este período.</Text>}
        </> : <Text style={s.muted}>El acceso no está habilitado. La habilitación y revocación se administran en el backend.</Text>}
      </Request>
    </View>
  </Page>;
}

const styles = StyleSheet.create({
  setting: { gap: 10 },
  summaryRow: { gap: 4, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line },
});
