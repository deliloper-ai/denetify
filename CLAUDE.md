# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## What this is

Denetify (formerly DÜZLEM / code name `kontrolix`; local DB is still `kontrolix_dev`): a multi-tenant management platform for periodic inspection companies. Flow: offer → work order → field inspection report → inspector/approver approval → PDF → customer e-mail → public QR verification (`/r/{token}`) → next-inspection reminder.

The **panel** is a 1:1 rewrite of the live DÜZLEM panel (fc.duzlem.io) on Next.js + PostgreSQL: URLs, menus, texts, CSS classes and flows stay identical to the original — do not "improve" panel screens; only bug fixes may diverge. **Branding is Denetify's own** (name, logo, purple palette): never reintroduce DÜZLEM branding or copy duzlem.io marketing content. Internal identifiers such as `window.duzlem*`, `duzlem-*.js` and CSS class names are referenced by the original scripts and must keep their names; only user-visible brand text was renamed. Original server source was never available; behavior was reconstructed from the live system.

Full project guide (Turkish): `PROJE-REHBERI.md` — read it for setup, module/URL map, report lifecycle and known gaps. Short setup: `KURULUM.md`. Rationale for past changes: `docs/degisiklik-notlari/`.

## Commands

```bash
npm run dev            # http://localhost:3000  (/ = marketing mirror, /login, /admin/...)
npm run typecheck      # tsc --noEmit — main verification step
npm run lint           # eslint
npm run build
npm run db:generate    # after editing src/db/schema → new SQL migration in drizzle/
npm run db:migrate
npm run db:seed        # tenant, roles, permissions, SEED_ADMIN_* user
npx tsx scripts/<file>.ts   # other seed scripts (sync-permissions, seed-yardim, seed-demo-templates, seed-orijinal-ornek — the last one WIPES tenant business data)
pg_restore --clean --if-exists --no-owner --no-acl -d kontrolix_dev demo-veri/denetify-demo.dump   # reset to demo DB
```

There is no test suite. Demo login: `admin@demo.test` / `Demo-Duzlem-2026`.

If `typecheck` reports "Cannot find module …/page.js" in `.next/types/validator.ts`, that is a stale `.next` artifact: delete `.next` and restart dev.

## Next.js 16 specifics

- Middleware is `src/proxy.ts` (only checks the `sid` session cookie + marketing-site routing; real authorization happens server-side).
- Route handler `params` is a Promise; handlers use the typed `RouteContext<"/api/...">` helper: `Number((await ctx.params).id)`.

## Architecture

- **Multi-tenancy:** every business table has `tenant_id`; every query must filter by the session user's tenant. Tenant is resolved from subdomain (`src/lib/tenant.ts`); locally `DEFAULT_TENANT=demo`.
- **Auth:** custom sessions (hashed token in DB, httpOnly `sid` cookie, bcrypt, TOTP 2FA) in `src/lib/auth/`. Permission catalog (`group.action`, e.g. `reports.create`) in `src/lib/auth/permission-catalog.ts`. Pages use `requirePerm(...)`; API routes use `apiUser(...perms)` from `src/lib/api-auth.ts` (returns `{ r }` error Response or `{ u }` user; `u.can(perm)`). API error payloads mimic the original (`{ success: false, message }`, 401/403).
- **Thin routes, logic in `src/lib`:** `src/app/api/**/route.ts` handlers auth-check and delegate to `src/lib/*.ts` (queries, business rules, PDF/e-mail/Excel). Many API endpoints exist because the original frontend scripts call them — keep their URL and response shape.
- **Two kinds of screens** — check which before editing:
  1. React screens: `src/app/(app)/admin/**/page.tsx` + components; original Blade output converted to JSX with original class names.
  2. "Vanilla" screens: original HTML/JS ported almost verbatim. `src/components/<module>/sablon.ts` holds the original HTML with `__X__` placeholders, `betik.js` wraps the original inline scripts, mounted via `useTekKur` / `<VanillaKureseller/>` (provide original globals like toastr, confirm dialogs). Company-portal screens use `src/components/portal/` with data in `src/lib/portal/` (always scoped to the user's own company).
- **Do-not-edit original files:** `public/js/**`, `public/build/assets/**`, `src/components/**/sablon.ts`. Change behavior in the wrapping component or the API instead.
- **DB:** Drizzle ORM, schema in `src/db/schema/`, migrations in `drizzle/`.
- **PDFs** (report, offer, work order) are printed from HTML with headless Chrome (`src/lib/pdf.ts`; `PDF_CHROME_PATH` if non-standard). E-mail via nodemailer; without `SMTP_URL` it goes to `storage/outbox.log`. Uploaded files/PDFs live in `storage/`.
- **Reports:** status `pending → filling → inspector_pending → approver_pending → completed` (or `rejected`); results `suitable | conditional | unsuitable`. Numbers `D.YY.NNNNN` (offer), `IE.YY.NNNNN` (work order), `M.YY.NNNNN` (report) from `src/lib/numbering.ts`. Draft data keeps the original model (`report_data {blocks, config}`, answer keys like `b0_s1_q2`), bridged in `src/lib/report-template/orijinal.ts` and `src/lib/offline/bicim.ts`. Placeholders like `%work_order_reports.start_time%` are resolved at render/PDF time (`src/lib/report-yer-tutucu.ts`). The report fill screen is `public/js/pages/reports-form.js`.
- **Branding:** product name in `src/lib/brand.ts`; logo `public/denetify-logo.svg` + `public/icons/*` (temporary placeholders until the final logo). The marketing site lives in the `src/app/(tanitim)/` route group (shared `layout.tsx` + `tanitim.module.css`, Bricolage Grotesque via `next/font`): `/`, `/ozellikler`, `/nasil-calisir`, `/fiyatlandirma`, `/iletisim`. New marketing paths must be added to the `TANITIM` regex in `src/proxy.ts` or they redirect to login. Contact details come from `src/lib/tanitim-bilgi.ts` (empty fields are hidden); the demo form posts to `src/app/auth/demo-talebi/route.ts` (under `/auth` because the captcha cookie is scoped to that path). Copy on these pages must describe only features that exist in the panel. QR label prefix stays `DZL` because printed labels in the field already use it.
- **Deploy:** Dokploy on the server (project `denetify`: `denetify-app` built from `Dockerfile`, `denetify-db` Postgres 17, volume on `/app/storage`). HTTP-only temporary domain needs `COOKIE_SECURE=0`; remove it once a real HTTPS domain is set.

## Project conventions (from `.cursor/rules/duzlem.mdc`)

- Codebase identifiers, docs and UI are largely Turkish; follow the surrounding naming.
- For every meaningful change write `docs/degisiklik-notlari/YYYY-AA-GG_SSDD_konu.md` with sections: Sebep, Yapılanlar, Sonuç, Alternatifler ve kararlar, Riskler / geri alma.
- Commit messages in Turkish: `<tür>(<alan>): başlık`, then Neden / Ne değişti / Etki ve test sections. `<tür>` ∈ ozellik, duzeltme, iyilestirme, yeniden-duzenleme, dokuman, ayar.
- Stage files individually (no `git add .`); never commit `.env.local`. No GitHub remote exists — push/PR only with the owner's approval.
