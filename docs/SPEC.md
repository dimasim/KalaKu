# Technical Specification (`SPEC.md`): KalaKu

## 1. Architecture Overview
- **Pattern:** Offline-first mobile app (React Native + Expo + TypeScript).
- **Storage:** `expo-sqlite` (single local database file: `kalaku.db`).
- **Layers:**
  - `src/db/` — inisialisasi database, migrasi skema, dan query repository.
  - `src/services/` — *business logic* (validasi, kalkulasi sisa utang, timer Impulsive Cooler, export/import JSON).
  - `src/components/` — komponen UI reusable (Card, Badge, FilterChip, EmptyState, ModalForm).
  - `src/screens/` — layar utama per fitur.
  - `src/types/` — tipe TypeScript untuk semua entitas.

---

## 2. Database Schema (SQLite)

> Gunakan `TEXT` untuk ID (UUID), tanggal (ISO-8601), dan status (hindari `ENUM` kaku).

### 2.1. `debts`
| Column | Type | Constraint | Description |
|---|---|---|---|
| `id` | `TEXT` | `PRIMARY KEY` | UUID |
| `party_name` | `TEXT` | `NOT NULL` | Nama orang/pihak |
| `amount` | `INTEGER` | `NOT NULL` | Nominal dalam rupiah (tanpa desimal) |
| `type` | `TEXT` | `NOT NULL` | `debt` / `receivable` |
| `transaction_date` | `TEXT` | `NOT NULL` | ISO date `YYYY-MM-DD` |
| `due_date` | `TEXT` | `NULL` | ISO date opsional |
| `note` | `TEXT` | `NULL` | Catatan |
| `status` | `TEXT` | `NOT NULL DEFAULT 'unpaid'` | `unpaid` / `partial` / `paid` |
| `created_at` | `TEXT` | `NOT NULL` | ISO timestamp |
| `updated_at` | `TEXT` | `NOT NULL` | ISO timestamp |

Index: `idx_debts_status (status)`, `idx_debts_due_date (due_date)`, `idx_debts_type (type)`.

### 2.2. `debt_payments`
| Column | Type | Constraint | Description |
|---|---|---|---|
| `id` | `TEXT` | `PRIMARY KEY` | UUID |
| `debt_id` | `TEXT` | `NOT NULL REFERENCES debts(id) ON DELETE CASCADE` | Relasi ke `debts` |
| `amount` | `INTEGER` | `NOT NULL` | Nominal cicilan/pelunasan |
| `paid_at` | `TEXT` | `NOT NULL` | ISO date `YYYY-MM-DD` |
| `note` | `TEXT` | `NULL` | Catatan |
| `created_at` | `TEXT` | `NOT NULL` | ISO timestamp |

Index: `idx_debt_payments_debt_id (debt_id)`.

### 2.3. `jobs`
| Column | Type | Constraint | Description |
|---|---|---|---|
| `id` | `TEXT` | `PRIMARY KEY` | UUID |
| `company` | `TEXT` | `NOT NULL` | Nama perusahaan |
| `position` | `TEXT` | `NOT NULL` | Posisi yang dilamar |
| `platform_url` | `TEXT` | `NULL` | Link loker / platform |
| `work_mode` | `TEXT` | `NOT NULL DEFAULT 'onsite'` | `onsite` / `hybrid` / `remote` |
| `location` | `TEXT` | `NULL` | Kota/lokasi |
| `status` | `TEXT` | `NOT NULL DEFAULT 'saved'` | `saved`, `applied`, `hr_interview`, `technical_test`, `user_interview`, `offering`, `rejected` |
| `applied_date` | `TEXT` | `NULL` | ISO date `YYYY-MM-DD` |
| `hr_contact` | `TEXT` | `NULL` | Kontak HR / catatan |
| `created_at` | `TEXT` | `NOT NULL` | ISO timestamp |
| `updated_at` | `TEXT` | `NOT NULL` | ISO timestamp |

Index: `idx_jobs_status (status)`, `idx_jobs_created_at (created_at)`.

### 2.4. `wishlists`
| Column | Type | Constraint | Description |
|---|---|---|---|
| `id` | `TEXT` | `PRIMARY KEY` | UUID |
| `name` | `TEXT` | `NOT NULL` | Nama barang |
| `estimated_price` | `INTEGER` | `NOT NULL DEFAULT 0` | Estimasi harga (rupiah) |
| `product_url` | `TEXT` | `NULL` | Link produk |
| `priority` | `TEXT` | `NOT NULL DEFAULT 'medium'` | `low` / `medium` / `high` |
| `cooldown_until` | `TEXT` | `NULL` | ISO timestamp akhir masa tunggu (24–72 jam) |
| `status` | `TEXT` | `NOT NULL DEFAULT 'waiting'` | `waiting` / `ready` / `purchased` / `cancelled` |
| `note` | `TEXT` | `NULL` | Alasan beli / catatan |
| `created_at` | `TEXT` | `NOT NULL` | ISO timestamp |
| `updated_at` | `TEXT` | `NOT NULL` | ISO timestamp |

Index: `idx_wishlists_status (status)`, `idx_wishlists_priority (priority)`.

### 2.5. `expenses` (Quick Expense)
| Column | Type | Constraint | Description |
|---|---|---|---|
| `id` | `TEXT` | `PRIMARY KEY` | UUID |
| `amount` | `INTEGER` | `NOT NULL` | Nominal dalam rupiah |
| `category` | `TEXT` | `NOT NULL` | Kategori (makan, transport, dll.) |
| `spent_at` | `TEXT` | `NOT NULL` | ISO date `YYYY-MM-DD` |
| `note` | `TEXT` | `NULL` | Catatan singkat opsional |
| `created_at` | `TEXT` | `NOT NULL` | ISO timestamp |

Index: `idx_expenses_spent_at (spent_at)`, `idx_expenses_category (category)`.

### 2.6. `subscriptions` (Subscription & Tagihan Rutin)
| Column | Type | Constraint | Description |
|---|---|---|---|
| `id` | `TEXT` | `PRIMARY KEY` | UUID |
| `name` | `TEXT` | `NOT NULL` | Nama layanan / tagihan |
| `amount` | `INTEGER` | `NOT NULL` | Nominal dalam rupiah |
| `billing_cycle` | `TEXT` | `NOT NULL` | `monthly` / `yearly` / `custom` |
| `next_due_date` | `TEXT` | `NOT NULL` | ISO date `YYYY-MM-DD` |
| `is_active` | `INTEGER` | `NOT NULL DEFAULT 1` | `1` aktif, `0` nonaktif |
| `note` | `TEXT` | `NULL` | Catatan |
| `created_at` | `TEXT` | `NOT NULL` | ISO timestamp |
| `updated_at` | `TEXT` | `NOT NULL` | ISO timestamp |

Index: `idx_subscriptions_due_date (next_due_date)`, `idx_subscriptions_active (is_active)`.

### 2.7. `sinking_funds` & `sinking_fund_transactions`
**`sinking_funds`**
| Column | Type | Constraint | Description |
|---|---|---|---|
| `id` | `TEXT` | `PRIMARY KEY` | UUID |
| `name` | `TEXT` | `NOT NULL` | Nama target tabungan |
| `target_amount` | `INTEGER` | `NOT NULL` | Target nominal (rupiah) |
| `current_amount` | `INTEGER` | `NOT NULL DEFAULT 0` | Saldo terkumpul saat ini |
| `target_date` | `TEXT` | `NULL` | ISO date target opsional |
| `wishlist_id` | `TEXT` | `NULL REFERENCES wishlists(id) ON DELETE SET NULL` | Relasi opsional ke `wishlists` |
| `created_at` | `TEXT` | `NOT NULL` | ISO timestamp |
| `updated_at` | `TEXT` | `NOT NULL` | ISO timestamp |

**`sinking_fund_transactions`**
| Column | Type | Constraint | Description |
|---|---|---|---|
| `id` | `TEXT` | `PRIMARY KEY` | UUID |
| `fund_id` | `TEXT` | `NOT NULL REFERENCES sinking_funds(id) ON DELETE CASCADE` | Relasi ke `sinking_funds` |
| `amount` | `INTEGER` | `NOT NULL` | Nominal transaksi |
| `type` | `TEXT` | `NOT NULL` | `deposit` / `withdraw` |
| `transacted_at` | `TEXT` | `NOT NULL` | ISO date `YYYY-MM-DD` |
| `note` | `TEXT` | `NULL` | Catatan |
| `created_at` | `TEXT` | `NOT NULL` | ISO timestamp |

Index: `idx_sf_tx_fund_id (fund_id)`.

### 2.8. `habits` & `habit_logs`
**`habits`**
| Column | Type | Constraint | Description |
|---|---|---|---|
| `id` | `TEXT` | `PRIMARY KEY` | UUID |
| `name` | `TEXT` | `NOT NULL` | Nama kebiasaan |
| `frequency` | `TEXT` | `NOT NULL DEFAULT 'daily'` | `daily` / `weekly` |
| `is_archived` | `INTEGER` | `NOT NULL DEFAULT 0` | `0` aktif, `1` arsip |
| `created_at` | `TEXT` | `NOT NULL` | ISO timestamp |
| `updated_at` | `TEXT` | `NOT NULL` | ISO timestamp |

**`habit_logs`**
| Column | Type | Constraint | Description |
|---|---|---|---|
| `id` | `TEXT` | `PRIMARY KEY` | UUID |
| `habit_id` | `TEXT` | `NOT NULL REFERENCES habits(id) ON DELETE CASCADE` | Relasi ke `habits` |
| `completed_date` | `TEXT` | `NOT NULL` | ISO date `YYYY-MM-DD` |
| `created_at` | `TEXT` | `NOT NULL` | ISO timestamp |

Index: `idx_habit_logs_unique (habit_id, completed_date) UNIQUE`.

### 2.9. `maintenance_items` & `maintenance_logs` (Servis & Ganti Oli Motor)
**`maintenance_items`**
| Column | Type | Constraint | Description |
|---|---|---|---|
| `id` | `TEXT` | `PRIMARY KEY` | UUID |
| `name` | `TEXT` | `NOT NULL` | Nama barang/kendaraan (mis. `Motor Vario - Oli`) |
| `category` | `TEXT` | `NOT NULL DEFAULT 'vehicle'` | `vehicle` / `home` / `electronics` / `other` |
| `current_km` | `INTEGER` | `NULL` | Odometer saat ini (opsional) |
| `last_service_km` | `INTEGER` | `NULL` | KM saat terakhir servis/ganti oli |
| `interval_km` | `INTEGER` | `NULL` | Interval ganti oli/servis dalam KM (mis. `2000`) |
| `last_service_date` | `TEXT` | `NULL` | ISO date `YYYY-MM-DD` |
| `interval_days` | `INTEGER` | `NULL` | Interval hari (opsional, mis. `60`) |
| `note` | `TEXT` | `NULL` | Catatan (merek oli, bengkel, dll.) |
| `created_at` | `TEXT` | `NOT NULL` | ISO timestamp |
| `updated_at` | `TEXT` | `NOT NULL` | ISO timestamp |

**`maintenance_logs`**
| Column | Type | Constraint | Description |
|---|---|---|---|
| `id` | `TEXT` | `PRIMARY KEY` | UUID |
| `item_id` | `TEXT` | `NOT NULL REFERENCES maintenance_items(id) ON DELETE CASCADE` | Relasi ke `maintenance_items` |
| `service_date` | `TEXT` | `NOT NULL` | ISO date `YYYY-MM-DD` |
| `odometer_km` | `INTEGER` | `NULL` | KM saat servis dilakukan |
| `cost` | `INTEGER` | `NULL` | Biaya servis (rupiah, opsional) |
| `note` | `TEXT` | `NULL` | Detail servis / merek oli |
| `created_at` | `TEXT` | `NOT NULL` | ISO timestamp |

Index: `idx_maintenance_logs_item_id (item_id)`.

### 2.10. `notes` (Quick Notes)
| Column | Type | Constraint | Description |
|---|---|---|---|
| `id` | `TEXT` | `PRIMARY KEY` | UUID |
| `title` | `TEXT` | `NULL` | Judul singkat opsional |
| `content` | `TEXT` | `NOT NULL` | Isi catatan |
| `is_pinned` | `INTEGER` | `NOT NULL DEFAULT 0` | `1` disematkan, `0` biasa |
| `created_at` | `TEXT` | `NOT NULL` | ISO timestamp |
| `updated_at` | `TEXT` | `NOT NULL` | ISO timestamp |

Index: `idx_notes_pinned_updated (is_pinned, updated_at)`.

---

## 3. Navigation Structure (Draft)
1. **Home / Dashboard ("Hari Ini")** — Beranda utama yang memuat ringkasan pengeluaran, item lintas modul yang perlu perhatian segera, checklist habit harian, snapshot keuangan/karier/catatan penting, serta akses Export/Import JSON (lihat spesifikasi lengkap pada **§5**).
2. **Keuangan** — Hub tunggal yang mengelompokkan: `Debts`, `Quick Expense`, `Subscriptions`, `Sinking Funds`, dan `Wishlist`.
3. **Jobs** — Daftar lamaran, search bar, filter chip status, tambah/edit/hapus.
4. **Daily** — Hub aktivitas pribadi: `Habit Tracker`, `Servis & Oli Motor`, dan `Quick Notes`.

---

## 4. Planned Folder Structure
```text
KalaKu/
├── .agents/
│   └── rules/
│       └── rules.md
├── docs/
│   ├── PRD.md
│   └── SPEC.md
├── src/
│   ├── components/
│   ├── db/
│   │   ├── database.ts
│   │   └── migrations.ts
│   ├── screens/
│   ├── services/
│   └── types/
├── App.tsx
└── README.md
```

---

## 5. Dashboard "Hari Ini" Specification

### 5.1. Tujuan & Prinsip Desain
Dashboard **"Hari Ini"** (`src/app/(tabs)/index.tsx` → `src/screens/home-screen.tsx`) berfungsi sebagai pusat kendali harian (*daily command center*) yang menjawab apa saja hal terpenting hari ini tanpa perlu membuka 9 sub-layar satu per satu.

- **Action-First & Berbasis Prioritas:** Menampilkan item mendesak terlebih dahulu (tagihan/utang jatuh tempo, jadwal ganti oli/servis, habit yang belum dicentang).
- **100% Offline & Instan:** Seluruh data diambil secara lokal dari `kalaku.db` menggunakan query agregat ringan yang memanfaatkan indeks SQLite yang sudah tersedia (tanpa migrasi tabel baru).
- **Ergonomi Satu Tangan:** Kartu dan baris item bersifat *tappable* untuk navigasi cepat ke layar modul terkait via `expo-router`, ditambah aksi centang habit langsung dari beranda.
- **Anti-Clutter (Progressive Disclosure):** Seksi yang sedang bersih/kosong tidak menampilkan `EmptyState` besar berlapis-lapis, melainkan diringkas menjadi indikator status aman atau disembunyikan secara kontekstual.

---

### 5.2. Struktur Layout & Hirarki Visual (6 Zona Vertikal)

Layar menggunakan satu `ScrollView` vertikal dengan `RefreshControl` (*pull-to-refresh*) dan pemuatan otomatis saat layar mendapat fokus (`useFocusEffect`), tersusun atas **6 zona**:

```text
┌──────────────────────────────────────────────────────────┐
│ [ZONA 1] HERO "HARI INI" & QUICK ACTIONS                 │
│  Selamat Malam • Rabu, 30 Des 2026    [3 Perlu Perhatian]│
│  ┌────────────────────────┐  ┌────────────────────────┐  │
│  │ Pengeluaran Hari Ini   │  │ Pengeluaran Bulan Ini  │  │
│  │ Rp 45.000 (2 transaksi)│  │ Rp 1.850.000           │  │
│  └────────────────────────┘  └────────────────────────┘  │
│  [+ Expense]   [Habit]   [Servis]   [Catatan]            │
├──────────────────────────────────────────────────────────┤
│ [ZONA 2] PERLU PERHATIAN SEGERA (H-7 & Overdue)          │
│  • [Tagihan] WiFi Kost — Rp 250.000          [Hari ini!] │
│  • [Utang] Budi (Sisa Rp 150.000)            [H-2]       │
│  • [Servis] Motor Vario - Oli (Sisa 120 km)  [Segera]    │
│  (Jika 0 item: banner hijau "Semua jadwal & tagihan aman")│
├──────────────────────────────────────────────────────────┤
│ [ZONA 3] HABIT HARI INI                    [2/4 Selesai] │
│  [ ] Olahraga 20 menit  (Harian • 🔥 5)                  │
│  [ ] Baca buku 10 hal   (Harian • 🔥 3)                  │
│  [✓] Minum air 2L       (Harian • 🔥 12)                 │
│                                      [Lihat Semua Habit →]│
├──────────────────────────────────────────────────────────┤
│ [ZONA 4] SNAPSHOT KEUANGAN & WISHLIST                    │
│  ┌────────────────────────┐  ┌────────────────────────┐  │
│  │ Utang vs Piutang Aktif │  │ Sinking Funds (3 Aktif)│  │
│  │ Utang:   Rp 300.000    │  │ Rp 2.400.000 terkumpul │  │
│  │ Piutang: Rp 500.000    │  │ [██████░░░░] 60% target│  │
│  └────────────────────────┘  └────────────────────────┘  │
│  ┌────────────────────────────────────────────────────┐  │
│  │ Wishlist Siap Dibeli (Cooler Selesai)     [2 Ready]│  │
│  │ • SSD NVMe 1TB — Rp 950.000              [High]    │  │
│  └────────────────────────────────────────────────────┘  │
├──────────────────────────────────────────────────────────┤
│ [ZONA 5] KARIER & CATATAN PENTING                        │
│  ┌────────────────────────────────────────────────────┐  │
│  │ Lamaran Kerja Aktif: 6 diproses                    │  │
│  │ [Interview/Test: 2]  [Offering: 1]  [Saved: 3]     │  │
│  └────────────────────────────────────────────────────┘  │
│  ┌────────────────────────────────────────────────────┐  │
│  │ Catatan Disematkan (Pinned Notes)                  │  │
│  │ 📌 Checklist dokumen perpanjang STNK               │  │
│  └────────────────────────────────────────────────────┘  │
├──────────────────────────────────────────────────────────┤
│ [ZONA 6] KEAMANAN DATA (BACKUP & RESTORE JSON)           │
│  <BackupRestoreCard onRestoreSuccess={reloadDashboard} />│
└──────────────────────────────────────────────────────────┘
```

#### Rincian Perilaku & Navigasi Tiap Zona

| Zona | Komponen / Konten Utama | Varian `Badge` (`BadgeVariant`) | Target Navigasi (`router.push`) |
|---|---|---|---|
| **1. Hero & Quick Actions** | Sapaan waktu lokal (`Pagi`/`Siang`/`Sore`/`Malam`), tanggal lokal Indonesia, badge total item mendesak, metrik pengeluaran hari ini & bulan berjalan (`formatRupiah`), serta 4 tombol pintas cepat. | Hero pill putih transparan | `+ Expense` → `/finance/expenses`<br>`Habit` → `/daily/habits`<br>`Servis` → `/daily/maintenance`<br>`Catatan` → `/daily/notes` |
| **2. Perlu Perhatian Segera** | Gabungan lintas fitur terurut berdasarkan urgensi:<br>1) **Subscriptions** aktif dengan `next_due_date <= today + 7 hari`.<br>2) **Debts** aktif (`unpaid`/`partial`) dengan `due_date <= today + 7 hari`.<br>3) **Maintenance** dengan status `due` (*Waktunya Servis*) atau `soon` (*Segera*).<br>Maksimal tampilkan 6 item teratas (dengan indikator jumlah sisa bila lebih). | Overdue / `Hari ini` / `due` → `danger`<br>`H-1..H-7` / `soon` → `warning`<br>0 item → `success` | Item tagihan → `/finance/subscriptions`<br>Item utang/piutang → `/finance/debts`<br>Item servis → `/daily/maintenance` |
| **3. Habit Hari Ini** | Progres `completedTodayCount / totalActiveCount` untuk habit aktif (`is_archived = 0`). Mendukung **tap checkbox langsung** untuk memanggil `toggleHabitCompletion(db, habitId, today)`. Menampilkan maks. 5 habit (yang belum dicentang di urutan atas, lalu streak tertinggi). | Semua selesai → `success`<br>Sebagian/belum → `primary` | Header `"Lihat Semua"` / `"Buat Habit"` → `/daily/habits` |
| **4. Snapshot Keuangan & Wishlist** | • **Kartu Utang vs Piutang:** total sisa utang saya (`debt`) vs sisa piutang (`receivable`) yang belum lunas.<br>• **Kartu Sinking Funds:** total `current_amount` vs `target_amount` + progress bar agregat.<br>• **Kartu Wishlist Siap Dibeli:** otomatis menjalankan sinkronisasi *Impulsive Cooler* lalu menampilkan jumlah & maks. 3 item `status = 'ready'` (beserta info jumlah item `waiting` jika ada). | Prioritas `high` → `danger`, `medium` → `warning`, `low` → `neutral`; status `Ready` → `success` | Kartu Utang → `/finance/debts`<br>Kartu Tabungan → `/finance/sinking-funds`<br>Kartu Wishlist → `/finance/wishlist` |
| **5. Karier & Catatan Penting** | • **Kartu Pipeline Jobs:** jumlah lamaran aktif yang sedang berjalan (`applied`, `hr_interview`, `technical_test`, `user_interview`, `offering`), chip ringkasan tahap lanjut (`Interview/Test`, `Offering`), dan jumlah loker `saved`.<br>• **Kartu Pinned Notes:** maks. 3 catatan dengan `is_pinned = 1` (judul atau baris pertama isi maks. 80 karakter). Disembunyikan jika belum ada catatan yang di-pin. | `Offering > 0` → `success`<br>`Interview/Test > 0` → `primary`<br>Lainnya → `neutral` | Kartu Jobs → `/(tabs)/jobs`<br>Kartu Notes → `/daily/notes` |
| **6. Backup & Restore** | Komponen `<BackupRestoreCard />` untuk Export seluruh tabel ke JSON & Import JSON transaksional. | Mengikuti `BackupRestoreCard` | Aksi modal/share langsung di layar Home |

---

### 5.3. Arsitektur Layer & Pemisahan Tanggung Jawab (Blueprint Step 25)

Sesuai aturan proyek (`.agents/rules/rules.md`), implementasi Step 25 wajib memisahkan SQL, logika bisnis, tipe, dan UI:

1. **`src/types/dashboard.ts`**
   Mendefinisikan tipe ketat (tanpa `any`):
   - `DashboardExpenseSummary`: `{ todayTotal: number; todayCount: number; monthTotal: number; monthLabel: string }`
   - `DashboardAttentionKind`: `'subscription' | 'debt' | 'maintenance'`
   - `DashboardAttentionItem`: `{ id: string; kind: DashboardAttentionKind; title: string; subtitle: string; amount?: number; badgeLabel: string; badgeVariant: 'danger' | 'warning'; urgencyScore: number; targetRoute: '/finance/subscriptions' | '/finance/debts' | '/daily/maintenance' }`
   - `DashboardHabitOverview`: `{ totalActive: number; completedToday: number; items: HabitWithStatus[] }`
   - `DashboardDebtOverview`: `{ activeDebtRemaining: number; activeDebtCount: number; activeReceivableRemaining: number; activeReceivableCount: number }`
   - `DashboardSinkingFundOverview`: `{ activeCount: number; completedCount: number; totalSaved: number; totalTarget: number; progressRatio: number }`
   - `DashboardWishlistOverview`: `{ readyCount: number; waitingCount: number; readyItems: Pick<Wishlist, 'id' | 'name' | 'estimated_price' | 'priority'>[] }`
   - `DashboardJobOverview`: `{ totalActiveProcess: number; appliedCount: number; interviewTestCount: number; offeringCount: number; savedCount: number }`
   - `DashboardData`: gabungan seluruh ringkasan di atas + `pinnedNotes: Pick<Note, 'id' | 'title' | 'content' | 'updated_at'>[]` + `hasAnyUserData: boolean`.

2. **`src/db/repositories/dashboard-repository.ts`**
   Menyimpan seluruh fungsi query SQLite baca-saja menggunakan placeholder `?` (lihat §5.4). Tidak melakukan pemformatan Rupiah atau logika tampilan.

3. **`src/services/dashboard-service.ts`**
   Fungsi utama `loadDashboardData(db: SQLiteDatabase, referenceDate: string = todayISODate()): Promise<DashboardData>`:
   - Menjalankan `syncExpiredCooldowns(db)` terlebih dahulu agar item `wishlists` yang masa tunggu *Impulsive Cooler*-nya telah berakhir otomatis berstatus `'ready'`.
   - Menjalankan query repository secara paralel (`Promise.all`) bersama `listHabitsWithStatus(db, { includeArchived: false, date: referenceDate })` dan `listMaintenanceItems(db)`.
   - Menghitung status perawatan via `attachMaintenanceStatus(maintenanceItems, referenceDate)` dari `maintenance-service.ts` (menjaga *single source of truth* ambang rasio `0.85`).
   - Menggabungkan dan mengurutkan daftar `attentionItems` berdasarkan tingkat urgensi:
     1. Item lewat jatuh tempo (`daysUntilDue < 0`) atau servis `due` (`urgencyScore` terendah/teratas).
     2. Jatuh tempo hari ini (`daysUntilDue === 0`).
     3. Mendekati jatuh tempo H-1 s/d H-7 (`daysUntilDue` naik) dan servis `soon` (urut `progressRatio` tertinggi).

4. **`src/screens/home-screen.tsx` & `src/components/backup-restore-card.tsx`**
   - `BackupRestoreCard` menerima prop opsional `onRestoreSuccess?: () => void` yang dipanggil setelah `restoreDatabaseBackup` sukses agar `HomeScreen` langsung memuat ulang `loadDashboardData(db)`.

---

### 5.4. Spesifikasi Query SQLite & Parameter

Seluruh query menggunakan parameter waktu lokal yang dihitung di layer service:
- `today`: tanggal hari ini `YYYY-MM-DD` (zona waktu lokal dari `todayISODate()`).
- `monthPattern`: prefix bulan berjalan `${today.slice(0, 7)}-%` (mis. `'2026-12-%'`).
- `horizonDate`: `YYYY-MM-DD` untuk `today + 7 hari` dalam zona waktu lokal.
- `nowTimestamp`: ISO-8601 UTC (`nowISO()`) untuk evaluasi `cooldown_until` pada `wishlists`.

#### Q1 — Ringkasan Pengeluaran Hari Ini & Bulan Ini (`expenses`)
Menggunakan indeks `idx_expenses_spent_at (spent_at)` dalam satu kali baca:
```sql
SELECT
  COALESCE(SUM(CASE WHEN spent_at = ? THEN amount ELSE 0 END), 0) AS today_total,
  COALESCE(SUM(CASE WHEN spent_at = ? THEN 1 ELSE 0 END), 0) AS today_count,
  COALESCE(SUM(amount), 0) AS month_total
FROM expenses
WHERE spent_at LIKE ?;
-- Params: [today, today, monthPattern]
```

#### Q2 — Subscriptions Aktif Jatuh Tempo / Overdue H-7 (`subscriptions`)
Menggunakan indeks `idx_subscriptions_active` dan `idx_subscriptions_due_date`:
```sql
SELECT
  id, name, amount, billing_cycle, next_due_date, category, source
FROM subscriptions
WHERE is_active = 1
  AND next_due_date <= ?
ORDER BY next_due_date ASC, amount DESC;
-- Params: [horizonDate]
```

#### Q3a — Total Sisa Utang vs Piutang Aktif (`debts` + `debt_payments`)
Menghitung sisa aktual (`amount - total_paid`, minimal `0`) tanpa *N+1 query*, memanfaatkan `idx_debts_status` dan `idx_debt_payments_debt_id`:
```sql
SELECT
  d.type,
  COUNT(*) AS active_count,
  COALESCE(SUM(MAX(0, d.amount - COALESCE(p.total_paid, 0))), 0) AS total_remaining
FROM debts d
LEFT JOIN (
  SELECT debt_id, SUM(amount) AS total_paid
  FROM debt_payments
  GROUP BY debt_id
) p ON p.debt_id = d.id
WHERE d.status IN ('unpaid', 'partial')
GROUP BY d.type;
-- Params: []
```

#### Q3b — Daftar Utang/Piutang Jatuh Tempo H-7 & Overdue (`debts` + `debt_payments`)
Memanfaatkan `idx_debts_status`, `idx_debts_due_date`, dan `idx_debt_payments_debt_id`:
```sql
SELECT
  d.id,
  d.party_name,
  d.type,
  d.amount,
  d.due_date,
  d.status,
  MAX(0, d.amount - COALESCE(p.total_paid, 0)) AS remaining_amount
FROM debts d
LEFT JOIN (
  SELECT debt_id, SUM(amount) AS total_paid
  FROM debt_payments
  GROUP BY debt_id
) p ON p.debt_id = d.id
WHERE d.status IN ('unpaid', 'partial')
  AND d.due_date IS NOT NULL
  AND d.due_date <= ?
ORDER BY d.due_date ASC, remaining_amount DESC;
-- Params: [horizonDate]
```

#### Q4 — Servis & Oli Motor Perlu Perhatian (`maintenance_items`)
Menggunakan fungsi existing `listMaintenanceItems(db)` lalu dihitung dengan `attachMaintenanceStatus(items, today)`:
```sql
SELECT * FROM maintenance_items
ORDER BY updated_at DESC, created_at DESC;
-- Filter di service: statusInfo.status IN ('due', 'soon')
```

#### Q5 — Checklist Habit Aktif & Streak (`habits` + `habit_logs`)
Menggunakan fungsi existing `listHabitsWithStatus(db, { includeArchived: false, date: today })` yang memanfaatkan `idx_habits_archived` dan `idx_habit_logs_unique`:
```sql
SELECT * FROM habits WHERE is_archived = 0 ORDER BY is_archived ASC, created_at DESC;
SELECT habit_id, completed_date FROM habit_logs ORDER BY completed_date DESC;
-- Sorting di service: completedToday ASC (belum dicentang di atas), currentStreak DESC, created_at DESC
```

#### Q6 — Sinkronisasi & Ringkasan Wishlist Siap Dibeli (`wishlists`)
1. Sinkronisasi masa tunggu *Impulsive Cooler* via `syncExpiredCooldowns(db)`:
   ```sql
   UPDATE wishlists
   SET status = 'ready', updated_at = ?
   WHERE status = 'waiting'
     AND cooldown_until IS NOT NULL
     AND cooldown_until <= ?;
   -- Params: [nowTimestamp, nowTimestamp]
   ```
2. Hitung ringkasan status aktif & ambil maksimal 3 item `ready` terpenting (memanfaatkan `idx_wishlists_status` dan `idx_wishlists_priority`):
   ```sql
   SELECT
     COALESCE(SUM(CASE WHEN status = 'ready' THEN 1 ELSE 0 END), 0) AS ready_count,
     COALESCE(SUM(CASE WHEN status = 'waiting' THEN 1 ELSE 0 END), 0) AS waiting_count
   FROM wishlists
   WHERE status IN ('ready', 'waiting');
   ```
   ```sql
   SELECT id, name, estimated_price, priority
   FROM wishlists
   WHERE status = 'ready'
   ORDER BY
     CASE priority
       WHEN 'high' THEN 0
       WHEN 'medium' THEN 1
       WHEN 'low' THEN 2
       ELSE 3
     END,
     updated_at DESC
   LIMIT 3;
   ```

#### Q7 — Ringkasan Progres Sinking Funds (`sinking_funds`)
```sql
SELECT
  COUNT(*) AS active_count,
  COALESCE(SUM(CASE WHEN current_amount >= target_amount AND target_amount > 0 THEN 1 ELSE 0 END), 0) AS completed_count,
  COALESCE(SUM(current_amount), 0) AS total_saved,
  COALESCE(SUM(target_amount), 0) AS total_target
FROM sinking_funds;
```

#### Q8 — Ringkasan Pipeline Lamaran Kerja (`jobs`)
Memanfaatkan indeks `idx_jobs_status (status)`:
```sql
SELECT status, COUNT(*) AS count
FROM jobs
GROUP BY status;
-- Agregasi di service:
-- totalActiveProcess = applied + hr_interview + technical_test + user_interview + offering
-- interviewTestCount = hr_interview + technical_test + user_interview
```

#### Q9 — Catatan Cepat yang Disematkan (`notes`)
Memanfaatkan indeks komposit `idx_notes_pinned_updated (is_pinned, updated_at)`:
```sql
SELECT id, title, content, updated_at
FROM notes
WHERE is_pinned = 1
ORDER BY updated_at DESC
LIMIT 3;
```

---

### 5.5. Siklus Refresh & Penanganan Empty State

1. **Pemuatan & Refresh Data:**
   - Memuat data setiap kali tab **Home** aktif menggunakan `useFocusEffect` (tanpa berkedip kasar: tampilkan *skeleton/spinner* hanya saat `initialLoading` pertama kali, sedangkan fokus berikutnya memperbarui state secara mulus).
   - Mendukung tarik-untuk-muat-ulang (`RefreshControl`) pada `ScrollView`.
   - Saat user mencentang/membatalkan habit di Zona 3, panggil `toggleHabitCompletion(db, habitId, today)` lalu muat ulang state dashboard.
   - Saat user menyelesaikan Import JSON pada `BackupRestoreCard` (Zona 6), callback `onRestoreSuccess` langsung memicu pemuatan ulang seluruh data dashboard.

2. **Kondisi Data Kosong (Fresh Install vs Sebagian Kosong):**
   - **Fresh Install (`hasAnyUserData === false`):** Hero (Zona 1) beserta 4 tombol Quick Actions tetap tampil penuh dengan nominal `Rp 0`, diikuti satu kartu panduan singkat *"Mulai Gunakan KalaKu"* (ajakan mencatat pengeluaran, membuat habit, atau memulihkan cadangan JSON di bawah) dan `BackupRestoreCard` (Zona 6), sehingga layar pertama kali dibuka terasa bersih, ramah, dan siap melakukan *Restore JSON* di HP baru.
   - **Sebagian Modul Kosong (`hasAnyUserData === true`):**
     - Zona 2 kosong → tampilkan banner hijau ringkas *"Tidak ada tagihan, utang, atau jadwal servis mendesak dalam 7 hari ke depan"*.
     - Zona 3 tanpa habit aktif → tampilkan kartu ringkas dengan tombol `+ Buat Habit Harian`.
     - Zona 4 & Zona 5 → kartu ringkasan tetap menampilkan angka `0` / `Rp 0` secara proporsional; sub-daftar **Pinned Notes** hanya dirender apabila terdapat minimal 1 catatan dengan `is_pinned = 1`.
