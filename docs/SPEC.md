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
1. **Home / Dashboard ("Hari Ini")** — *Konsep final menyusul (TBD)*; rencana awal memuat ringkasan lintas fitur + tombol Export/Import JSON.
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
