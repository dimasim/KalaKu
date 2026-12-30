import * as Notifications from 'expo-notifications';
import type { SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';
import { getSubscriptions } from '../db/repositories/subscription-repository';
import { formatRupiah } from '../utils';

const SUBSCRIPTION_CHANNEL_ID = 'subscriptions';
const NOTIFICATION_TYPE = 'subscription_reminder';

let handlerConfigured = false;

export function configureNotificationHandler(): void {
  if (Platform.OS === 'web' || handlerConfigured) return;
  handlerConfigured = true;

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

async function ensureNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(SUBSCRIPTION_CHANNEL_ID, {
      name: 'Pengingat Tagihan',
      importance: 3, // AndroidImportance.DEFAULT
    });
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  if (existingStatus === 'granted') {
    return true;
  }

  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

function computeReminderDate(nextDueDate: string, reminderDays: number): Date | null {
  const parts = nextDueDate.split('-');
  if (parts.length !== 3) return null;

  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  if (Number.isNaN(year) || Number.isNaN(month) || Number.isNaN(day)) return null;

  return new Date(year, month, day - reminderDays, 9, 0, 0, 0);
}

export async function cancelAllSubscriptionNotifications(): Promise<void> {
  if (Platform.OS === 'web') return;

  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((item) => item.content.data?.type === NOTIFICATION_TYPE)
      .map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier))
  );
}

export async function rescheduleSubscriptionNotifications(
  db: SQLiteDatabase
): Promise<void> {
  if (Platform.OS === 'web') return;

  configureNotificationHandler();
  await cancelAllSubscriptionNotifications();

  const activeSubs = await getSubscriptions(db, { isActive: true });
  if (activeSubs.length === 0) return;

  const hasPermission = await ensureNotificationPermission();
  if (!hasPermission) return;

  const now = Date.now();

  for (const sub of activeSubs) {
    const reminderDays = Math.max(0, sub.reminder_days ?? 3);
    const triggerDate = computeReminderDate(sub.next_due_date, reminderDays);
    if (!triggerDate || triggerDate.getTime() <= now) {
      continue;
    }

    const body =
      reminderDays === 0
        ? `${sub.name} (${formatRupiah(sub.amount)}) jatuh tempo hari ini.`
        : `${sub.name} (${formatRupiah(sub.amount)}) jatuh tempo dalam ${reminderDays} hari.`;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: `Pengingat Tagihan: ${sub.name}`,
        body,
        data: {
          type: NOTIFICATION_TYPE,
          subscriptionId: sub.id,
        },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
        channelId: SUBSCRIPTION_CHANNEL_ID,
      },
    });
  }
}
