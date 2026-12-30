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
1. Finalisasi `docs/PRD.md`, `docs/SPEC.md`, dan `.agents/rules/rules.md`.
2. Setup project Expo + TypeScript + `expo-sqlite` + navigasi dasar.
3. Bangun modul secara bertahap:
   - **Tahap 1 (Keuangan Inti & Backup):** `Debt Tracker` → `Quick Expense` → `Subscriptions` → `Sinking Funds` → `Wishlist` → `Backup/Restore`.
   - **Tahap 2 (Karier & Harian):** `Job Tracker` → `Habit Tracker` → `Servis & Perawatan (Oli Motor)` → `Quick Notes`.
   - **Tahap 3 (Dashboard):** Rancang konsep final & bangun layar `Dashboard ("Hari Ini")`.
4. Build `.apk` melalui **EAS Build** (cloud) saat fitur utama selesai.
