export type MaintenanceCategory = 'vehicle' | 'home' | 'electronics' | 'other';

export type MaintenanceStatus = 'safe' | 'soon' | 'due';

export interface MaintenanceItem {
  id: string;
  name: string;
  category: MaintenanceCategory;
  current_km: number | null;
  last_service_km: number | null;
  interval_km: number | null;
  last_service_date: string | null;
  interval_days: number | null;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export interface MaintenanceLog {
  id: string;
  item_id: string;
  service_date: string;
  odometer_km: number | null;
  cost: number | null;
  note: string | null;
  created_at: string;
}

export interface CreateMaintenanceItemInput {
  name: string;
  category: MaintenanceCategory;
  current_km?: number | null;
  last_service_km?: number | null;
  interval_km?: number | null;
  last_service_date?: string | null;
  interval_days?: number | null;
  note?: string | null;
}

export interface UpdateMaintenanceItemInput {
  name?: string;
  category?: MaintenanceCategory;
  current_km?: number | null;
  last_service_km?: number | null;
  interval_km?: number | null;
  last_service_date?: string | null;
  interval_days?: number | null;
  note?: string | null;
}

export interface RecordMaintenanceServiceInput {
  item_id: string;
  service_date: string;
  odometer_km?: number | null;
  cost?: number | null;
  note?: string | null;
}

export interface MaintenanceStatusInfo {
  status: MaintenanceStatus;
  label: string;
  kmUsed: number | null;
  kmRemaining: number | null;
  nextServiceKm: number | null;
  daysElapsed: number | null;
  daysRemaining: number | null;
  nextServiceDate: string | null;
  progressRatio: number;
  summaryText: string;
}

export interface MaintenanceItemWithStatus extends MaintenanceItem {
  statusInfo: MaintenanceStatusInfo;
}
