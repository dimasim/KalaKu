# Product Requirements Document (PRD): KalaKu

## 1. Overview & Objectives
**KalaKu** adalah aplikasi mobile pribadi (*100% offline-first*) untuk membantu produktivitas harian, pencatatan finansial ringan, manajemen lamaran kerja, dan daftar wishlist dalam satu aplikasi terpusat di HP.

- **Target User:** Single-user (pribadi).
- **Goal Utama:** Menggantikan banyak aplikasi/catatan terpisah dengan satu app HP yang cepat, ringan, privat, dan **100% offline** tanpa butuh server atau internet.
- **Workflow Development:** Spec-driven development (menggunakan `.agents/rules/rules.md`, `docs/PRD.md`, dan `docs/SPEC.md`).

---

## 2. Tech Stack & Constraints
- **Platform:** React Native (**Expo**) — diuji langsung di HP via **Expo Go**.
- **Bahasa:** TypeScript.
- **Database:** **`expo-sqlite`** (lokal 100% di penyimpanan internal HP).
- **Backup/Restore:** Export & Import data ke file **JSON** lokal.
- **Offline Requirement:** Semua fitur CRUD berjalan penuh tanpa koneksi internet.

---

## 3. Core Features

### 3.1. Keuangan Pribadi
Semua fitur finansial pribadi dikelompokkan dalam satu modul agar rapi dan mudah dipantau:

#### a. List Utang & Piutang (`Debt Tracker`)
- Mencatat daftar utang (saya berutang) dan piutang (orang lain berutang).
- Field utama: Nama pihak, nominal, tipe (`debt` / `receivable`), tanggal transaksi, jatuh tempo (opsional), catatan, status (`unpaid` / `partial` / `paid`).
- Riwayat cicilan/pelunasan bertahap (`debt_payments`).
- Ringkasan total utang vs. piutang aktif di bagian atas layar.

#### b. Pencatat Pengeluaran Cepat (`Quick Expense`)
- Input cepat hanya nominal + kategori (dan catatan opsional) tanpa ribet akuntansi.
- Ringkasan total pengeluaran harian/bulanan per kategori.

#### c. Subscription & Tagihan Rutin (`Subscriptions`)
- Mencatat langganan bulanan/tahunan atau tagihan rutin (Netflix, Spotify, kost, internet, domain, dll.).
- Field utama: Nama layanan, nominal, siklus (`monthly` / `yearly` / `custom`), tanggal jatuh tempo berikutnya, status aktif/nonaktif.
- Pengingat notifikasi lokal sebelum jatuh tempo *(opsional/bertahap)*.

#### d. Sinking Funds / Tabungan Target (`Sinking Funds`)
- Mencatat target tabungan kecil (servis motor, dana darurat, barang dari Wishlist, dll.) lengkap dengan progress bar.
- Mendukung riwayat setor/tarik dana (`sinking_fund_transactions`).
- Opsional bisa ditautkan ke item `wishlists`.

#### e. Daftar Wishlist (`Wishlist & Impulsive Cooler`)
- Mencatat barang yang ingin dibeli beserta harga estimasi, link produk, dan prioritas (`low`/`medium`/`high`).
- **Fitur "Impulsive Cooler" (24–72 jam):** Item baru bisa ditandai masa tunggu; status pembelian baru aktif setelah timer selesai agar mencegah *impulsive buying*.

### 3.2. Manajemen Loker & Lamaran (`Job Tracker`)
- Mencatat setiap lowongan yang dilamar dalam tampilan daftar/kartu yang rapi.
- Field utama: Nama perusahaan, posisi, platform/link loker, lokasi/sistem kerja (`onsite`/`hybrid`/`remote`), status lamaran (`saved`, `applied`, `hr_interview`, `technical_test`, `user_interview`, `offering`, `rejected`), tanggal *apply*, dan catatan/kontak HR.
- Filter cepat berdasarkan status & pencarian nama perusahaan/posisi.

### 3.3. Habit Tracker (`Habits`)
- Checklist kebiasaan harian sederhana (olahraga, baca, minum air, dll.).
- Menghitung *streak* berturut-turut dan riwayat harian (`habit_logs`).

### 3.4. Servis & Perawatan Kendaraan/Barang (`Maintenance`)
- Fokus utama: tidak lupa jadwal ganti oli motor / servis berkala.
- Mencatat objek (mis. Motor Vario, AC, dll.), **KM terakhir servis/ganti oli**, **interval KM atau hari** (mis. tiap 2.000 km atau 60 hari), dan tanggal terakhir servis.
- User dapat memperbarui KM saat ini dengan cepat untuk melihat status: **Aman / Segera / Waktunya Ganti Oli**.
- Menyimpan riwayat servis & biaya (`maintenance_logs`).

### 3.5. Quick Notes (`Notes`)
- Catatan cepat / to-do ringan dengan autosave dan opsi pin catatan penting.

### 3.6. Dashboard "Hari Ini" *(Konsep Menyusul / TBD)*
- Disiapkan sebagai layar beranda untuk menampilkan ringkasan lintas fitur yang perlu perhatian hari ini (mis. tagihan/cicilan jatuh tempo, habit belum dicentang, pengingat ganti oli, wishlist siap dibeli).
- Tata letak dan konsep visual final akan ditentukan saat tahap desain UI.

### 3.7. Backup & Restore (Offline Data Safety)
- Export seluruh tabel SQLite ke 1 file JSON.
- Import JSON untuk memulihkan data jika ganti HP atau reinstall app.

---

## 4. Backlog / Ide Masa Depan
- **Snippets & Command Vault:** Penyimpanan command Linux/Docker/SQL dengan tombol *one-click copy*.
- **Brankas Dokumen / Info Penting (Offline Vault):** Simpan nomor penting (KTP, SIM, NPWP, BPJS, dll.) dengan kunci biometrik.
- **App Lock (PIN / Biometrik):** Mengamankan seluruh data pribadi di dalam aplikasi.
- **Decision Maker / Spin the Wheel:** Randomizer cepat.
- **Countdown Tanggal Penting:** Hitung mundur menuju gajian, liburan, atau deadline.

---

## 5. Out of Scope (Untuk MVP)
- Konversi file (PDF/Image/DOCX).
- Backend server, cloud sync otomatis, atau multi-user/login publik.
- Integrasi mutasi bank / e-wallet.

---

## 6. Roadmap Implementasi

> Setiap step di bawah dirancang agar selesai dalam **1 prompt chat AI**. Kerjakan berurutan, tes di Expo Go, commit, lalu centang `[x]` sebelum lanjut.
>
> **Template prompt:** `Baca .agents/rules/rules.md, docs/PRD.md, dan docs/SPEC.md. Kerjakan Roadmap Step <N> saja: <judul>. Jangan sentuh fitur lain.`

### Fase 0 — Persiapan
- [ ] **Step 0 — Finalisasi dokumen:** `docs/PRD.md`, `docs/SPEC.md`, dan `.agents/rules/rules.md` final.

### Fase 1 — Fondasi
- [ ] **Step 1 — Init project:** Expo + TypeScript, install `expo-sqlite`, buat struktur folder `src/` sesuai SPEC §4. *Done:* app kosong jalan di Expo Go.
- [ ] **Step 2 — Navigasi dasar:** Bottom tab 4 menu (Home, Keuangan, Jobs, Daily) + hub screen Keuangan & Daily berisi menu ke screen placeholder tiap modul. *Done:* semua layar bisa dibuka.
- [ ] **Step 3 — Database core & utils:** `database.ts` (open `kalaku.db`, `PRAGMA foreign_keys = ON`), `migrations.ts` (runner berbasis `PRAGMA user_version`, tiap modul menambah migrasi sendiri), helper UUID, tanggal ISO, dan format Rupiah. *Done:* DB terinisialisasi saat app start tanpa error.
- [ ] **Step 4 — Komponen UI reusable & tema:** `Card`, `Badge`, `FilterChip`, `EmptyState`, `ModalForm`, input nominal Rupiah, dan konstanta warna/spacing. *Done:* komponen bisa dipakai di screen placeholder.

### Fase 2 — Tahap 1: Keuangan Inti & Backup
- [ ] **Step 5 — Debt: data layer:** type, migrasi `debts` + `debt_payments` + index, repository CRUD, service hitung sisa & auto-status (`unpaid`/`partial`/`paid`).
- [ ] **Step 6 — Debt: UI utama:** list utang/piutang, ringkasan total aktif di atas, form tambah/edit/hapus, filter tipe & status.
- [ ] **Step 7 — Debt: cicilan:** layar detail + riwayat `debt_payments`, tambah/hapus cicilan, status ter-update otomatis.
- [ ] **Step 8 — Quick Expense: data + input cepat:** migrasi `expenses`, repository, form input nominal + kategori (+ catatan opsional), list pengeluaran terbaru.
- [ ] **Step 9 — Quick Expense: ringkasan:** total harian/bulanan per kategori + pemilih bulan.
- [ ] **Step 10 — Subscriptions: CRUD:** migrasi `subscriptions`, list urut jatuh tempo terdekat, form, toggle aktif/nonaktif, aksi "Sudah Bayar" yang memajukan `next_due_date` sesuai siklus.
- [x] **Step 11 — Subscriptions: notifikasi (opsional):** `expo-notifications` lokal H-x sebelum jatuh tempo; jadwal ulang saat data berubah.
- [x] **Step 12 — Wishlist: CRUD:** migrasi `wishlists`, list + filter prioritas/status, form (harga, link, prioritas, catatan). *(Dikerjakan sebelum Sinking Funds karena `sinking_funds.wishlist_id` mereferensikan `wishlists`.)*
- [x] **Step 13 — Wishlist: Impulsive Cooler:** pilihan masa tunggu 24/48/72 jam, countdown di kartu, auto-transisi `waiting` → `ready`, tombol beli hanya aktif saat `ready`.
- [ ] **Step 14 — Sinking Funds: CRUD:** migrasi `sinking_funds` + `sinking_fund_transactions`, list dengan progress bar, form target (opsional tautkan ke wishlist).
- [ ] **Step 15 — Sinking Funds: transaksi:** detail + riwayat setor/tarik, `current_amount` ter-update dalam satu transaksi DB, validasi saldo tidak minus.
- [ ] **Step 16 — Backup: Export JSON:** service generik yang membaca semua tabel dari daftar migrasi → 1 file JSON (dengan `schema_version` & `exported_at`), simpan/share via `expo-file-system` + `expo-sharing`.
- [ ] **Step 17 — Restore: Import JSON:** pilih file (`expo-document-picker`), validasi `schema_version`, konfirmasi timpa data, restore dalam 1 transaksi (rollback bila gagal).

### Fase 3 — Tahap 2: Karier & Harian
- [ ] **Step 18 — Job Tracker: CRUD:** migrasi `jobs`, list kartu, form lengkap, ubah status cepat.
- [ ] **Step 19 — Job Tracker: filter & search:** filter chip status + search nama perusahaan/posisi.
- [ ] **Step 20 — Habit Tracker:** migrasi `habits` + `habit_logs`, CRUD habit, checklist hari ini, hitung streak, arsip habit.
- [ ] **Step 21 — Maintenance: CRUD & status:** migrasi `maintenance_items` + `maintenance_logs`, form item, service hitung status **Aman / Segera / Waktunya Ganti Oli** (berdasarkan KM dan/atau hari).
- [ ] **Step 22 — Maintenance: update KM & riwayat:** input cepat KM saat ini, catat servis (reset KM/tanggal terakhir), riwayat & biaya.
- [ ] **Step 23 — Quick Notes:** migrasi `notes`, list (pinned di atas), editor autosave (debounce), pin/unpin, hapus.

### Fase 4 — Tahap 3: Dashboard
- [ ] **Step 24 — Konsep Dashboard:** rancang layout "Hari Ini" & query yang dibutuhkan, tulis hasilnya ke `docs/SPEC.md` (tanpa coding).
- [ ] **Step 25 — Bangun Dashboard:** implementasi layar Home sesuai konsep Step 24 + akses Export/Import.

### Fase 5 — Rilis
- [ ] **Step 26 — QA & polish:** cek empty state, validasi form, konsistensi format Rupiah/tanggal, uji backup→restore dengan data semua modul.
- [ ] **Step 27 — Build APK:** setup `eas.json` profil `preview` (APK), konfigurasi `app.json` (nama, ikon, package), jalankan **EAS Build**.
