import { HubMenuList, type HubMenuItem } from '@/screens/hub-menu-list';
import { colors } from '@/theme/tokens';

const FINANCE_MODULES: readonly HubMenuItem[] = [
  {
    href: '/finance/debts',
    icon: 'swap-horizontal-outline',
    title: 'Utang & Piutang',
    subtitle: 'Catat utang, piutang, dan riwayat cicilan bertahap',
    accentColor: colors.success,
    accentSoftColor: colors.successSoft,
  },
  {
    href: '/finance/expenses',
    icon: 'receipt-outline',
    title: 'Quick Expense',
    subtitle: 'Input cepat pengeluaran harian berdasarkan kategori',
    accentColor: colors.primary,
    accentSoftColor: colors.primarySoft,
  },
  {
    href: '/finance/subscriptions',
    icon: 'repeat-outline',
    title: 'Subscriptions & Tagihan',
    subtitle: 'Pantau langganan bulanan/tahunan dan jadwal jatuh tempo',
    accentColor: colors.warning,
    accentSoftColor: colors.warningSoft,
  },
  {
    href: '/finance/sinking-funds',
    icon: 'trending-up-outline',
    title: 'Sinking Funds',
    subtitle: 'Tabungan target bertahap lengkap dengan progress bar',
    accentColor: '#7C3AED',
    accentSoftColor: '#EDE9FE',
  },
  {
    href: '/finance/wishlist',
    icon: 'gift-outline',
    title: 'Wishlist & Impulsive Cooler',
    subtitle: 'Daftar barang incaran dengan timer tunggu 24–72 jam',
    accentColor: colors.danger,
    accentSoftColor: colors.dangerSoft,
  },
];

export function FinanceHubScreen() {
  return (
    <HubMenuList
      heading="Keuangan Pribadi"
      subheading="Pilih modul pencatatan finansial pribadi (100% offline)."
      heroIcon="wallet-outline"
      heroAccentColor={colors.primary}
      heroAccentSoftColor={colors.primarySoft}
      items={FINANCE_MODULES}
    />
  );
}
