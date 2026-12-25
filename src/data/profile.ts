import { z } from 'zod';
import { clientForUser } from './client';

const interestCategory = z.enum(['taller', 'charla', 'otra']);
const reminderLeadMinutes = z.union([z.literal(15), z.literal(30), z.literal(60), z.literal(120)]);
const preferencesSchema = z.object({
  categorias_interes: z.array(interestCategory).max(3)
    .refine(values => new Set(values).size === values.length, 'No repitas categorías.' ).default([]),
  recordatorios_activos: z.boolean().default(false),
  anticipacion_minutos: reminderLeadMinutes.default(30),
});
const profileSchema = z.object({ nombre: z.string().min(1), preferencias: z.unknown() });
const savedPreferencesSchema = z.object({ id: z.uuid(), preferencias: z.unknown() });
const premiumSchema = z.object({ premium: z.boolean() });
const summaryRowSchema = z.object({
  periodo: z.iso.date(),
  categoria: interestCategory,
  participaciones: z.number().int().positive(),
});

export const interestCategories = interestCategory.options;
export const reminderLeadTimes = [15, 30, 60, 120] as const;
export const premiumPeriods = [
  { days: 30, label: '30 días' },
  { days: 90, label: '90 días' },
  { days: 365, label: '12 meses' },
] as const;
export type InterestCategory = z.infer<typeof interestCategory>;
export type ReminderLeadMinutes = z.infer<typeof reminderLeadMinutes>;
export type UserPreferences = z.infer<typeof preferencesSchema>;
export type PremiumPeriod = typeof premiumPeriods[number]['days'];
export type PremiumSummaryRow = z.infer<typeof summaryRowSchema>;

export function emptyPreferences(): UserPreferences {
  return preferencesSchema.parse({});
}

export async function readProfile(userId: string) {
  const api = await clientForUser(userId);
  const { data, error } = await api.from('perfiles').select('nombre,preferencias').eq('id', userId).single();
  if (error) throw error;
  const profile = profileSchema.parse(data);
  return { nombre: profile.nombre, preferencias: preferencesSchema.parse(profile.preferencias) };
}

export async function savePreferences(userId: string, value: UserPreferences): Promise<UserPreferences> {
  const preferencias = preferencesSchema.parse(value);
  const api = await clientForUser(userId);
  const { data, error } = await api.from('perfiles').update({ preferencias })
    .eq('id', userId).select('id,preferencias').single();
  if (error) throw error;
  const saved = savedPreferencesSchema.parse(data);
  if (saved.id !== userId) throw new Error('Las preferencias recibidas no corresponden a esta cuenta.');
  return preferencesSchema.parse(saved.preferencias);
}

export async function readPremiumSummary(userId: string, days: PremiumPeriod) {
  const api = await clientForUser(userId);
  const { data: accessData, error: accessError } = await api.from('permisos').select('premium').eq('id', userId).single();
  if (accessError) throw accessError;
  const enabled = premiumSchema.parse(accessData).premium;
  if (!enabled) return { enabled: false, rows: [] as PremiumSummaryRow[] };

  const { data, error } = await api.rpc('resumen_premium', { p_dias: days });
  if (error) throw error;
  return { enabled: true, rows: z.array(summaryRowSchema).parse(data) };
}
