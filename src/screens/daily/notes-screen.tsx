import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Badge, Card, EmptyState } from '@/components';
import {
  createNote,
  deleteNote,
  listNotes,
  togglePinNote,
  updateNote,
} from '@/db/repositories/note-repository';
import { colors, radius, spacing, typography } from '@/theme';
import type { Note } from '@/types/note';
import { formatDisplayDateTime } from '@/utils/date';

type SaveStatus = 'idle' | 'saving' | 'saved';

const AUTOSAVE_DELAY_MS = 600;

function formatNoteTimestamp(iso: string): string {
  return formatDisplayDateTime(iso);
}

export function NotesScreen() {
  const db = useSQLiteContext();
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Editor modal state
  const [editorVisible, setEditorVisible] = useState(false);
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');

  // Refs to avoid stale closures in debounced autosave and flush-on-close
  const activeNoteIdRef = useRef<string | null>(null);
  const titleRef = useRef('');
  const contentRef = useRef('');
  const isPinnedRef = useRef(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isDirtyRef = useRef(false);

  const loadNotes = useCallback(async () => {
    try {
      const data = await listNotes(db, search);
      setNotes(data);
    } finally {
      setLoading(false);
    }
  }, [db, search]);

  useFocusEffect(
    useCallback(() => {
      void loadNotes();
    }, [loadNotes])
  );

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  const pinnedNotes = useMemo(
    () => notes.filter((note) => note.is_pinned === 1),
    [notes]
  );
  const otherNotes = useMemo(
    () => notes.filter((note) => note.is_pinned !== 1),
    [notes]
  );

  const clearSaveTimer = () => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
  };

  const persistDraft = useCallback(async () => {
    clearSaveTimer();
    const currentId = activeNoteIdRef.current;
    const currentTitle = titleRef.current;
    const currentContent = contentRef.current;
    const currentPinned = isPinnedRef.current;

    if (!currentId) {
      if (!currentTitle.trim() && !currentContent.trim()) {
        isDirtyRef.current = false;
        setSaveStatus('idle');
        return;
      }

      const created = await createNote(db, {
        title: currentTitle,
        content: currentContent,
        is_pinned: currentPinned,
      });
      activeNoteIdRef.current = created.id;
      setActiveNoteId(created.id);
      isDirtyRef.current = false;
      setSaveStatus('saved');
      return;
    }

    await updateNote(db, currentId, {
      title: currentTitle,
      content: currentContent,
      is_pinned: currentPinned,
    });
    isDirtyRef.current = false;
    setSaveStatus('saved');
  }, [db]);

  const scheduleAutosave = useCallback(() => {
    clearSaveTimer();
    isDirtyRef.current = true;
    setSaveStatus('saving');
    saveTimerRef.current = setTimeout(() => {
      void persistDraft();
    }, AUTOSAVE_DELAY_MS);
  }, [persistDraft]);

  const openNewNote = () => {
    clearSaveTimer();
    activeNoteIdRef.current = null;
    titleRef.current = '';
    contentRef.current = '';
    isPinnedRef.current = false;
    isDirtyRef.current = false;

    setActiveNoteId(null);
    setTitle('');
    setContent('');
    setIsPinned(false);
    setSaveStatus('idle');
    setEditorVisible(true);
  };

  const openEditNote = (note: Note) => {
    clearSaveTimer();
    activeNoteIdRef.current = note.id;
    titleRef.current = note.title ?? '';
    contentRef.current = note.content;
    isPinnedRef.current = note.is_pinned === 1;
    isDirtyRef.current = false;

    setActiveNoteId(note.id);
    setTitle(note.title ?? '');
    setContent(note.content);
    setIsPinned(note.is_pinned === 1);
    setSaveStatus('saved');
    setEditorVisible(true);
  };

  const handleCloseEditor = async () => {
    clearSaveTimer();
    if (isDirtyRef.current) {
      await persistDraft();
    }
    setEditorVisible(false);
    await loadNotes();
  };

  const handleTitleChange = (value: string) => {
    titleRef.current = value;
    setTitle(value);
    scheduleAutosave();
  };

  const handleContentChange = (value: string) => {
    contentRef.current = value;
    setContent(value);
    scheduleAutosave();
  };

  const handleToggleEditorPin = async () => {
    const nextPinned = !isPinnedRef.current;
    isPinnedRef.current = nextPinned;
    setIsPinned(nextPinned);

    if (activeNoteIdRef.current) {
      setSaveStatus('saving');
      await updateNote(db, activeNoteIdRef.current, { is_pinned: nextPinned });
      setSaveStatus('saved');
    } else if (titleRef.current.trim() || contentRef.current.trim()) {
      await persistDraft();
    }
  };

  const handleToggleCardPin = async (note: Note) => {
    await togglePinNote(db, note.id);
    await loadNotes();
  };

  const handleDeleteNote = (note: Note) => {
    const label = note.title?.trim() || 'catatan ini';
    Alert.alert('Hapus Catatan', `Hapus "${label}"?`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: async () => {
          await deleteNote(db, note.id);
          await loadNotes();
        },
      },
    ]);
  };

  const handleDeleteFromEditor = () => {
    const currentId = activeNoteIdRef.current;
    if (!currentId) {
      clearSaveTimer();
      setEditorVisible(false);
      return;
    }

    Alert.alert('Hapus Catatan', 'Yakin ingin menghapus catatan ini?', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: async () => {
          clearSaveTimer();
          isDirtyRef.current = false;
          await deleteNote(db, currentId);
          setEditorVisible(false);
          await loadNotes();
        },
      },
    ]);
  };

  const renderNoteCard = (note: Note) => {
    const hasTitle = Boolean(note.title && note.title.trim().length > 0);
    const hasContent = note.content.trim().length > 0;

    return (
      <Card
        key={note.id}
        onPress={() => openEditNote(note)}
        style={[styles.noteCard, note.is_pinned === 1 && styles.pinnedCard]}
      >
        <View style={styles.noteHeader}>
          <View style={styles.noteTitleRow}>
            {note.is_pinned === 1 ? (
              <Ionicons
                name="pin"
                size={15}
                color={colors.primary}
                style={styles.pinBadgeIcon}
              />
            ) : null}
            <Text
              style={[styles.noteTitle, !hasTitle && styles.untitledText]}
              numberOfLines={1}
            >
              {hasTitle ? note.title : 'Tanpa Judul'}
            </Text>
          </View>

          <View style={styles.cardActions}>
            <Pressable
              onPress={() => void handleToggleCardPin(note)}
              hitSlop={8}
              style={styles.iconButton}
              accessibilityLabel={note.is_pinned === 1 ? 'Lepas pin' : 'Sematkan'}
            >
              <Ionicons
                name={note.is_pinned === 1 ? 'pin' : 'pin-outline'}
                size={18}
                color={note.is_pinned === 1 ? colors.primary : colors.textMuted}
              />
            </Pressable>
            <Pressable
              onPress={() => handleDeleteNote(note)}
              hitSlop={8}
              style={styles.iconButton}
              accessibilityLabel="Hapus catatan"
            >
              <Ionicons name="trash-outline" size={18} color={colors.danger} />
            </Pressable>
          </View>
        </View>

        <Text
          style={[styles.notePreview, !hasContent && styles.emptyPreviewText]}
          numberOfLines={3}
        >
          {hasContent ? note.content.trim() : 'Catatan kosong'}
        </Text>

        <View style={styles.noteFooter}>
          <Text style={styles.timestampText}>
            Diubah {formatNoteTimestamp(note.updated_at)}
          </Text>
          {note.is_pinned === 1 ? (
            <Badge label="Disematkan" variant="primary" />
          ) : null}
        </View>
      </Card>
    );
  };

  const saveStatusLabel =
    saveStatus === 'saving'
      ? 'Menyimpan...'
      : saveStatus === 'saved'
        ? 'Tersimpan'
        : 'Catatan Baru';

  return (
    <View style={styles.container}>
      <View style={styles.searchContainer}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Cari judul atau isi catatan..."
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
          />
          {search.length > 0 ? (
            <Pressable onPress={() => setSearch('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {loading ? null : notes.length === 0 ? (
          <EmptyState
            icon="document-text-outline"
            title={search.trim() ? 'Catatan tidak ditemukan' : 'Belum ada catatan'}
            description={
              search.trim()
                ? 'Coba kata kunci lain untuk mencari catatanmu.'
                : 'Tap tombol + atau tombol di bawah untuk membuat catatan cepat dengan autosave.'
            }
            actionLabel={search.trim() ? 'Hapus Pencarian' : 'Buat Catatan'}
            onAction={search.trim() ? () => setSearch('') : openNewNote}
          />
        ) : (
          <>
            {pinnedNotes.length > 0 ? (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>
                  Disematkan ({pinnedNotes.length})
                </Text>
                {pinnedNotes.map(renderNoteCard)}
              </View>
            ) : null}

            {otherNotes.length > 0 ? (
              <View style={styles.section}>
                {pinnedNotes.length > 0 ? (
                  <Text style={styles.sectionTitle}>
                    Lainnya ({otherNotes.length})
                  </Text>
                ) : null}
                {otherNotes.map(renderNoteCard)}
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

      <Pressable
        onPress={openNewNote}
        style={styles.fab}
        accessibilityLabel="Tambah catatan baru"
      >
        <Ionicons name="add" size={28} color={colors.white} />
      </Pressable>

      <Modal
        visible={editorVisible}
        animationType="slide"
        onRequestClose={() => void handleCloseEditor()}
      >
        <SafeAreaView style={styles.editorSafeArea} edges={['top', 'bottom']}>
          <KeyboardAvoidingView
            style={styles.editorContainer}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <View style={styles.editorToolbar}>
              <Pressable
                onPress={() => void handleCloseEditor()}
                style={styles.toolbarBackButton}
                hitSlop={8}
              >
                <Ionicons name="arrow-back" size={22} color={colors.textPrimary} />
                <Text style={styles.toolbarBackText}>Selesai</Text>
              </Pressable>

              <View style={styles.toolbarRight}>
                <View style={styles.statusPill}>
                  <Ionicons
                    name={
                      saveStatus === 'saving'
                        ? 'sync-outline'
                        : saveStatus === 'saved'
                          ? 'checkmark-circle-outline'
                          : 'create-outline'
                    }
                    size={14}
                    color={
                      saveStatus === 'saved' ? colors.success : colors.textMuted
                    }
                  />
                  <Text
                    style={[
                      styles.statusText,
                      saveStatus === 'saved' && styles.statusTextSaved,
                    ]}
                  >
                    {saveStatusLabel}
                  </Text>
                </View>

                <Pressable
                  onPress={() => void handleToggleEditorPin()}
                  hitSlop={8}
                  style={[
                    styles.toolbarIconBtn,
                    isPinned && styles.toolbarIconBtnActive,
                  ]}
                  accessibilityLabel={isPinned ? 'Lepas pin' : 'Sematkan'}
                >
                  <Ionicons
                    name={isPinned ? 'pin' : 'pin-outline'}
                    size={20}
                    color={isPinned ? colors.primary : colors.textSecondary}
                  />
                </Pressable>

                {activeNoteId ? (
                  <Pressable
                    onPress={handleDeleteFromEditor}
                    hitSlop={8}
                    style={styles.toolbarIconBtn}
                    accessibilityLabel="Hapus catatan"
                  >
                    <Ionicons
                      name="trash-outline"
                      size={20}
                      color={colors.danger}
                    />
                  </Pressable>
                ) : null}
              </View>
            </View>

            <View style={styles.editorBody}>
              <TextInput
                value={title}
                onChangeText={handleTitleChange}
                placeholder="Judul catatan (opsional)"
                placeholderTextColor={colors.textMuted}
                style={styles.titleInput}
                returnKeyType="next"
              />
              <View style={styles.editorDivider} />
              <TextInput
                value={content}
                onChangeText={handleContentChange}
                placeholder="Tulis catatan di sini... Perubahan tersimpan otomatis."
                placeholderTextColor={colors.textMuted}
                style={styles.contentInput}
                multiline
                textAlignVertical="top"
                autoFocus={!activeNoteId}
              />
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  searchContainer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
    backgroundColor: colors.background,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: Platform.OS === 'ios' ? spacing.sm + 2 : spacing.xs,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: colors.textPrimary,
    paddingVertical: spacing.xs,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: 96,
    gap: spacing.md,
  },
  section: {
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.caption,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: spacing.xs,
  },
  noteCard: {
    gap: spacing.sm,
  },
  pinnedCard: {
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  noteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  noteTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  pinBadgeIcon: {
    marginTop: 1,
  },
  noteTitle: {
    ...typography.subtitle,
    flex: 1,
  },
  untitledText: {
    color: colors.textMuted,
    fontWeight: '500',
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  iconButton: {
    padding: spacing.xs,
    borderRadius: radius.sm,
  },
  notePreview: {
    ...typography.body,
  },
  emptyPreviewText: {
    color: colors.textMuted,
    fontStyle: 'italic',
  },
  noteFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
  },
  timestampText: {
    ...typography.caption,
    fontWeight: '500',
  },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.lg,
    width: 56,
    height: 56,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  editorSafeArea: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  editorContainer: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  editorToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  toolbarBackButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  toolbarBackText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  toolbarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceMuted,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
  },
  statusTextSaved: {
    color: colors.success,
  },
  toolbarIconBtn: {
    padding: spacing.xs + 2,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceMuted,
  },
  toolbarIconBtnActive: {
    backgroundColor: colors.primarySoft,
  },
  editorBody: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
  },
  titleInput: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
    paddingVertical: spacing.sm,
  },
  editorDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.xs,
  },
  contentInput: {
    flex: 1,
    fontSize: 15,
    lineHeight: 22,
    color: colors.textPrimary,
    paddingTop: spacing.sm,
  },
});
