export type JobWorkMode = 'onsite' | 'hybrid' | 'remote';

export type JobStatus =
  | 'saved'
  | 'applied'
  | 'hr_interview'
  | 'technical_test'
  | 'user_interview'
  | 'offering'
  | 'rejected';

export interface Job {
  id: string;
  company: string;
  position: string;
  platform_url: string | null;
  work_mode: JobWorkMode;
  location: string | null;
  status: JobStatus;
  applied_date: string | null;
  hr_contact: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateJobInput {
  company: string;
  position: string;
  platform_url?: string | null;
  work_mode?: JobWorkMode;
  location?: string | null;
  status?: JobStatus;
  applied_date?: string | null;
  hr_contact?: string | null;
}

export interface UpdateJobInput {
  company?: string;
  position?: string;
  platform_url?: string | null;
  work_mode?: JobWorkMode;
  location?: string | null;
  status?: JobStatus;
  applied_date?: string | null;
  hr_contact?: string | null;
}
