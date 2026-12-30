import { HubMenuList, type HubMenuItem } from '@/screens/hub-menu-list';

const DAILY_MODULES: readonly HubMenuItem[] = [
  {
    href: '/daily/habits',
    icon: 'checkmark-circle-outline',
    title: 'Habit Tracker',
    subtitle: 'Checklist kebiasaan harian sederhana & hitungan streak',
  },
  {
    href: '/daily/maintenance',
    icon: 'construct-outline',
    title: 'Servis & Oli Motor',
    subtitle: 'Pantau KM terakhir, jadwal ganti oli, dan riwayat servis',
  },
  {
    href: '/daily/notes',
    icon: 'document-text-outline',
    title: 'Quick Notes',
    subtitle: 'Catatan cepat & to-do ringan dengan autosave dan pin',
  },
];

export function DailyHubScreen() {
  return (
    <HubMenuList
      heading="Aktivitas Harian"
      subheading="Kelola kebiasaan rutin, perawatan kendaraan/barang, dan catatan cepat."
      items={DAILY_MODULES}
    />
  );
}
