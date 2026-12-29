# Capitol of Kwan

A personal tracker for a year of goals: books, movies, albums, guitar songs, trips, faith (Bible reading, Ramadan, Our Lady of Guadalupe), daily habits, and health (meals and calories, a training log, races).

Live: https://capitol-of-kwan.vercel.app

## Stack

- React 19 + TypeScript + Vite, React Router
- Supabase (Postgres + Auth), with row-level security so each user only sees their own rows
- Deployed on Vercel

Title search when adding items uses free, keyless APIs: Open Library (books), Wikipedia (films) and the iTunes Search API (albums).

## Run locally

```sh
npm install
cp .env.example .env.local   # fill in your Supabase URL and publishable key
npm run dev                  # http://localhost:3000
```

## Database

Migrations live in `supabase/migrations/`. Apply them in order to a fresh Supabase project.

## Deploy

```sh
vercel build --prod
vercel deploy --prebuilt --prod
```

The build reads Supabase settings from `.env.local`, so build locally (or add the two `VITE_SUPABASE_*` variables in Vercel).
