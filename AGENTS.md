# ResumoAI Agent Notes

## Source Of Truth
- `CLAUDE.md` only points back to this file; keep repo-specific instructions here.
- Ignore `README.md` for workflow decisions. It is still the default create-next-app text.

## Stack And Layout
- App uses `Next.js 15` with `App Router` under `src/app`.
- Use the `@/*` path alias from `tsconfig.json` for imports under `src`.
- Shared UI/helpers currently live in `src/components` and `src/lib`.
- `src/lib/prisma.ts` already implements the global Prisma singleton pattern; reuse it instead of creating new clients.

## Styling
- Tailwind is configured through `@import "tailwindcss"` in `src/app/globals.css` with `@tailwindcss/postcss` in `postcss.config.mjs`.
- Dark theme is forced globally by `className="dark"` on `src/app/layout.tsx`. Do not rely on system theme unless intentionally changing product behavior.

## Prisma
- Prisma is on v6, not v7. Keep it there unless you intentionally migrate the setup.
- SQLite is the active datasource via `DATABASE_URL` in `.env`; local DB file is `prisma/dev.db`.
- Current Prisma workflow is `npm run prisma:generate` then `npm run prisma:push` after schema changes.
- `.env*` is gitignored, so any new required env vars should be documented in code or follow-up docs.

## Verification
- Main verification commands are `npm run lint` and `npm run build`.
- There is no test suite or CI workflow yet. Do not claim tests exist.
- `build` already includes Next.js type checking and lint integration, but run `lint` separately when touching config or broad code paths.

## Lint/Config Quirk
- ESLint uses flat config compatibility mode in `eslint.config.mjs` via `FlatCompat`. Do not switch back to the create-next-app import style unless you also verify it works with the pinned Next 15 / ESLint 9 combo.

## Current Product Shape
- Current entrypoint is a minimal landing page in `src/app/page.tsx`.
- Prisma schema already includes auth, summaries, usage, and subscription models for the planned SaaS; extend the existing schema instead of rethinking those base entities from scratch.

## Next.js Rule
- This repo intentionally keeps the warning that this Next.js version may differ from older defaults. Before using uncertain framework behavior, check the relevant docs under `node_modules/next/dist/docs/`.
