import { HubMenuList, type HubMenuItem } from '@/screens/hub-menu-list';

const FINANCE_MODULES: readonly HubMenuItem[] = [
  {
    href: '/finance/debts',
    icon: 'swap-horizontal-outline',
    title: 'Utang & Piutang',
    subtitle: 'Catat utang, piutang, dan riwayat cicilan bertahap',
  },
  {
    href: '/finance/expenses',
    icon: 'receipt-outline',
    title: 'Quick Expense',
    subtitle: 'Input cepat pengeluaran harian berdasarkan kategori',
  },
  {
    href: '/finance/subscriptions',
    icon: 'repeat-outline',
    title: 'Subscriptions & Tagihan',
    subtitle: 'Pantau langganan bulanan/tahunan dan jadwal jatuh tempo',
  },
  {
    href: '/finance/sinking-funds',
    icon: 'trending-up-outline',
    title: 'Sinking Funds',
    subtitle: 'Tabungan target bertahap lengkap dengan progress bar',
  },
  {
    href: '/finance/wishlist',
    icon: 'gift-outline',
    title: 'Wishlist & Impulsive Cooler',
    subtitle: 'Daftar barang incaran dengan timer tunggu 24–72 jam',
  },
];

export function FinanceHubScreen() {
  return (
    <HubMenuList
      heading="Keuangan Pribadi"
      subheading="Pilih modul pencatatan finansial pribadi (100% offline)."
      items={FINANCE_MODULES}
    />
  );
}
