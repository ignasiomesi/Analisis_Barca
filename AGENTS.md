<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Project Guidance

## Stack and structure

- This is a Next.js 16 App Router application using React 19, TypeScript, Tailwind CSS 4, Supabase PostgreSQL, and the `@/*` alias for `src/*`.
- Route entry points live in `src/app/`.
- Reusable UI lives in `src/components/`.
- Domain types live in `src/types/`.
- Server-side data access and analysis logic live in `src/lib/`.
- Operational synchronization scripts live in `scripts/`.
- Database migrations and Supabase-related files live in `supabase/`.
- Automation workflows live in `.github/workflows/`.

Main routes:

- `/` — main FC Barcelona statistics dashboard.
- `/partidos/[id]` — dynamic match detail page.
- `/tactica` — tactical analysis and opponent-preparation view backed by Supabase data.

## Project objective

The application analyzes FC Barcelona matches and prepares data for the next official opponent.

The core analysis window consists of:

- Barcelona's latest 20 completed official matches.
- The current opponent's latest 20 completed official matches.
- The next scheduled official Barcelona match.

The opponent must be detected dynamically. Do not hardcode Getafe, Galatasaray, or any other opponent into the main analysis flow.

Historical matches remain stored even when they leave the active 20-match analysis window.

## Core data pipeline

The production update pipeline (`scripts/update-analysis-pipeline.mjs`) runs 5 sequential steps:

1. Analysis Window
2. Player Window
3. Lineup Window
4. Pre-match Model Snapshots
5. Post-match Validation

The master command is:

```bash
npm run update-analysis
```
