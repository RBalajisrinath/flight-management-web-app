# SkyRoute

Flight search, booking, seat selection, and trip management. Built with Next.js 14, Supabase, Zustand, and Tailwind.

## Setup

1. Create a [Supabase](https://supabase.com) project.
2. **SQL Editor** → run all of `supabase/full_setup.sql`.
3. **Authentication** → enable Email → create user:
   - `demo@skyroute.test` / `DemoPass123!` (auto-confirm)
4. Copy env vars:

```bash
cp .env.example .env.local
```

5. Install and run:

```bash
npm install
npm run generate:icons
npm run dev
```

Open http://localhost:3000

## Search tip

Default date is **today + 3 days**. All routes have flights that day. Re-run `full_setup.sql` if no results show.

## Scripts

| Command | What it does |
|---------|----------------|
| `npm run dev` | Dev server |
| `npm run build` | Production build |
| `npm run start` | Run production (test PWA) |

## PWA

PWA is off in dev. Test with `npm run build` then `npm run start`.
