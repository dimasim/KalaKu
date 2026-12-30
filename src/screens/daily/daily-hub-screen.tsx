import { HubMenuList, type HubMenuItem } from '@/screens/hub-menu-list';
import { colors } from '@/theme/tokens';

const DAILY_MODULES: readonly HubMenuItem[] = [
  {
    href: '/daily/habits',
    icon: 'checkmark-circle-outline',
    title: 'Habit Tracker',
    subtitle: 'Checklist kebiasaan harian sederhana & hitungan streak',
    accentColor: colors.success,
    accentSoftColor: colors.successSoft,
  },
  {
    href: '/daily/maintenance',
    icon: 'construct-outline',
    title: 'Servis & Oli Motor',
    subtitle: 'Pantau KM terakhir, jadwal ganti oli, dan riwayat servis',
    accentColor: colors.warning,
    accentSoftColor: colors.warningSoft,
  },
  {
    href: '/daily/notes',
    icon: 'document-text-outline',
    title: 'Quick Notes',
    subtitle: 'Catatan cepat & to-do ringan dengan autosave dan pin',
    accentColor: colors.primary,
    accentSoftColor: colors.primarySoft,
  },
];

export function DailyHubScreen() {
  return (
    <HubMenuList
      heading="Aktivitas Harian"
      subheading="Kelola kebiasaan rutin, perawatan kendaraan/barang, dan catatan cepat."
      heroIcon="calendar-outline"
      heroAccentColor={colors.success}
      heroAccentSoftColor={colors.successSoft}
      items={DAILY_MODULES}
    />
  );
}
