# AGENTS.md — Tumio Parbe LMS

> Entry point for human developers and AI coding agents. Read this first, then open the linked `docs/` files relevant to your task.

## 1. Project Snapshot

- **Name:** Tumio Parbe (`tumioparbe-frontend`) — Full-stack Next.js LMS for kids & teens performing arts (recitation, elocution, stage craft).
- **Branch:** `main` (full-stack Next.js App Router LMS; legacy frontend-only app archived at `origin/archive/legacy-frontend`).
- **Language:** Bilingual English (`en`, default) & Bangla (`bn`) via `src/i18n/provider.tsx`.

## 2. Installed Stack & Versions

| Layer | Technology & Version |
| :--- | :--- |
| Framework | Next.js `16.5.3` (App Router, Turbopack), React `19.3.1`, TypeScript `^5.9.3` |
| Styling & UI | Tailwind CSS `4.3.5`, `@tailwindcss/postcss`, `@base-ui/react`, Radix Tabs/Toast, `lucide-react`, `sonner` |
| Database & ORM | PostgreSQL (Neon serverless in prod, `pg` locally) + Drizzle ORM `^0.45.4` + `drizzle-kit ^0.31.11` |
| Auth & Validation | Better Auth crypto (`better-auth ^1.7.32`), custom `tp_session` DB sessions, `src/proxy.ts`, `zod ^4.6.7`, `react-hook-form ^7.95.0` |
| Integrations | bKash Tokenized Checkout, Google Meet REST API v2 (OAuth), Cloudflare R2 (`@aws-sdk/client-s3`), Greenweb BD SMS, Resend Email |
| Client Media/Export | `jspdf ^4.2.1`, `html2canvas ^1.4.1`, `qrcode ^1.5.4`, `recharts ^2.15.4` |

## 3. Essential Commands

```bash
npm install              # Clean install
npm run dev              # Local dev server with Turbopack (http://localhost:3000)
npm run typecheck        # tsc --noEmit
npm run lint             # next lint
npm run build            # Production Next.js build (85 routes, Turbopack)
npm test                 # Unit & security tests (tsx tests/run-tests.ts)
npm run test:e2e         # Live API & security E2E suite against running server (tsx tests/e2e-api.ts)
npm run db:push          # Push Drizzle schema to DATABASE_URL
npm run db:seed          # Seed default settings, SMS/email templates, and initial admin
npm run db:studio        # Open Drizzle Studio
```

## 4. Architecture & Code Boundaries

- **App Router Pages:** `src/app/` — Public (`/`), Auth (`/(auth)/*`), Parent/Learner (`/dashboard/*`), Teacher (`/teacher`), Admin (`/admin/*`), Shared Resource Detail (`/resources/[id]` inside role-matched dashboard layout), Public Forms (`/forms/[slug]`), Tickets (`/tickets/[code]`), Payment Callbacks (`/payment/*`).
- **Route Proxy:** `src/proxy.ts` (Next.js 16 convention, migrated from `middleware.ts`).
- **API Routes:** `src/app/api/` — Next.js Route Handlers. Every protected route must call `requireUser()`, `requireTeacher()`, or `requireAdmin()` from `src/lib/auth/rbac.ts`.
- **Database:** `src/db/index.ts` (auto-switches `pg` for localhost vs `@neondatabase/serverless` + `ws` for Neon) and `src/db/schema/*.ts`.
- **Domain Services:** `src/lib/` — `auth/`, `security/`, `payments/`, `meet/`, `storage/` (including `compress-image.ts` and `r2.ts`), `sms/`, `email/`, `validators/`, `analytics/`, `api/errors.ts`, `activity.ts`.
- **UI Primitives & Tokens:** `src/components/ui/` and `src/styles/design-tokens/domain-tokens.css`.

## 5. Non-Negotiable Guardrails

1. **Zero Secret Leaks:** Never commit `.env.local` or expose raw tokens in API responses or logs.
2. **End-User Error Hygiene:** Always return sanitized errors via `handleRouteError()` in `src/lib/api/errors.ts`; never leak stack traces, SQL errors, or env var names to clients.
3. **Form Validation & Submit Rules:** All forms' submit buttons must remain **disabled until all required fields are filled and valid** (use `mode: 'onChange'` + `isValid` for React Hook Form, or explicit required-field checks for controlled forms). Mark errored fields in red (`aria-invalid` styles in `src/components/ui/input.tsx`) and display errors directly beneath the offending field. Reserve `<InlineFeedback />` near the submit button for form-level errors.
4. **Security Helpers:** Use `sanitizeNextPath`, `isSafeHttpUrl`, `timingSafeEqualHex`, and `checkRateLimit` from `src/lib/security/index.ts`.
5. **Design Rules:** Brand red (`#DE0000` / `#C81E2B`) stays in `<Logo />` and destructive/live badges only. Primary CTAs use `--tp-cta` (`#E6327C`) with matching Tailwind color shadows (no arbitrary CSS-variable shadows on `buttonVariants.default`). Prefer borderless surface contrast + soft shadows (`--tp-shadow-card`). Default theme is **light**. No `Star`/`Stars`/`Sparkles` icons anywhere. Use `<ConfirmDialog />` for all deletions and critical actions.
6. **Zod v4 Syntax:** Use `z.record(z.string(), z.unknown())` (2 args) and `err.issues` (never `.errors`).

## 6. Mandatory Skills & Living-Docs Discipline

Always apply these skills when working in this repo:
- `agentic-dev-workflow`
- `frontend-design`
- `ui-ux-pro-max`
- `modern-web-guidance`
- `tailwind-design-system`
- `tailwind-4-docs`

Maintenance rules:
- **Periodically update `C:\Users\Aminul\.agents\skills\agentic-dev-workflow`** with proven workflow improvements learned while building.
- **Continuously maintain `AGENTS.md` and `docs/`** (`PROJECT.md`, `ARCHITECTURE.md`, `DESIGN.md`, `TASKS.md`, `DECISIONS.md`, `BUGS.md`, `PROGRESS.md`) — recording key instructions, overall plan, detailed current-feature plan, active task, next task, and completed milestones so context survives compaction or session switches.

## 7. Documentation Index (`docs/`)

- [`docs/PROJECT.md`](docs/PROJECT.md) — Product scope, roles, business rules, env vars, hosting.
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — Directory layout, auth/payment/Meet/R2 flows, error handling.
- [`docs/DATABASE.md`](docs/DATABASE.md) — Full Drizzle PostgreSQL schema reference.
- [`docs/API_REFERENCE.md`](docs/API_REFERENCE.md) — API endpoint reference with RBAC rules.
- [`docs/DESIGN.md`](docs/DESIGN.md) — Design tokens, typography, borderless depth, form UX rules, bilingual patterns.
- [`docs/SECURITY_AND_TESTING.md`](docs/SECURITY_AND_TESTING.md) — Security hardening, dev OTP, unit & E2E testing.
- [`docs/DECISIONS.md`](docs/DECISIONS.md) — Architectural Decision Records (ADRs).
- [`docs/BUGS.md`](docs/BUGS.md) — Resolved bugs, root causes, and gotchas to avoid.
- [`docs/TASKS.md`](docs/TASKS.md) — Active backlog, production checklist, and handoff state.
- [`docs/PROGRESS.md`](docs/PROGRESS.md) — Reverse-chronological milestone changelog.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
