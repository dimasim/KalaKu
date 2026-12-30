import type { SQLiteDatabase } from 'expo-sqlite';
import type { CreateNoteInput, Note, UpdateNoteInput } from '@/types/note';
import { nowISO } from '@/utils/date';
import { generateId } from '@/utils/uuid';

function toPinInt(value: boolean | number | undefined): number {
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value === 'number') return value ? 1 : 0;
  return 0;
}

export async function listNotes(db: SQLiteDatabase, search?: string): Promise<Note[]> {
  const trimmed = search?.trim();
  if (trimmed) {
    const pattern = `%${trimmed.toLowerCase()}%`;
    return db.getAllAsync<Note>(
      `SELECT * FROM notes
       WHERE LOWER(COALESCE(title, '')) LIKE ? OR LOWER(content) LIKE ?
       ORDER BY is_pinned DESC, updated_at DESC`,
      [pattern, pattern]
    );
  }

  return db.getAllAsync<Note>(
    'SELECT * FROM notes ORDER BY is_pinned DESC, updated_at DESC'
  );
}

export async function getNoteById(db: SQLiteDatabase, id: string): Promise<Note | null> {
  return db.getFirstAsync<Note>('SELECT * FROM notes WHERE id = ?', [id]);
}

export async function createNote(db: SQLiteDatabase, input: CreateNoteInput): Promise<Note> {
  const now = nowISO();
  const note: Note = {
    id: generateId(),
    title: input.title?.trim() || null,
    content: input.content,
    is_pinned: toPinInt(input.is_pinned),
    created_at: now,
    updated_at: now,
  };

  await db.runAsync(
    `INSERT INTO notes (id, title, content, is_pinned, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [note.id, note.title, note.content, note.is_pinned, note.created_at, note.updated_at]
  );

  return note;
}

export async function updateNote(
  db: SQLiteDatabase,
  id: string,
  input: UpdateNoteInput
): Promise<Note | null> {
  const existing = await getNoteById(db, id);
  if (!existing) {
    return null;
  }

  const updated: Note = {
    ...existing,
    title: input.title !== undefined ? input.title?.trim() || null : existing.title,
    content: input.content !== undefined ? input.content : existing.content,
    is_pinned:
      input.is_pinned !== undefined ? toPinInt(input.is_pinned) : existing.is_pinned,
    updated_at: nowISO(),
  };

  await db.runAsync(
    `UPDATE notes
     SET title = ?, content = ?, is_pinned = ?, updated_at = ?
     WHERE id = ?`,
    [updated.title, updated.content, updated.is_pinned, updated.updated_at, id]
  );

  return updated;
}

export async function togglePinNote(db: SQLiteDatabase, id: string): Promise<Note | null> {
  const existing = await getNoteById(db, id);
  if (!existing) {
    return null;
  }

  const nextPinned = existing.is_pinned === 1 ? 0 : 1;
  return updateNote(db, id, { is_pinned: nextPinned });
}

export async function deleteNote(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('DELETE FROM notes WHERE id = ?', [id]);
}
