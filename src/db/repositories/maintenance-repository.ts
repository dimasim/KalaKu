import type { SQLiteDatabase } from 'expo-sqlite';

import type {
  CreateMaintenanceItemInput,
  MaintenanceItem,
  MaintenanceLog,
  RecordMaintenanceServiceInput,
  UpdateMaintenanceItemInput,
} from '@/types/maintenance';
import { nowISO } from '@/utils/date';
import { generateId } from '@/utils/uuid';

export async function listMaintenanceItems(
  db: SQLiteDatabase
): Promise<MaintenanceItem[]> {
  return db.getAllAsync<MaintenanceItem>(
    'SELECT * FROM maintenance_items ORDER BY updated_at DESC, created_at DESC'
  );
}

export async function getMaintenanceItemById(
  db: SQLiteDatabase,
  id: string
): Promise<MaintenanceItem | null> {
  return db.getFirstAsync<MaintenanceItem>(
    'SELECT * FROM maintenance_items WHERE id = ?',
    [id]
  );
}

export async function createMaintenanceItem(
  db: SQLiteDatabase,
  input: CreateMaintenanceItemInput
): Promise<MaintenanceItem> {
  const now = nowISO();
  const item: MaintenanceItem = {
    id: generateId(),
    name: input.name.trim(),
    category: input.category,
    current_km: input.current_km ?? null,
    last_service_km: input.last_service_km ?? null,
    interval_km: input.interval_km ?? null,
    last_service_date: input.last_service_date ?? null,
    interval_days: input.interval_days ?? null,
    note: input.note?.trim() || null,
    created_at: now,
    updated_at: now,
  };

  await db.runAsync(
    `INSERT INTO maintenance_items (
      id, name, category, current_km, last_service_km, interval_km,
      last_service_date, interval_days, note, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      item.id,
      item.name,
      item.category,
      item.current_km,
      item.last_service_km,
      item.interval_km,
      item.last_service_date,
      item.interval_days,
      item.note,
      item.created_at,
      item.updated_at,
    ]
  );

  return item;
}

export async function updateMaintenanceItem(
  db: SQLiteDatabase,
  id: string,
  input: UpdateMaintenanceItemInput
): Promise<MaintenanceItem | null> {
  const existing = await getMaintenanceItemById(db, id);
  if (!existing) {
    return null;
  }

  const updated: MaintenanceItem = {
    ...existing,
    name: input.name !== undefined ? input.name.trim() : existing.name,
    category: input.category !== undefined ? input.category : existing.category,
    current_km:
      input.current_km !== undefined ? input.current_km : existing.current_km,
    last_service_km:
      input.last_service_km !== undefined
        ? input.last_service_km
        : existing.last_service_km,
    interval_km:
      input.interval_km !== undefined ? input.interval_km : existing.interval_km,
    last_service_date:
      input.last_service_date !== undefined
        ? input.last_service_date
        : existing.last_service_date,
    interval_days:
      input.interval_days !== undefined
        ? input.interval_days
        : existing.interval_days,
    note:
      input.note !== undefined ? input.note?.trim() || null : existing.note,
    updated_at: nowISO(),
  };

  await db.runAsync(
    `UPDATE maintenance_items
     SET name = ?, category = ?, current_km = ?, last_service_km = ?,
         interval_km = ?, last_service_date = ?, interval_days = ?, note = ?,
         updated_at = ?
     WHERE id = ?`,
    [
      updated.name,
      updated.category,
      updated.current_km,
      updated.last_service_km,
      updated.interval_km,
      updated.last_service_date,
      updated.interval_days,
      updated.note,
      updated.updated_at,
      id,
    ]
  );

  return updated;
}

export async function updateCurrentKm(
  db: SQLiteDatabase,
  id: string,
  currentKm: number
): Promise<MaintenanceItem | null> {
  return updateMaintenanceItem(db, id, { current_km: currentKm });
}

export async function deleteMaintenanceItem(
  db: SQLiteDatabase,
  id: string
): Promise<void> {
  await db.runAsync('DELETE FROM maintenance_items WHERE id = ?', [id]);
}

export async function listMaintenanceLogs(
  db: SQLiteDatabase,
  itemId: string
): Promise<MaintenanceLog[]> {
  return db.getAllAsync<MaintenanceLog>(
    'SELECT * FROM maintenance_logs WHERE item_id = ? ORDER BY service_date DESC, created_at DESC',
    [itemId]
  );
}

export async function recordMaintenanceService(
  db: SQLiteDatabase,
  input: RecordMaintenanceServiceInput
): Promise<MaintenanceLog> {
  const now = nowISO();
  const log: MaintenanceLog = {
    id: generateId(),
    item_id: input.item_id,
    service_date: input.service_date,
    odometer_km: input.odometer_km ?? null,
    cost: input.cost ?? null,
    note: input.note?.trim() || null,
    created_at: now,
  };

  await db.withTransactionAsync(async () => {
    const existing = await db.getFirstAsync<MaintenanceItem>(
      'SELECT * FROM maintenance_items WHERE id = ?',
      [input.item_id]
    );
    if (!existing) {
      throw new Error('Item perawatan tidak ditemukan.');
    }

    await db.runAsync(
      `INSERT INTO maintenance_logs (
        id, item_id, service_date, odometer_km, cost, note, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        log.id,
        log.item_id,
        log.service_date,
        log.odometer_km,
        log.cost,
        log.note,
        log.created_at,
      ]
    );

    const nextLastKm =
      log.odometer_km !== null ? log.odometer_km : existing.last_service_km;
    const nextCurrentKm =
      log.odometer_km !== null &&
      (existing.current_km === null || log.odometer_km > existing.current_km)
        ? log.odometer_km
        : existing.current_km;

    await db.runAsync(
      `UPDATE maintenance_items
       SET last_service_date = ?, last_service_km = ?, current_km = ?, updated_at = ?
       WHERE id = ?`,
      [log.service_date, nextLastKm, nextCurrentKm, now, input.item_id]
    );
  });

  return log;
}

export async function deleteMaintenanceLog(
  db: SQLiteDatabase,
  logId: string
): Promise<void> {
  await db.runAsync('DELETE FROM maintenance_logs WHERE id = ?', [logId]);
}
