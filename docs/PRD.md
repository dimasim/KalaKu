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

## 3. Core Features (MVP — Phase 1)

### 3.1. List Utang & Piutang (`Debt Tracker`)
- Mencatat daftar utang (saya berutang) dan piutang (orang lain berutang).
- Field utama: Nama pihak, nominal, tipe (`debt` / `receivable`), tanggal transaksi, jatuh tempo (opsional), catatan, status (`unpaid` / `partial` / `paid`).
- Riwayat cicilan/pelunasan bertahap (`debt_payments`).
- Ringkasan total utang vs. piutang aktif di bagian atas layar.

### 3.2. Manajemen Loker & Lamaran (`Job Tracker`)
- Mencatat setiap lowongan yang dilamar dalam tampilan daftar/kartu yang rapi.
- Field utama: Nama perusahaan, posisi, platform/link loker, lokasi/sistem kerja (`onsite`/`hybrid`/`remote`), status lamaran (`saved`, `applied`, `hr_interview`, `technical_test`, `user_interview`, `offering`, `rejected`), tanggal *apply*, dan catatan/kontak HR.
- Filter cepat berdasarkan status & pencarian nama perusahaan/posisi.

### 3.3. Daftar Wishlist (`Wishlist & Impulsive Cooler`)
- Mencatat barang yang ingin dibeli beserta harga estimasi, link produk, dan prioritas (`low`/`medium`/`high`).
- **Fitur "Impulsive Cooler" (24–72 jam):** Item baru bisa ditandai masa tunggu; status pembelian baru aktif setelah timer selesai agar mencegah *impulsive buying*.

### 3.4. Backup & Restore (Offline Data Safety)
- Export seluruh tabel SQLite ke 1 file JSON.
- Import JSON untuk memulihkan data jika ganti HP atau reinstall app.

---

## 4. Phase 2 / Backlog
- **Quick Scratchpad / Temp Notes:** Catatan cepat autosave.
- **Snippets & Command Vault:** Penyimpanan command Linux/Docker/SQL dengan tombol *one-click copy*.
- **Habit & Streak Tracker Ringan:** Checklist harian sederhana.
- **Subscription & Tagihan Tracker:** Catatan langganan bulanan/tahunan + pengingat jatuh tempo.
- **Decision Maker / Spin the Wheel:** Randomizer cepat.
- **Countdown Tanggal Penting:** Hitung mundur menuju gajian, liburan, atau deadline.

---

## 5. Out of Scope (Untuk MVP)
- Konversi file (PDF/Image/DOCX).
- Backend server, cloud sync otomatis, atau multi-user/login publik.
- Integrasi mutasi bank / e-wallet.

---

## 6. Roadmap Implementasi
1. Finalisasi `docs/PRD.md`, `docs/SPEC.md`, dan `.agents/rules/rules.md`.
2. Setup project Expo + TypeScript + `expo-sqlite` + navigasi tab.
3. Bangun modul Phase 1 berurutan: `Job Tracker` → `Debt Tracker` → `Wishlist` → `Backup/Restore`.
4. Build `.apk` melalui **EAS Build** (cloud) saat MVP selesai.
