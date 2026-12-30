# Project Rules — KalaKu

## Stack & Architecture
- **Framework:** React Native with **Expo** (managed workflow) + **TypeScript**.
- **Storage:** 100% offline using **`expo-sqlite`**. Never add backend servers, cloud auth, or network-dependent core features.
- **Separation of Concerns:** Keep SQL queries inside `src/db/`, business logic inside `src/services/`, shared types inside `src/types/`, reusable UI inside `src/components/`, and screens inside `src/screens/`.

## Code Conventions
- Always use strict TypeScript types; avoid `any`.
- Use UUID strings for primary keys and ISO-8601 strings (`YYYY-MM-DD` or full timestamp) for dates.
- Store currency values (`amount`, `estimated_price`) as integer Rupiah (`INTEGER`), formatted only in the UI layer.
- Use parameterized SQL queries (`?` placeholders) exclusively to prevent SQL errors/injection.
- Keep components small, mobile-first, responsive, and easy to tap with one hand.
- Validate all form inputs before writing to SQLite.

## Scope Discipline
- Do not add file converter features, Docker configs, or external API dependencies.
- Keep MVP focused on: `Job Tracker`, `Debt Tracker`, `Wishlist & Impulsive Cooler`, and `JSON Export/Import`.
