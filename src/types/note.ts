export interface Note {
  id: string;
  title: string | null;
  content: string;
  is_pinned: number;
  created_at: string;
  updated_at: string;
}

export interface CreateNoteInput {
  title?: string | null;
  content: string;
  is_pinned?: boolean | number;
}

export interface UpdateNoteInput {
  title?: string | null;
  content?: string;
  is_pinned?: boolean | number;
}
