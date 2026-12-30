# AGENTS.md — Tumio Parbe LMS

> Entry point for human developers and AI coding agents. Read this first, then open the linked `docs/` files relevant to your task.

## 1. Project Snapshot

- **Name:** Tumio Parbe (`tumioparbe-frontend`) — Full-stack Next.js LMS for kids & teens performing arts (recitation, elocution, stage craft).
- **Branch:** `feat/nextjs-lms-migration` (complete migration from legacy Django backend into full-stack Next.js App Router).
- **Language:** Bilingual Bangla (`bn`, default) & English (`en`) via `src/i18n/provider.tsx`.

## 2. Installed Stack & Versions

| Layer | Technology & Version |
| :--- | :--- |
| Framework | Next.js `^15.2.0` (App Router), React `^19.0.0`, TypeScript `^5` |
| Styling & UI | Tailwind CSS `^4`, `@tailwindcss/postcss`, `@base-ui/react`, Radix Tabs/Toast, `lucide-react`, `sonner` |
| Database & ORM | PostgreSQL (Neon serverless in prod, `pg` locally) + Drizzle ORM `^0.45.4` + `drizzle-kit ^0.31.11` |
| Auth & Validation | Better Auth crypto (`better-auth ^1.7.32`), custom `tp_session` DB sessions, `zod ^4.6.7`, `react-hook-form ^7.94.0` |
| Integrations | bKash Tokenized Checkout, Google Meet REST API v2 (OAuth), Cloudflare R2 (`@aws-sdk/client-s3`), Greenweb BD SMS, Resend Email |
| Client Media/Export | `jspdf ^4.2.1`, `html2canvas ^1.4.1`, `qrcode ^1.5.4`, `recharts ^2.15.1` |

## 3. Essential Commands

```bash
npm install              # Clean install (no flags needed; Zod v4 aligns with better-auth)
npm run dev              # Local dev server (http://localhost:3000)
npm run typecheck        # tsc --noEmit
npm run lint             # next lint
npm run build            # Production Next.js build (69 routes)
npm test                 # Unit & security tests (tsx tests/run-tests.ts)
npm run test:e2e         # Live API & security E2E suite against running server (tsx tests/e2e-api.ts)
npm run db:push          # Push Drizzle schema to DATABASE_URL
npm run db:seed          # Seed default settings, SMS/email templates, and initial admin
npm run db:studio        # Open Drizzle Studio
```

## 4. Architecture & Code Boundaries

- **App Router Pages:** `src/app/` — Public (`/`), Auth (`/(auth)/*`), Parent/Learner (`/dashboard/*`), Teacher (`/teacher`), Admin (`/admin/*`), Public Forms (`/forms/[slug]`), Tickets (`/tickets/[code]`), Payment Callbacks (`/payment/*`).
- **API Routes:** `src/app/api/` — 47 Next.js Route Handlers. Every protected route must call `requireAuth()`, `requireTeacher()`, or `requireAdmin()` from `src/lib/auth/rbac.ts`.
- **Database:** `src/db/index.ts` (auto-switches `pg` for localhost vs `@neondatabase/serverless` + `ws` for Neon) and `src/db/schema/*.ts` (31 tables across 7 modules).
- **Domain Services:** `src/lib/` — `auth/`, `security/`, `payments/`, `meet/`, `storage/`, `sms/`, `email/`, `validators/`, `analytics/`, `api/errors.ts`, `activity.ts`.
- **UI Primitives & Tokens:** `src/components/ui/` and `src/styles/design-tokens/domain-tokens.css`.

## 5. Non-Negotiable Guardrails

1. **Zero Secret Leaks:** Never commit `.env.local` or expose raw tokens (`google_meet_tokens.refresh_token`, `bkash_tokens.id_token`) in API responses or logs.
2. **End-User Error Hygiene:** Always return sanitized errors via `handleRouteError()` in `src/lib/api/errors.ts`; never leak stack traces, SQL errors, or env var names to clients.
3. **Security Helpers:** Use `sanitizeNextPath`, `isSafeHttpUrl`, `timingSafeEqualHex`, and `checkRateLimit` from `src/lib/security/index.ts`.
4. **Design Rules:** Brand red (`#DE0000` / `#C81E2B`) stays in `<Logo />` and destructive/live badges only. Primary CTAs use `--tp-cta` magenta-pink (`#E6327C`). Prefer borderless surface contrast + soft shadows (`--tp-shadow-card`) over 1px borders. Default theme is **light** with `<LightDarkSwitch />`.
5. **Zod v4 Syntax:** Use `z.record(z.string(), z.unknown())` (2 args) and `err.issues` (never `.errors`).

## 6. Documentation Index (`docs/`)

- [`docs/PROJECT.md`](docs/PROJECT.md) — Product scope, roles, business rules, env vars, hosting.
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — Directory layout, auth/payment/Meet/R2 flows, error handling.
- [`docs/DATABASE.md`](docs/DATABASE.md) — Full 31-table Drizzle PostgreSQL schema reference.
- [`docs/API_REFERENCE.md`](docs/API_REFERENCE.md) — Complete 47-endpoint API reference with RBAC rules.
- [`docs/DESIGN.md`](docs/DESIGN.md) — Design tokens, typography, borderless depth, bilingual UX patterns.
- [`docs/SECURITY_AND_TESTING.md`](docs/SECURITY_AND_TESTING.md) — Security hardening, dev OTP, unit & E2E testing.
- [`docs/DECISIONS.md`](docs/DECISIONS.md) — Architectural Decision Records (ADRs).
- [`docs/BUGS.md`](docs/BUGS.md) — Resolved bugs, root causes, and gotchas to avoid.
- [`docs/TASKS.md`](docs/TASKS.md) — Active backlog, production checklist, and handoff state.
- [`docs/PROGRESS.md`](docs/PROGRESS.md) — Reverse-chronological milestone changelog.
