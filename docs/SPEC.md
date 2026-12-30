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

---

## 3. Navigation Structure (Bottom Tabs)
1. **Home / Overview** — Ringkasan cepat (total utang vs piutang aktif, lamaran aktif, wishlist siap dibeli) + tombol Export/Import JSON.
2. **Jobs** — Daftar lamaran, search bar, filter chip status, tambah/edit/hapus.
3. **Debts** — Ringkasan utang vs piutang, filter `All / Utang / Piutang`, riwayat cicilan.
4. **Wishlist** — Daftar wishlist, countdown timer **Impulsive Cooler**, aksi tandai dibeli/batal setelah timer selesai.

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
