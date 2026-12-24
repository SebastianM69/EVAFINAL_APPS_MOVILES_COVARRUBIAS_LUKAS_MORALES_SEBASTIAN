import type { Activity, Fields } from '@/events/model';

export type SyncStatus = 'synced' | 'pending' | 'conflict';
export type ConflictReason = 'version' | 'permission' | 'unavailable' | 'rejected';
export type PendingState = 'borrador' | 'publicado';
export type EventChange = Fields & { estado: PendingState };

export type OfflineActivity = Activity & {
  nombre_organizador?: string;
  cupos_libres?: number | null;
  syncStatus?: Exclude<SyncStatus, 'synced'>;
  serverSnapshot?: OfflineActivity;
  conflictReason?: ConflictReason;
  pendingState?: PendingState;
};

export type PendingEventChange = {
  userId: string;
  eventId: string;
  operationId: string;
  kind: 'create' | 'update';
  baseVersion: number | null;
  change: EventChange;
  status: Exclude<SyncStatus, 'synced'>;
  conflictReason: ConflictReason | null;
  createdAt: string;
};

export type CachedEventRecord = {
  userId: string;
  eventId: string;
  local: OfflineActivity;
  server: OfflineActivity | null;
  status: SyncStatus;
  conflictReason: ConflictReason | null;
  pending: PendingEventChange | null;
};

const fieldNames: (keyof Fields)[] = [
  'titulo', 'tipo', 'descripcion', 'inicio', 'fin', 'zona', 'sede', 'lugar', 'aforo',
];

export function sameFields(left: Fields | Activity, right: Fields | Activity) {
  return fieldNames.every(field => left[field] === right[field]);
}

export function sameChange(left: EventChange, right: EventChange) {
  return left.estado === right.estado && sameFields(left, right);
}
