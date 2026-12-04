# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

SharePoint Framework (SPFx 1.20.0) web part named **phvb** — implements "Phát hành văn bản" (PHVB, document issuance/publishing) for a SharePoint site. Single web part: `PhvbMagWebPart` under `src/webparts/phvbMag/`.

Stack: React 17 + `@fluentui/react` v8 (Fluent UI v8, not v9) + TypeScript 4.7.4 + gulp-based SPFx build toolchain (not Heft). `react-router-dom` v6 for in-webpart routing, `react-toastify` for toasts. No PnPjs — SharePoint REST access goes through a hand-written HTTP layer.

## Commands

- `npm run serve` — `gulp serve`, local dev server with hot reload (workbench).
- `npm run build` — `gulp bundle` (dev bundle).
- `npm run build:uat` — runs `scripts/use-env.js uat` (copies `config/env/uat/*` over `config/package-solution.json`, `config/write-manifests.json`, `config/deploy-azure-storage.json` and `src/webparts/phvbMag/PhvbMagWebPart.manifest.json`), then `gulp bundle --ship && gulp package-solution --ship`.
- `npm run build:prod` — same as above targeting prod env.
  - The overwritten files are tracked by git. After a UAT/prod build, do not commit them unless the user explicitly asked for an env/package change. Never edit `config/env/prod/*` without approval.
- `npm run clean` — `gulp clean`.
- `npm test` — `gulp test`. Test coverage is minimal: one jest-style file (`services/PhvbMagExecutionHistory.service.test.ts`) plus `test/jest.globals.d.ts`. Follow that file's mocking pattern if asked to add tests; do not scaffold a new test setup unless asked.
- `npm run export:data-model` — regenerates `../docs/PHVB_DataModel_Lists_Fields.xlsx` and `../docs/data-model/*.md` (project docs live in the `docs/` folder next to this repo, not inside it) from `scripts/phvb-data-model.manifest.json` (fails if `indexes[]` references an undeclared field).
- Lint: no separate `lint` script; ESLint config is `.eslintrc.js` extending `@microsoft/eslint-config-spfx/lib/profiles/react` + `@rushstack/eslint-config`. Run via the SPFx build (`gulp bundle` runs lint) or `npx eslint src --ext .ts,.tsx`.

### Verification after every code change

1. `npx tsc --noEmit` — type check (fast, no bundle).
2. `npx eslint <changed files>` — lint only what you touched.
3. `npm run serve` and manually exercise the affected flow with the affected role(s). If step 3 was not done, say so explicitly — do not report the change as verified.

## Architecture

All code lives under `src/webparts/phvbMag/`, layered as:

- `services/` — one service per feature/flow, e.g. `PhvbMagWorkflowAction.service.ts`, `PhvbMagBanHanh.service.ts`, `PhvbMagIssuancePublish.service.ts`, `PhvbMagSendMail.service.ts`. Each service owns the business logic for one slice of the workflow and calls into `repositories/`/`infrastructure/`.
- `repositories/PhvbMag.repository.ts` — data-access layer over SharePoint lists/libraries.
- `infrastructure/` — low-level SharePoint REST wrappers (`SharePointHttp.utils.ts`, `SharePointFile.utils.ts`, `SharePointSite.utils.ts`). This is the only place raw REST calls should be made; there is no PnPjs dependency.
- `components/` — React components/dialogs/views (e.g. `PhvbMagDetail.tsx`, `PhvbMagWorkflowActionDialog.tsx`, `PhvbMagLibraryView.tsx`, `PhvbMagHomeView.tsx`).
- `hooks/` — data-fetching/state hooks used by components.
- `context/` — React context providers shared across the web part.
- `config/PhvbMag.configuration.ts` — single source of truth for SharePoint list/library titles, status/role/mail-type constants (`REQUEST_STATUS`, `PHVB_ROLES`, `SEND_MAIL_TYPE`), and tunable limits (batch sizes, cache TTLs). Never hardcode a list name, status string, or role key that already has a constant here.
- `models/` — shared TypeScript types/interfaces.
- `utils/` — role/permission helpers (`PhvbMagRole.utils.ts`, `PhvbMagWorkflowPermission.utils.ts`) and other shared logic.
- `loc/` — SPFx localization scaffold (`en-us.js` only). Components do not use it: Vietnamese UI labels are written inline in components. Follow that pattern; do not migrate strings into `loc/` unless asked.

### Business domain (PHVB workflow)

The core domain is a document-issuance approval workflow with statuses defined in `REQUEST_STATUS` (`config/PhvbMag.configuration.ts`): Bản nháp → Đang góp ý → Đang thẩm định → Đang phê duyệt → Chờ cấp số → Đã cấp số → Chờ ban hành → Ban hành, with exception paths `Từ chối thẩm định` / `Từ chối phê duyệt` (legacy `Từ chối` is read-only). There is no Thu hồi flow. Full narrative is in `../docs/BRD_PHVB.md` (section 5).

Two request types exist — **Tạo mới** (new document; older docs call it "Viết mới") vs **Điều chỉnh** (amendment) — with different attachment/publish/folder-reuse rules; do not assume they share a code path without checking the relevant service.

Roles are `PHVB_ROLES` (`dc`, `admin`, `superAdmin`) plus stage-specific participant roles (góp ý, thẩm định, phê duyệt); permission gates live in `PhvbMagWorkflowPermission.utils.ts` and `PhvbMagRole.utils.ts` — client-side checks are UX only, not a security boundary.

### Data model / schema

- `scripts/phvb-data-model.manifest.json` is the single source of truth for lists, fields, required indexes (`indexes[]`) and fields used only outside SPFx, e.g. by Power Automate (`externalFields[]`). Generated per-list docs: `../docs/data-model/` — never edit those `.md` files by hand.
- Adding/reading a new field, or a query that filters/sorts by a new column → update the manifest in the same change, then `npm run export:data-model`.
- `../scriptSharePoint/` (next to the repo, not inside it) holds PnP.PowerShell admin scripts (`Test-PhvbSchema.ps1` read-only, `Update-PhvbSchema.ps1` adds indexes / removes unused fields). Never run `Update-PhvbSchema.ps1 -Apply` yourself — it writes to the tenant; give the user the command. Never read, print or commit `*.pfx` / `*.cer`.

### Performance & SharePoint limits

Design every list/library query as if the list already has >5000 items — it works in dev but fails in prod.

- **List View Threshold (5000)**: a query fails (`SPQueryThrottledException`) when SharePoint must scan >5000 items. The *first* `$filter` clause must be on a column listed in manifest `indexes[]` and narrow the result below 5000; `$orderby` must also use an indexed column (`Id` is always indexed).
- `substringof(...)` and `startswith(FileRef, ...)` cannot use indexes (full scan). Do not add new ones; existing uses (library search in `PhvbMagDocumentLibrary.service.ts`, Expired archive in `PhvbMagIssuancePublish.service.ts`) are known debt.
- Paging: follow `@odata.nextLink` (see `PhvbMagDocumentLibrary.service.ts`). `$skip` is ignored for list items. `$top` max is 5000 (SharePoint REST) and 999 (Graph `/users`). A fixed `$top` without nextLink silently truncates results.
- `$select` only the fields you need (each service has a `*_SELECT_FIELDS` constant); `$expand` only the lookups you need — more than 12 lookup/person columns in one query fails.
- No N+1: never fetch per item inside a loop. Group IDs into chunks (`Id eq 1 or Id eq 2 ...`; OData `in` is not supported) using the `*_CHUNK_SIZE` constants, with bounded concurrency — not unbounded `Promise.all` over user data.
- `infrastructure/SharePointHttp.utils.ts` already parses `Retry-After` (429/503) and raises `SharePointRequestError` via `ensureSharePointResponseOk`. Route new REST calls through it instead of calling `spHttpClient` directly from components.
- Paging/batch sizes and cache lifetimes are constants in `config/PhvbMag.configuration.ts` (`*_TOP`, `*_PAGE_SIZE`, `*_CACHE_STALE_MS`). Reuse or add constants there; do not inline `$top` values or add an un-cached fetch on render.

### UI conventions

- Icons: only via `react-icons/fa`, wrapped through `PhvbMagIcons.tsx`. Never import `@fluentui/react-icons` or use emoji/text glyphs as icons.
- Styling: SCSS modules per component (`*.module.scss`); reuse existing `$primary-*`/`$bg-*`/`$text-*`/border/radius/shadow tokens already defined in the web part stylesheets rather than introducing new hex colors. Design language is PHVB bronze/cream — do not fall back to default Fluent blue theme.
- Border radius: only 3 values, via tokens in `_PhvbMag.design-tokens.scss` — `$radius-control: 4px` (button/input/select/textarea/small icon-button), `$radius-card: 8px` (card/container/modal/dropdown/list-row), `$radius-pill: 100px` (status pill/badge/tag/filter chip/avatar or button styled fully round). Never hardcode a different `border-radius` px value. Legacy code still violates this (hardcoded `4px`/`8px`/`999px` in `_PhvbMag.animations.scss`, `_PhvbMag.content.scss`) — do not copy those; use tokens in new/edited code and only clean up legacy values when asked.
- Keep enterprise density (tables/forms), not marketing-style spacious layouts — this renders inside a SharePoint web part frame, not a full page.

### Reference docs

All project docs are in `../docs/` (outside the repo):
- `../docs/BRD_PHVB.md` — business requirements, status flow, permission matrix, mail types (Vietnamese).
- `../docs/SAD_PHVB.md` — architecture, main flows, security, deployment, tech debt.
- `../docs/CSDL_PHVB.md` — database design: ERD, lists/fields, indexes, config, enums.
- `../docs/data-model/README.md` — per-list field definitions, indexes, relationships, enums (generated).
- `../docs/PHVB_DataModel_Lists_Fields.xlsx` — same data model as a spreadsheet for BA (generated).
- `../scriptSharePoint/README.md` — how to check/fix the site schema.
- `HANDOFF.md` (repo root, if present) — in-progress task, decisions and next steps from the previous session. Read it first.

### Git conventions

- Commit message: `<type>(phvb): <mô tả ngắn bằng tiếng Việt>`, type ∈ `feat` | `fix` | `refactor` | `chore` (scope `claude` for Claude Code config/skills). Example: `feat(phvb): thêm phân trang danh sách và cây thư mục`.
- Commit/push only when the user asks. The working tree often contains unrelated WIP — stage only the files that belong to the current task.

### Non-negotiables

- Do not invent SharePoint list/library names, fields, statuses, roles, or mail types — use only what's defined in `config/PhvbMag.configuration.ts` or explicitly provided.
- Do not add new dependencies (especially PnPjs, `@fluentui/react-icons`) without approval.
- There is no CI/CD pipeline (`.github/workflows` etc. don't exist) and no automated tests — follow the verification steps above.
