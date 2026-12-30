import type { SQLiteDatabase } from 'expo-sqlite';
import type { CreateJobInput, Job, JobStatus, UpdateJobInput } from '@/types/job';
import { nowISO } from '@/utils/date';
import { generateId } from '@/utils/uuid';

export interface ListJobsFilter {
  status?: JobStatus | 'all';
  search?: string;
}

export async function listJobs(db: SQLiteDatabase, filter?: ListJobsFilter): Promise<Job[]> {
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (filter?.status && filter.status !== 'all') {
    conditions.push('status = ?');
    params.push(filter.status);
  }

  const trimmedSearch = filter?.search?.trim();
  if (trimmedSearch) {
    conditions.push('(LOWER(company) LIKE ? OR LOWER(position) LIKE ?)');
    const pattern = `%${trimmedSearch.toLowerCase()}%`;
    params.push(pattern, pattern);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return db.getAllAsync<Job>(
    `SELECT * FROM jobs ${whereClause} ORDER BY created_at DESC`,
    params
  );
}

export async function getJobById(db: SQLiteDatabase, id: string): Promise<Job | null> {
  return db.getFirstAsync<Job>('SELECT * FROM jobs WHERE id = ?', [id]);
}

export async function createJob(db: SQLiteDatabase, input: CreateJobInput): Promise<Job> {
  const now = nowISO();
  const job: Job = {
    id: generateId(),
    company: input.company.trim(),
    position: input.position.trim(),
    platform_url: input.platform_url?.trim() || null,
    work_mode: input.work_mode ?? 'onsite',
    location: input.location?.trim() || null,
    status: input.status ?? 'saved',
    applied_date: input.applied_date?.trim() || null,
    hr_contact: input.hr_contact?.trim() || null,
    created_at: now,
    updated_at: now,
  };

  await db.runAsync(
    `INSERT INTO jobs (
      id, company, position, platform_url, work_mode, location,
      status, applied_date, hr_contact, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      job.id,
      job.company,
      job.position,
      job.platform_url,
      job.work_mode,
      job.location,
      job.status,
      job.applied_date,
      job.hr_contact,
      job.created_at,
      job.updated_at,
    ]
  );

  return job;
}

export async function updateJob(
  db: SQLiteDatabase,
  id: string,
  input: UpdateJobInput
): Promise<Job | null> {
  const existing = await getJobById(db, id);
  if (!existing) {
    return null;
  }

  const updated: Job = {
    ...existing,
    company: input.company !== undefined ? input.company.trim() : existing.company,
    position: input.position !== undefined ? input.position.trim() : existing.position,
    platform_url:
      input.platform_url !== undefined ? input.platform_url?.trim() || null : existing.platform_url,
    work_mode: input.work_mode ?? existing.work_mode,
    location: input.location !== undefined ? input.location?.trim() || null : existing.location,
    status: input.status ?? existing.status,
    applied_date:
      input.applied_date !== undefined ? input.applied_date?.trim() || null : existing.applied_date,
    hr_contact:
      input.hr_contact !== undefined ? input.hr_contact?.trim() || null : existing.hr_contact,
    updated_at: nowISO(),
  };

  await db.runAsync(
    `UPDATE jobs SET
      company = ?, position = ?, platform_url = ?, work_mode = ?,
      location = ?, status = ?, applied_date = ?, hr_contact = ?, updated_at = ?
    WHERE id = ?`,
    [
      updated.company,
      updated.position,
      updated.platform_url,
      updated.work_mode,
      updated.location,
      updated.status,
      updated.applied_date,
      updated.hr_contact,
      updated.updated_at,
      id,
    ]
  );

  return updated;
}

export async function updateJobStatus(
  db: SQLiteDatabase,
  id: string,
  status: JobStatus
): Promise<Job | null> {
  return updateJob(db, id, { status });
}

export async function deleteJob(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('DELETE FROM jobs WHERE id = ?', [id]);
}
