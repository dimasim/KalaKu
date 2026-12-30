import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSQLiteContext } from 'expo-sqlite';

import {
  BackupRestoreCard,
  Badge,
  Card,
  type BadgeVariant,
} from '@/components';
import { toggleHabitCompletion } from '@/db/repositories/habit-repository';
import {
  formatFullIndonesianDate,
  getPinnedNotePreview,
  getTimeGreeting,
  loadDashboardData,
} from '@/services/dashboard-service';
import { colors, radius, spacing, typography } from '@/theme';
import type {
  DashboardAttentionItem,
  DashboardAttentionKind,
  DashboardData,
} from '@/types/dashboard';
import type { HabitWithStatus } from '@/types/habit';
import type { WishlistPriority } from '@/types/wishlist';
import { formatRupiah } from '@/utils/currency';
import { todayISODate } from '@/utils/date';

interface QuickActionConfig {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  href:
    | '/finance/expenses'
    | '/daily/habits'
    | '/daily/maintenance'
    | '/daily/notes';
}

const QUICK_ACTIONS: readonly QuickActionConfig[] = [
  {
    label: '+ Expense',
    icon: 'add-circle-outline',
    href: '/finance/expenses',
  },
  {
    label: 'Habit',
    icon: 'checkbox-outline',
    href: '/daily/habits',
  },
  {
    label: 'Servis',
    icon: 'construct-outline',
    href: '/daily/maintenance',
  },
  {
    label: 'Catatan',
    icon: 'document-text-outline',
    href: '/daily/notes',
  },
];

const ATTENTION_KIND_META: Record<
  DashboardAttentionKind,
  {
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    tint: string;
    bg: string;
  }
> = {
  subscription: {
    label: 'Tagihan',
    icon: 'repeat-outline',
    tint: colors.primary,
    bg: colors.primarySoft,
  },
  debt: {
    label: 'Utang/Piutang',
    icon: 'swap-horizontal-outline',
    tint: colors.warning,
    bg: colors.warningSoft,
  },
  maintenance: {
    label: 'Servis',
    icon: 'construct-outline',
    tint: colors.danger,
    bg: colors.dangerSoft,
  },
};

const WISHLIST_PRIORITY_BADGE: Record<
  WishlistPriority,
  { label: string; variant: BadgeVariant }
> = {
  high: { label: 'High', variant: 'danger' },
  medium: { label: 'Medium', variant: 'warning' },
  low: { label: 'Low', variant: 'neutral' },
};

export function HomeScreen() {
  const db = useSQLiteContext();

  const [data, setData] = useState<DashboardData | null>(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [togglingHabitId, setTogglingHabitId] = useState<string | null>(null);
  const [greeting, setGreeting] = useState(() => getTimeGreeting());
  const [todayLabel, setTodayLabel] = useState(() =>
    formatFullIndonesianDate(todayISODate())
  );

  const fetchDashboard = useCallback(async () => {
    const today = todayISODate();
    setGreeting(getTimeGreeting());
    setTodayLabel(formatFullIndonesianDate(today));

    try {
      const snapshot = await loadDashboardData(db, today);
      setData(snapshot);
      setErrorMessage(null);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Gagal memuat ringkasan dashboard.';
      setErrorMessage(message);
    } finally {
      setInitialLoading(false);
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      void fetchDashboard();
    }, [fetchDashboard])
  );

  const handlePullRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchDashboard();
    setRefreshing(false);
  }, [fetchDashboard]);

  const handleToggleHabit = useCallback(
    async (habit: HabitWithStatus) => {
      if (togglingHabitId) return;
      setTogglingHabitId(habit.id);
      try {
        await toggleHabitCompletion(db, habit.id, todayISODate());
        await fetchDashboard();
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Gagal memperbarui status habit.';
        setErrorMessage(message);
      } finally {
        setTogglingHabitId(null);
      }
    },
    [db, fetchDashboard, togglingHabitId]
  );

  const handleRestoreSuccess = useCallback(() => {
    void fetchDashboard();
  }, [fetchDashboard]);

  const todayTotal = data?.expenses.todayTotal ?? 0;
  const todayCount = data?.expenses.todayCount ?? 0;
  const monthTotal = data?.expenses.monthTotal ?? 0;
  const monthLabel = data?.expenses.monthLabel ?? 'Bulan Ini';
  const totalAttentionCount = data?.totalAttentionCount ?? 0;

  const hasDangerAttention =
    data?.attentionItems.some((item) => item.badgeVariant === 'danger') ?? false;

  const habitProgressRatio =
    data && data.habits.totalActive > 0
      ? data.habits.completedToday / data.habits.totalActive
      : 0;

  const allHabitsDone =
    data !== null &&
    data.habits.totalActive > 0 &&
    data.habits.completedToday === data.habits.totalActive;

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      contentInsetAdjustmentBehavior="automatic"
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void handlePullRefresh()}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }
    >
      {/* ZONA 1: HERO "HARI INI" & QUICK ACTIONS */}
      <View style={styles.heroCard}>
        <View style={styles.heroHeader}>
          <View style={styles.heroDateBlock}>
            <Text style={styles.heroGreeting}>{greeting}</Text>
            <Text style={styles.heroDate}>{todayLabel}</Text>
          </View>

          <View
            style={[
              styles.heroPill,
              totalAttentionCount > 0
                ? styles.heroPillAlert
                : styles.heroPillSafe,
            ]}
          >
            <Ionicons
              name={
                totalAttentionCount > 0
                  ? 'alert-circle'
                  : 'checkmark-circle'
              }
              size={14}
              color={colors.white}
            />
            <Text style={styles.heroPillText}>
              {totalAttentionCount > 0
                ? `${totalAttentionCount} Perlu Perhatian`
                : 'Jadwal Aman'}
            </Text>
          </View>
        </View>

        <View style={styles.expenseMetricsRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Lihat pengeluaran hari ini"
            onPress={() => router.push('/finance/expenses')}
            style={({ pressed }) => [
              styles.expenseMetricBox,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.expenseMetricLabel}>Pengeluaran Hari Ini</Text>
            <Text
              selectable
              style={styles.expenseMetricValue}
              numberOfLines={1}
            >
              {formatRupiah(todayTotal)}
            </Text>
            <Text style={styles.expenseMetricCaption}>
              {todayCount > 0 ? `${todayCount} transaksi` : 'Belum ada catatan'}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Lihat pengeluaran bulan ini"
            onPress={() => router.push('/finance/expenses')}
            style={({ pressed }) => [
              styles.expenseMetricBox,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.expenseMetricLabel}>Pengeluaran Bulan Ini</Text>
            <Text
              selectable
              style={styles.expenseMetricValue}
              numberOfLines={1}
            >
              {formatRupiah(monthTotal)}
            </Text>
            <Text style={styles.expenseMetricCaption} numberOfLines={1}>
              {monthLabel}
            </Text>
          </Pressable>
        </View>

        <View style={styles.quickActionsRow}>
          {QUICK_ACTIONS.map((action) => (
            <Pressable
              key={action.href}
              accessibilityRole="button"
              accessibilityLabel={action.label}
              onPress={() => router.push(action.href)}
              style={({ pressed }) => [
                styles.quickActionBtn,
                pressed && styles.quickActionPressed,
              ]}
            >
              <Ionicons name={action.icon} size={18} color={colors.white} />
              <Text style={styles.quickActionLabel} numberOfLines={1}>
                {action.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* ERROR BANNER */}
      {errorMessage ? (
        <Card style={styles.errorCard}>
          <View style={styles.errorRow}>
            <Ionicons
              name="alert-circle-outline"
              size={20}
              color={colors.danger}
            />
            <Text selectable style={styles.errorText}>
              {errorMessage}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => void fetchDashboard()}
            style={({ pressed }) => [
              styles.retryButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.retryButtonText}>Muat Ulang</Text>
          </Pressable>
        </Card>
      ) : null}

      {/* INITIAL LOADING */}
      {initialLoading && !data ? (
        <Card style={styles.loadingCard}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={styles.loadingText}>
            Menyiapkan ringkasan Hari Ini...
          </Text>
        </Card>
      ) : null}

      {/* FRESH INSTALL ONBOARDING */}
      {data && !data.hasAnyUserData ? (
        <Card style={styles.onboardingCard}>
          <View style={styles.onboardingHeader}>
            <View style={styles.onboardingIconBox}>
              <Ionicons
                name="sparkles-outline"
                size={22}
                color={colors.primary}
              />
            </View>
            <View style={styles.onboardingTitleBlock}>
              <Text style={styles.onboardingTitle}>Mulai Gunakan KalaKu</Text>
              <Text style={styles.onboardingSubtitle}>
                100% offline, cepat, dan tersimpan aman di perangkat ini.
              </Text>
            </View>
          </View>

          <Text style={styles.onboardingBody}>
            Gunakan tombol pintas di atas untuk mencatat pengeluaran pertama,
            membuat habit harian, atau menjadwalkan servis kendaraan. Jika kamu
            pindah dari perangkat lama, pulihkan data langsung lewat kartu{' '}
            <Text style={styles.onboardingBold}>Import JSON</Text> di bawah.
          </Text>
        </Card>
      ) : null}

      {/* ACTIVE DASHBOARD ZONES (2..5) */}
      {data && data.hasAnyUserData ? (
        <>
          {/* ZONA 2: PERLU PERHATIAN SEGERA */}
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Perlu Perhatian Segera</Text>
              <Badge
                label={
                  totalAttentionCount === 0
                    ? 'Aman'
                    : `${totalAttentionCount} Item`
                }
                variant={
                  totalAttentionCount === 0
                    ? 'success'
                    : hasDangerAttention
                      ? 'danger'
                      : 'warning'
                }
              />
            </View>

            {data.attentionItems.length === 0 ? (
              <View style={styles.safeBanner}>
                <Ionicons
                  name="checkmark-circle"
                  size={20}
                  color={colors.success}
                />
                <Text style={styles.safeBannerText}>
                  Tidak ada tagihan, utang, atau jadwal servis mendesak dalam 7
                  hari ke depan.
                </Text>
              </View>
            ) : (
              <Card style={styles.listCard}>
                {data.attentionItems.map(
                  (item: DashboardAttentionItem, index: number) => {
                    const meta = ATTENTION_KIND_META[item.kind];
                    return (
                      <Pressable
                        key={item.id}
                        accessibilityRole="button"
                        onPress={() => router.push(item.targetRoute)}
                        style={({ pressed }) => [
                          styles.attentionRow,
                          index > 0 && styles.rowDivider,
                          pressed && styles.pressed,
                        ]}
                      >
                        <View
                          style={[
                            styles.attentionIconBox,
                            { backgroundColor: meta.bg },
                          ]}
                        >
                          <Ionicons
                            name={meta.icon}
                            size={18}
                            color={meta.tint}
                          />
                        </View>

                        <View style={styles.attentionInfo}>
                          <View style={styles.attentionTitleRow}>
                            <Text style={styles.attentionKindTag}>
                              {meta.label}
                            </Text>
                            <Text
                              style={styles.attentionTitle}
                              numberOfLines={1}
                            >
                              {item.title}
                            </Text>
                          </View>
                          <Text
                            style={styles.attentionSubtitle}
                            numberOfLines={1}
                          >
                            {item.amount !== undefined
                              ? `${formatRupiah(item.amount)} • ${item.subtitle}`
                              : item.subtitle}
                          </Text>
                        </View>

                        <Badge
                          label={item.badgeLabel}
                          variant={item.badgeVariant}
                        />
                      </Pressable>
                    );
                  }
                )}

                {totalAttentionCount > data.attentionItems.length ? (
                  <View style={styles.moreFooter}>
                    <Text style={styles.moreFooterText}>
                      +{totalAttentionCount - data.attentionItems.length} item
                      lainnya mendekati jadwal
                    </Text>
                  </View>
                ) : null}
              </Card>
            )}
          </View>

          {/* ZONA 3: HABIT HARI INI */}
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleGroup}>
                <Text style={styles.sectionTitle}>Habit Hari Ini</Text>
                {data.habits.totalActive > 0 ? (
                  <Badge
                    label={`${data.habits.completedToday}/${data.habits.totalActive} Selesai`}
                    variant={allHabitsDone ? 'success' : 'primary'}
                  />
                ) : null}
              </View>

              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/daily/habits')}
                hitSlop={8}
              >
                <Text style={styles.sectionLink}>
                  {data.habits.totalActive > 0 ? 'Lihat Semua' : '+ Buat Habit'}
                </Text>
              </Pressable>
            </View>

            {data.habits.totalActive === 0 ? (
              <Card
                style={styles.compactPromptCard}
                onPress={() => router.push('/daily/habits')}
              >
                <View style={styles.compactPromptLeft}>
                  <Ionicons
                    name="checkbox-outline"
                    size={20}
                    color={colors.primary}
                  />
                  <Text style={styles.compactPromptText}>
                    Belum ada kebiasaan aktif. Buat checklist harian pertamamu.
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={colors.textMuted}
                />
              </Card>
            ) : (
              <Card style={styles.habitCard}>
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      allHabitsDone && styles.progressFillSuccess,
                      { width: `${Math.round(habitProgressRatio * 100)}%` },
                    ]}
                  />
                </View>

                <View style={styles.habitList}>
                  {data.habits.items.map((habit, index) => {
                    const isBusy = togglingHabitId === habit.id;
                    return (
                      <Pressable
                        key={habit.id}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: habit.completedToday }}
                        disabled={isBusy}
                        onPress={() => void handleToggleHabit(habit)}
                        style={({ pressed }) => [
                          styles.habitRow,
                          index > 0 && styles.rowDivider,
                          pressed && styles.pressed,
                        ]}
                      >
                        <Ionicons
                          name={
                            habit.completedToday
                              ? 'checkmark-circle'
                              : 'ellipse-outline'
                          }
                          size={24}
                          color={
                            habit.completedToday
                              ? colors.success
                              : colors.textMuted
                          }
                        />
                        <View style={styles.habitInfo}>
                          <Text
                            style={[
                              styles.habitName,
                              habit.completedToday && styles.habitNameDone,
                            ]}
                            numberOfLines={1}
                          >
                            {habit.name}
                          </Text>
                          <Text style={styles.habitMeta}>
                            {habit.frequency === 'weekly'
                              ? 'Mingguan'
                              : 'Harian'}
                          </Text>
                        </View>

                        <View style={styles.streakPill}>
                          <Ionicons
                            name="flame"
                            size={14}
                            color={
                              habit.currentStreak > 0
                                ? colors.warning
                                : colors.textMuted
                            }
                          />
                          <Text style={styles.streakText}>
                            {habit.currentStreak}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>

                {data.habits.totalActive > data.habits.items.length ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => router.push('/daily/habits')}
                    style={styles.cardFooterLink}
                  >
                    <Text style={styles.sectionLink}>
                      Lihat semua ({data.habits.totalActive}) habit →
                    </Text>
                  </Pressable>
                ) : null}
              </Card>
            )}
          </View>

          {/* ZONA 4: SNAPSHOT KEUANGAN & WISHLIST */}
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Snapshot Keuangan</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/(tabs)/finance')}
                hitSlop={8}
              >
                <Text style={styles.sectionLink}>Hub Keuangan</Text>
              </Pressable>
            </View>

            <View style={styles.gridTwoCol}>
              {/* Kartu Utang vs Piutang */}
              <Card
                style={styles.halfCard}
                onPress={() => router.push('/finance/debts')}
              >
                <View style={styles.miniCardHeader}>
                  <Ionicons
                    name="swap-horizontal-outline"
                    size={18}
                    color={colors.primary}
                  />
                  <Text style={styles.miniCardTitle} numberOfLines={1}>
                    Utang & Piutang
                  </Text>
                </View>

                <View style={styles.debtLines}>
                  <View style={styles.debtLine}>
                    <Text style={styles.debtLineLabel}>Utang</Text>
                    <Text
                      selectable
                      style={[
                        styles.debtLineAmount,
                        data.debts.activeDebtRemaining > 0 && {
                          color: colors.danger,
                        },
                      ]}
                      numberOfLines={1}
                    >
                      {formatRupiah(data.debts.activeDebtRemaining)}
                    </Text>
                  </View>

                  <View style={styles.debtLine}>
                    <Text style={styles.debtLineLabel}>Piutang</Text>
                    <Text
                      selectable
                      style={[
                        styles.debtLineAmount,
                        data.debts.activeReceivableRemaining > 0 && {
                          color: colors.success,
                        },
                      ]}
                      numberOfLines={1}
                    >
                      {formatRupiah(data.debts.activeReceivableRemaining)}
                    </Text>
                  </View>
                </View>

                <Text style={styles.miniCardCaption}>
                  {data.debts.activeDebtCount +
                    data.debts.activeReceivableCount}{' '}
                  catatan belum lunas
                </Text>
              </Card>

              {/* Kartu Sinking Funds */}
              <Card
                style={styles.halfCard}
                onPress={() => router.push('/finance/sinking-funds')}
              >
                <View style={styles.miniCardHeader}>
                  <Ionicons
                    name="trending-up-outline"
                    size={18}
                    color={colors.success}
                  />
                  <Text style={styles.miniCardTitle} numberOfLines={1}>
                    Sinking Funds
                  </Text>
                </View>

                <View style={styles.sfAmountBlock}>
                  <Text
                    selectable
                    style={styles.sfSavedAmount}
                    numberOfLines={1}
                  >
                    {formatRupiah(data.sinkingFunds.totalSaved)}
                  </Text>
                  <Text style={styles.miniCardCaption} numberOfLines={1}>
                    {data.sinkingFunds.activeCount > 0
                      ? `${Math.round(data.sinkingFunds.progressRatio * 100)}% dari ${formatRupiah(data.sinkingFunds.totalTarget)}`
                      : 'Belum ada target tabungan'}
                  </Text>
                </View>

                <View style={styles.miniProgressTrack}>
                  <View
                    style={[
                      styles.miniProgressFill,
                      {
                        width: `${Math.round(data.sinkingFunds.progressRatio * 100)}%`,
                      },
                    ]}
                  />
                </View>
              </Card>
            </View>

            {/* Kartu Wishlist Siap Dibeli */}
            <Card
              style={styles.wishlistCard}
              onPress={() => router.push('/finance/wishlist')}
            >
              <View style={styles.wishlistHeader}>
                <View style={styles.wishlistTitleRow}>
                  <Ionicons
                    name="gift-outline"
                    size={19}
                    color={colors.primary}
                  />
                  <Text style={styles.subCardTitle}>Wishlist Siap Dibeli</Text>
                </View>
                <Badge
                  label={`${data.wishlists.readyCount} Ready`}
                  variant={
                    data.wishlists.readyCount > 0 ? 'success' : 'neutral'
                  }
                />
              </View>

              {data.wishlists.readyItems.length > 0 ? (
                <View style={styles.wishlistList}>
                  {data.wishlists.readyItems.map((item, index) => {
                    const priorityBadge =
                      WISHLIST_PRIORITY_BADGE[item.priority];
                    return (
                      <View
                        key={item.id}
                        style={[
                          styles.wishlistItemRow,
                          index > 0 && styles.rowDivider,
                        ]}
                      >
                        <View style={styles.wishlistItemInfo}>
                          <Text
                            style={styles.wishlistItemName}
                            numberOfLines={1}
                          >
                            {item.name}
                          </Text>
                          <Text style={styles.wishlistItemPrice}>
                            {formatRupiah(item.estimated_price)}
                          </Text>
                        </View>
                        <Badge
                          label={priorityBadge.label}
                          variant={priorityBadge.variant}
                        />
                      </View>
                    );
                  })}
                </View>
              ) : (
                <Text style={styles.emptyCardHint}>
                  {data.wishlists.waitingCount > 0
                    ? `${data.wishlists.waitingCount} item masih menjalani masa tunggu Impulsive Cooler.`
                    : 'Belum ada item wishlist yang siap dibeli.'}
                </Text>
              )}

              {data.wishlists.readyItems.length > 0 &&
              data.wishlists.waitingCount > 0 ? (
                <Text style={styles.coolerFootnote}>
                  +{data.wishlists.waitingCount} item lainnya sedang dalam masa
                  tunggu cooler
                </Text>
              ) : null}
            </Card>
          </View>

          {/* ZONA 5: KARIER & CATATAN PENTING */}
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Karier & Catatan</Text>
            </View>

            {/* Kartu Pipeline Lamaran Kerja */}
            <Card
              style={styles.jobsCard}
              onPress={() => router.push('/(tabs)/jobs')}
            >
              <View style={styles.jobsHeader}>
                <View style={styles.wishlistTitleRow}>
                  <Ionicons
                    name="briefcase-outline"
                    size={19}
                    color={colors.primary}
                  />
                  <Text style={styles.subCardTitle}>
                    Lamaran Aktif: {data.jobs.totalActiveProcess} diproses
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={colors.textMuted}
                />
              </View>

              <View style={styles.jobBadgesWrap}>
                <Badge
                  label={`Interview/Test: ${data.jobs.interviewTestCount}`}
                  variant={
                    data.jobs.interviewTestCount > 0 ? 'primary' : 'neutral'
                  }
                />
                <Badge
                  label={`Offering: ${data.jobs.offeringCount}`}
                  variant={data.jobs.offeringCount > 0 ? 'success' : 'neutral'}
                />
                <Badge
                  label={`Applied: ${data.jobs.appliedCount}`}
                  variant="neutral"
                />
                <Badge
                  label={`Saved: ${data.jobs.savedCount}`}
                  variant="neutral"
                />
              </View>
            </Card>

            {/* Kartu Pinned Notes (Hanya tampil bila ada minimal 1 catatan di-pin) */}
            {data.pinnedNotes.length > 0 ? (
              <Card
                style={styles.notesCard}
                onPress={() => router.push('/daily/notes')}
              >
                <View style={styles.jobsHeader}>
                  <View style={styles.wishlistTitleRow}>
                    <Ionicons
                      name="pin-outline"
                      size={19}
                      color={colors.warning}
                    />
                    <Text style={styles.subCardTitle}>Catatan Disematkan</Text>
                  </View>
                  <Text style={styles.sectionLink}>Buka Notes</Text>
                </View>

                <View style={styles.notesList}>
                  {data.pinnedNotes.map((note, index) => (
                    <View
                      key={note.id}
                      style={[
                        styles.noteRow,
                        index > 0 && styles.rowDivider,
                      ]}
                    >
                      <View style={styles.noteBullet} />
                      <Text style={styles.notePreviewText} numberOfLines={2}>
                        {getPinnedNotePreview(note, 80)}
                      </Text>
                    </View>
                  ))}
                </View>
              </Card>
            ) : null}
          </View>
        </>
      ) : null}

      {/* ZONA 6: KEAMANAN DATA (BACKUP & RESTORE JSON) */}
      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Keamanan Data Lokal</Text>
        </View>
        <BackupRestoreCard onRestoreSuccess={handleRestoreSuccess} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingTop: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl + spacing.md,
    gap: spacing.xl,
  },
  pressed: {
    opacity: 0.84,
  },

  /* Zona 1: Hero */
  heroCard: {
    backgroundColor: colors.primary,
    borderRadius: radius.lg + 4,
    borderCurve: 'continuous',
    padding: spacing.lg,
    gap: spacing.md,
    boxShadow: '0 8px 20px rgba(37, 99, 235, 0.22)',
  },
  heroHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  heroDateBlock: {
    flex: 1,
    gap: 2,
  },
  heroGreeting: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.3,
    color: colors.white,
  },
  heroDate: {
    fontSize: 13,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.85)',
  },
  heroPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.full,
  },
  heroPillAlert: {
    backgroundColor: 'rgba(220, 38, 38, 0.88)',
  },
  heroPillSafe: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  heroPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.white,
    fontVariant: ['tabular-nums'],
  },
  expenseMetricsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  expenseMetricBox: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderRadius: radius.md,
    borderCurve: 'continuous',
    padding: spacing.md,
    gap: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  expenseMetricLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.84)',
  },
  expenseMetricValue: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.white,
    fontVariant: ['tabular-nums'],
  },
  expenseMetricCaption: {
    fontSize: 11,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.78)',
    fontVariant: ['tabular-nums'],
  },
  quickActionsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  quickActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: 'rgba(15, 23, 42, 0.24)',
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.xs + 2,
    borderRadius: radius.md,
    borderCurve: 'continuous',
  },
  quickActionPressed: {
    backgroundColor: 'rgba(15, 23, 42, 0.38)',
  },
  quickActionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.white,
  },

  /* Status / Loading / Onboarding */
  errorCard: {
    gap: spacing.md,
    borderColor: colors.dangerSoft,
    backgroundColor: colors.dangerSoft,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: colors.danger,
  },
  retryButton: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
  },
  retryButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.danger,
  },
  loadingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xl,
  },
  loadingText: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  onboardingCard: {
    gap: spacing.md,
    borderColor: colors.primarySoft,
  },
  onboardingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  onboardingIconBox: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  onboardingTitleBlock: {
    flex: 1,
    gap: 2,
  },
  onboardingTitle: {
    ...typography.subtitle,
  },
  onboardingSubtitle: {
    fontSize: 12,
    color: colors.textMuted,
  },
  onboardingBody: {
    ...typography.body,
    fontSize: 13,
  },
  onboardingBold: {
    fontWeight: '700',
    color: colors.textPrimary,
  },

  /* Section Layout */
  sectionBlock: {
    gap: spacing.sm + 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  sectionTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.subtitle,
  },
  sectionLink: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  rowDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.surfaceMuted,
  },

  /* Zona 2: Perlu Perhatian Segera */
  safeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.successSoft,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  safeBannerText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
    color: colors.success,
  },
  listCard: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  attentionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  attentionIconBox: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  attentionInfo: {
    flex: 1,
    gap: 2,
  },
  attentionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  attentionKindTag: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  attentionTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  attentionSubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  moreFooter: {
    borderTopWidth: 1,
    borderTopColor: colors.surfaceMuted,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  moreFooterText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
  },

  /* Zona 3: Habit Hari Ini */
  compactPromptCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  compactPromptLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  compactPromptText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: colors.textSecondary,
  },
  habitCard: {
    gap: spacing.md,
  },
  progressTrack: {
    height: 8,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: radius.full,
  },
  progressFillSuccess: {
    backgroundColor: colors.success,
  },
  habitList: {
    gap: 0,
  },
  habitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  habitInfo: {
    flex: 1,
    gap: 1,
  },
  habitName: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  habitNameDone: {
    textDecorationLine: 'line-through',
    color: colors.textMuted,
  },
  habitMeta: {
    fontSize: 12,
    color: colors.textMuted,
  },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  streakText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  cardFooterLink: {
    borderTopWidth: 1,
    borderTopColor: colors.surfaceMuted,
    paddingTop: spacing.sm,
    alignItems: 'center',
  },

  /* Zona 4: Snapshot Keuangan & Wishlist */
  gridTwoCol: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  halfCard: {
    flex: 1,
    padding: spacing.md,
    gap: spacing.sm + 2,
    justifyContent: 'space-between',
  },
  miniCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  miniCardTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  debtLines: {
    gap: 4,
  },
  debtLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  debtLineLabel: {
    fontSize: 12,
    color: colors.textMuted,
  },
  debtLineAmount: {
    flex: 1,
    textAlign: 'right',
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  miniCardCaption: {
    fontSize: 11,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  sfAmountBlock: {
    gap: 2,
  },
  sfSavedAmount: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  miniProgressTrack: {
    height: 6,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  miniProgressFill: {
    height: '100%',
    backgroundColor: colors.success,
    borderRadius: radius.full,
  },
  wishlistCard: {
    gap: spacing.md,
  },
  wishlistHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  wishlistTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  subCardTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  wishlistList: {
    gap: 0,
  },
  wishlistItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  wishlistItemInfo: {
    flex: 1,
    gap: 2,
  },
  wishlistItemName: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  wishlistItemPrice: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  emptyCardHint: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.textMuted,
  },
  coolerFootnote: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.textMuted,
  },

  /* Zona 5: Karier & Catatan */
  jobsCard: {
    gap: spacing.md,
  },
  jobsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  jobBadgesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  notesCard: {
    gap: spacing.sm + 2,
  },
  notesList: {
    gap: 0,
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  noteBullet: {
    width: 6,
    height: 6,
    borderRadius: radius.full,
    backgroundColor: colors.warning,
  },
  notePreviewText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
    color: colors.textPrimary,
  },
});
