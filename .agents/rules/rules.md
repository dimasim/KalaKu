# Project Rules — KalaKu

## Stack & Architecture
- **Framework:** React Native with **Expo** (managed workflow) + **TypeScript**.
- **Storage:** 100% offline using **`expo-sqlite`**. Never add backend servers, cloud auth, or network-dependent core features.
- **Separation of Concerns:** Keep SQL queries inside `src/db/`, business logic inside `src/services/`, shared types inside `src/types/`, reusable UI inside `src/components/`, and screens inside `src/screens/`.

## Code Conventions
- Always use strict TypeScript types; avoid `any`.
- Use UUID strings for primary keys and ISO-8601 strings (`YYYY-MM-DD` or full timestamp) for dates.
- Store currency values (`amount`, `estimated_price`, `target_amount`, `current_amount`, `cost`) as integer Rupiah (`INTEGER`), formatted only in the UI layer.
- Use parameterized SQL queries (`?` placeholders) exclusively to prevent SQL errors/injection.
- Keep components small, mobile-first, responsive, and easy to tap with one hand.
- Validate all form inputs before writing to SQLite.

## Scope Discipline
- Do not add file converter features, Docker configs, or external API dependencies.
- Keep scope focused on personal offline utilities:
  - **Keuangan Pribadi:** `Debt Tracker`, `Quick Expense`, `Subscriptions`, `Sinking Funds`, `Wishlist & Impulsive Cooler`.
  - **Karier & Harian:** `Job Tracker`, `Habit Tracker`, `Servis & Perawatan (Oli Motor)`, `Quick Notes`, `Dashboard ("Hari Ini", konsep TBD)`.
  - **Data Safety:** `JSON Export/Import`.
