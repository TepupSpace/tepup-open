# Tepup — Vietnamese Civic-Literacy Learning Platform

Free, anonymous, mobile-first lessons in Vietnamese. Learners have no accounts; contributors author content, reviewers approve it, admins manage everything. For a longer tour (content model, roles, routes) see [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Repo layout
- `tepup/` — the Next.js app. **The only thing that builds or deploys.** All commands below run from here.
- `docs/` — architecture overview and the lesson-structure guideline. Excluded from Vercel uploads.

## Stack
- Next.js 16 (App Router only), React 19, TypeScript 5, Tailwind CSS 4, Lucide icons
- Prisma 7 on Supabase Postgres via `@prisma/adapter-pg` (pooler, see `lib/prisma.ts`)
- NextAuth v5 beta: credentials provider (username + password, **no email, Google OAuth removed on purpose**), JWT sessions, bcryptjs
- Supabase Storage for lesson images (`lib/supabase-storage.ts`, `app/api/admin/upload-image`)
- Groq's **free tier** powers the learner AI chat (`app/api/ai/chat`, personas in `lib/ai/personas.ts`). See [AI chat](#ai-chat-low-priority-free-tier) before touching it. Anthropic powers the admin-only block builder (`app/api/admin/ai/build-block`). Authors can also paste JSON produced by their own AI: `lib/ai-import/` normalises it, and `checkBlock` in `lib/schemas/blocks.ts` checks its structure.
- BlockNote (admin editor), Sandpack (admin-defined `custom` blocks), zod 4, isomorphic-dompurify
- Vercel (Hobby plan), region `sin1`. Cloudflare sits in front: DNS, plus a 5-minute edge cache for public pages (see [Edge caching](#edge-caching-cloudflare)). Installable as a PWA.

## Commands (from `tepup/`)
- `npm run dev` — dev server on :3000
- `npm run build` — `prisma generate && next build` (`postinstall` also runs `prisma generate`)
- `npm run lint` — ESLint (next core-web-vitals + typescript + the accessibility rules below)
- `npm run lint:a11y` — **accessibility gate**: only the rules in `eslint.a11y.mjs`, on learner, contributor, admin and sign-in code. Must stay at zero errors: `deploy-production` runs it first and won't deploy if it fails (`.github/workflows/accessibility.yml`). The full `npm run lint` still has older unrelated errors.
- `npx tsc --noEmit` — type-check
- ⚠️ **Prefer reviewed SQL over `npx prisma db push`.** There is no migrations folder, and `db push` applies whatever differs from the live DB, which has gone wrong before (drifted image columns nearly got dropped). Preview with `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script`, apply the SQL deliberately (see `tepup/prisma/sql/`), and enable RLS on every new table.
- ⚠️ **Schema changes reach the databases before the code does.** Merging to `main` deploys immediately, so code that needs a new column or table returns errors until the SQL is applied. Apply the SQL to staging, then production, then merge.
- `npx prisma studio`
- `npx tsx scripts/<name>.ts` — seed, migration and audit scripts
- `npm test` — Vitest unit tests (`tests/unit/`): sanitiser, inline markdown, `/tv/` link parsing, citations. Run after touching any of those.
- `npx tsx scripts/test-safe-expr.ts` — run after touching `lib/security/safe-expr.ts` or any block formula.
- `npx tsx scripts/snapshot-render.ts --env=<env> --out=<file>` then `--compare=<file>` — renders every string of every lesson and chapter through the learner's two renderers and reports any difference. **Take a baseline before changing `sanitize-html.ts`, `safe-url.ts` or `renderInlineMarkdown.tsx`, and compare after.** Read-only.
- `npx tsx scripts/audit-library-links.ts --env=<env>` — read-only check of library references in all content (see [Reference library](#reference-library)).
- `docker compose up --build` — the full app against a **local, disposable** Postgres, production-like (`next build` + `next start`), on http://localhost:3000. See [Local Docker stack](#local-docker-stack). Optional: a convenient way to test database writes without touching staging, but any reasonable test (staging, `next dev`, a script) is fine.

## Environments & databases
- `tepup/.env` → your development database (a Supabase project). `next dev` and the Prisma CLI read it.
- Variables are listed in `tepup/.env.example`. Never commit `.env*` (gitignored).

### Script safety conventions (follow these for new scripts)
Newer scripts (`add-block-test-course.ts`, `seed-stories-v2.ts`, `resolve-library-doc-slugs.ts`, …) follow these rules:
- **`--env=<path>` is required.** There is no default and no silent fallback to `.env`. Staging: `--env=.env`. Production: `--env='tepup-(.env)/.env.production'`.
- **Dry run by default.** Nothing is written without `--apply`.
- Print the target (map the Supabase project ref to STAGING/PRODUCTION) before doing anything.
- Upsert by slug so re-runs are idempotent. Snapshot affected content to `../_backups/` before bulk rewrites.
- Scripts create their own `PrismaClient` with `PrismaPg` after loading the env file. Don't import `lib/prisma.ts`, which reads `process.env` at import time.
- Older scripts read `.env` implicitly. Check which DB they hit before running one.
- **Never run a script against production unless the user asks for that specific run.**

## Code map (`tepup/`)
```
app/
  (landing)/            homepage
  (courses-hub)/        /courses (course hub: paper background, character strip, cover shelf)
  (learn)/              /courses/[slug], /thu-vien (library; /library redirects), /story/[characterId]/...
  (player)/             lesson player  /courses/[slug]/[lessonSlug]
                        story player   /story/[characterId]/[storySlug]/[chapterSlug]
  (auth)/               login, register(-contributor), banned, feature-request
  (marketing)/          contributor-guide (+ /block-demo showing every interactive block)
  admin/                layout = REVIEWER+ (contributors → /contributor); (restricted)/ = requireAdmin(); reviews/ & settings/ sit outside it
                        (restricted)/courses = "Khóa học & danh mục" (one page; drag/↑↓ order + move category → PUT /api/admin/catalog/reorder, full tree); /admin/categories redirects there
                        (restricted)/stories = "Nhân vật & câu chuyện" (same pattern → PUT /api/admin/stories/reorder); /admin/characters redirects there
  contributor/          dashboard, drafts, submissions, reviews, courses (browse) + lesson/chapter/library hubs,
                        maintain/[courseId], review-requests, history, recent-changes, suggestions, flags, notifications
  dev/blocks/           block preview playground
  api/                  route handlers: admin/**, contributor/**, ai/chat, library, register, user, progress, feature-requests
components/
  learn/                LessonPlayer, BlockRenderer (the block → component map), core blocks
  blocks/               interactive block components
  admin/editor/         BlockEditor, NotionBlockEditor (BlockNote), one *BlockEditor.tsx per type, EditorSaveBar
  review/               ContributionPreview, SuggestionQueue
lib/
  services/             content- (reads, cached), library-, contribution- (publish core) + publishers/, proposal-,
                        revision-, outline-, review-request-, notification-, discussion-, account-, audit-, credits-service
  permissions/          course-roles.ts: canOnCourse / canDecideContribution (maintainers, trusted reviewers)
  diff/                 block, entry and outline diffs (tests in tests/unit/diff.test.ts)
  types/content.ts      ContentBlock union: the source of truth for block shapes
  schemas/              blocks.ts (zod, incl. STRICT_BLOCK_SCHEMAS), content-validation.ts
  security/             sanitize-html, safe-url, safe-expr, rate-limit, password-policy
  editor/               blocknote-converter, inline-html
  cache.ts              CONTENT_TAG / LIBRARY_TAG + revalidateContent()/revalidateLibrary()
  admin-auth.ts         requireAuth/requireAdmin/requireContributor/requireReviewer, get*Session
  role-utils.ts         LEARNER < AUTHOR < TRUSTED_AUTHOR < REVIEWER < ADMIN
  blockLimits.ts        per-block length limits (shared by editor + scripts/audit-block-limits.ts)
prisma/schema.prisma    single schema file
scripts/                seeding / migration / audit; stories-v2/ has its own validate.ts
data/                   legacy static content, read only by migration/seed scripts
```
Path alias: `@/*` → `tepup/*`.

## Content model
```
Category → Course → Level → Lesson → LessonContent.blocks (JSON array)
Character → Story → StoryPart → Chapter → ChapterContent.blocks (JSON array)
Course ⇄ Story via CourseStoryRecommendation;  LibraryDocument (reference articles)
LibraryEntry (topic, source, term, acronym, tool) ⇄ LibraryLink;  LibraryUsage = reverse index
```
- Block types (`lib/types/content.ts`):
  - Core: `text`, `image`, `callout`, `question`, `library-document`
  - Interactive: `calculator`, `slider-simulator`, `budget-allocator`, `bias-detector` (`mode: 'marked'` = highlighted segments, `'find'` = no highlights, the article is split into sentences by `splitSentences` in `lib/blocks/bias-detector.ts` and learners pick sentences; `biasType: 'none'` = a distractor, never declared in `biasOptions`), `image-bias-detector` (same model on an image: regions in % of the image, `image.src` must pass the media allowlist), `branch-diagnosis` (author-defined decision tree + optional final step; each case lists the right path from `rootId` to a leaf), `perspective-switch`, `hot-cold-guess`, `rule-discovery` (2-4-6 style: `rule` is a safe-expr condition over `a`,`b`,`c`; `example` must satisfy it), `base-rate-crowd` (explainer: a 1,000-dot crowd split by real `population` per group; learners set "% matching the description" and filter; odds come from the real populations, not the dot counts), `pair-match`, `flip-card`, `sort-bucket`, `listen` (language listening, Duolingo-style: one block with `mode` `intro`/`pick-meaning`/`pick-audio`/`match`/`build`/`dialogue`; every `clips[].audio` must pass the media allowlist; a slow button plays at 0.7; "Hiện chữ" lets learners without sound finish; cross-field rules in `refineListen`, `lib/schemas/blocks.ts`), `chart` (explainer: Recharts, loaded only by this block; `variant` `cartesian` = bar/stacked/horizontal/line/area/scatter, combinable, with a right axis, or `pie` = 1-4 pies/donuts side by side; colours are names from `CHART_COLORS` drawn as `var(--color-<name>-600)` so dark mode works, and exclude the hues BlockShell uses as accents; tooltip, legend toggles, grow-on-scroll (off with reduced motion), "Xem bảng số liệu" table), `experiment` (explainer: a vector stage told step by step with Lùi/Tiếp/Xem lại inside the block; actors (stick figures with named poses/moods, shapes, text, bubbles, arrows, paths, allowlisted images) and per-step `changes` with `delay`/`dur` (≤ 4 s per step); pure data, no author code; engine `lib/blocks/stick-engine.ts` ported from the stickman video engine; a step can be a `chart`). Both are edited as JSON with live preview (`JsonBlockEditor`); schemas in `lib/schemas/chart-experiment.ts`, plus `custom` (Sandpack)
  - Native: `heading`, `quote`, `code`, `bullet-list`, `numbered-list`, `check-list`, `toggle`, `table`, `video`, `audio`, `file`, `step-break`
- The editor groups interactive blocks into **question** blocks (checkpoints, e.g. `question`, `pair-match`, `sort-bucket`) and **explainer** blocks (simulations that replace body text). The grouping lives in the `group` field of `blockTypes` in `components/admin/editor/block-utils.ts`.
- **Only types in `INTERACTIVE_BLOCK_MAP` (`components/learn/BlockRenderer.tsx`) render. Any other type silently renders nothing.** The key doc's "only 6 types" list is out of date; the map is the source of truth.
- **Section titles are `heading` blocks.** Old seeds put them in `text.title`; `scripts/split-text-titles.ts` (2026-11-21, staging and production) moved them into a level-2 `heading` before the text, and the player's "Tiến độ › Bài này" lists headings (levels 1–2, else all). New content and seeds should use `heading` blocks, not `text.title`. In lessons without `step-break`s the player reveals one block per tap, but **a heading joins the block after it** (`computeGroups` in `LessonPlayer.tsx`), so a heading is never a step on its own.
- Learner queries filter `isActive: true` (on the course too, for course and lesson pages), so an inactive course is admin-only. Missing/hidden courses and lessons are real HTTP 404s: the check sits in each route's `layout.tsx`, because a `notFound()` inside the `loading.tsx` Suspense boundary only produces a soft 404 (status 200).
- Learner progress lives only in `localStorage` (`lib/contexts/ProgressContext.tsx`). `UserProgress` and `/api/progress` exist but no client uses them.
- The course page labels chapters "Chương 1, 2, …" from the level order. Courses in `CHAPTERS_FROM_ZERO` (`lib/course-display.ts`: `critical-thinking-101`, which opens with a "Chương 0 - Mở đầu") count from 0. The list is by slug: renaming such a course's slug means updating it.

### Adding a new block type
Touch all of these, or the block breaks somewhere:
1. Interface in `lib/types/content.ts`
2. Component in `components/blocks/` + entry in both `INTERACTIVE_BLOCK_MAP` and `BLOCK_PRELOADERS` in `BlockRenderer.tsx`
3. Strict zod schema in `lib/schemas/blocks.ts`. Contributor content is rejected otherwise.
4. Editor in `components/admin/editor/` + wiring in `BlockEditor`/`NotionBlockEditor`/`block-utils.ts`/`types.ts` + `lib/editor/blocknote-converter.ts`
5. Length limits in `lib/blockLimits.ts` if layout depends on text length

## Reference library
Design: [`docs/design-reference-library.md`](docs/design-reference-library.md). Content links to a library entry with **`/tv/<slug>`**, in rich text and in markdown fields alike.
- `/tv/<slug>` (a-z, 0-9, hyphens, optional `#<n>`) is the **only** relative link the sanitiser and the editor keep (`isSafeLinkHref` in `lib/security/safe-url.ts`, pattern in `lib/library/refs.ts`). Don't widen it. The sanitiser hook adds `data-tv`; it is never taken from input.
- `ReferenceProvider` (`components/reference/`) handles every `a[data-tv]` by event delegation: hover/focus = preview, click/Enter = side panel, tap = preview with "Mở". Panels render inside `.reader` (no portal) so reading settings apply.
- Text that sits **inside a control** (quiz options, flip cards, pair-match and sort-bucket items, perspective options) is rendered with `renderInlineMarkdown(text, { links: false })`: a link inside a button is a nested-interactive accessibility error. Links there show as plain text; the audit script warns.
- **One kind of knowledge entry (Mục từ, `CONCEPT`), linked as a network — no topic/term/area hierarchy.** Don't reintroduce sub-types or parent links. Links: `RELATED` (undirected, stored once), `CITES` (→ source), `EXPANDS_TO` (acronym →), and `MENTIONS`, which `writeLinks()` in `entry-service.ts` rebuilds from `/tv/` links in the entry's text on every save (never edited by hand). Same-word entries differ by a bracket in the title ("Giám sát (dịch tễ)"). Link targets must be the right type (`LINK_RULES`). After any entry mutation call `revalidateLibrary()`.
- **Every path that writes `LessonContent`/`ChapterContent` must call `rebuildUsage()`** (`lib/library/usage-service.ts`) in the same transaction, like the publish routes and `contribution-service` do, or "Xuất hiện trong" goes stale. `scripts/rebuild-library-usage.ts` rebuilds everything.
- The reader (previews, side panels) is **on by default**; `TEPUP_TV_REFERENCES=0` (server env, Vercel Production, then re-run the deploy workflow) is the off switch. Off: `/tv/<slug>` links still work as plain links (`/tv/<slug>` redirects to `/thu-vien/muc/<slug>`).
- Saved entries live in `localStorage` (`tepup_saved_entries_v1`, `lib/library/saved.ts`), like progress. Suggestions about entries reuse the anonymous `Suggestion` table (`LIBRARY_ENTRY`, `NEW_ENTRY`).
- **"Bài đọc" blocks (`library-document`) point at a library entry by `documentId`** (the entry id; survives slug renames).
- **One library.** Old "Bài đọc" documents are reclassified into entries with the same id/slug (`scripts/reclassify-library-documents.ts`). `/api/library*` read `LibraryEntry` first, then `LibraryDocument` (`lib/library/document-compat.ts`); a `library-document` block opens the entry in the reference panel (`useOpenEntry()`). `/library` → `/thu-vien` (tabs share one layout in `app/(learn)/thu-vien/(tabs)/`; map at `/thu-vien/ban-do`); admin `/admin/library` → `/admin/library-entries`. Don't edit `LibraryDocument` rows any more.
- **One entry per source.** `LibraryEntry.sourceKey` (unique) is computed on save from the URL or identifier (`lib/library/source-key.ts`). Never set it from client input; scripts that write SOURCE entries must compute it the same way.
- Editor: the formatting toolbar has "Tham chiếu" and no plain link button (no Ctrl+K), by decision; don't bring BlockNote's `CreateLinkButton` back (`blocknote/MediaAccessibilityButton.tsx`).
- Local demo data: `scripts/seed-reference-demo.ts --env=<local env> --apply` (refuses non-local databases); `--remove --apply` deletes it. Browser tests: `a11y-e2e/tests/references*.spec.ts`.

## Security invariants
Author content is untrusted: contributors self-register. Keep these rules:
- **Never `new Function`/`eval` author strings.** Calculator, slider and budget formulas and conditions go through `lib/security/safe-expr.ts` (`^` is rejected; use `**`).
- **Every `dangerouslySetInnerHTML` must go through `sanitizeInlineHtml`** (`lib/security/sanitize-html.ts`). Rich text is inline HTML only.
- **Media URLs must pass `isAllowedMediaUrl`** (`lib/security/safe-url.ts`). Only the two Supabase projects and `upload.wikimedia.org/wikipedia/` are allowed. Anything else renders `BlockedMedia` and never fetches, so the learner's IP doesn't leak. Don't add wildcard hosts.
- **Validate on save.** `validateContributionData` checks contributor content strictly and rejects `custom` and unknown types. `sanitizeAdminBlocks` handles admin saves (HTML plus media only; legacy/`custom` blocks are kept).
- Every `app/api/admin/**` route checks `getAdminSession()` itself; the layouts don't protect API routes. Contributor routes use `getContributorSession()`.
- Login, register, change-password, feature requests and AI chat are rate-limited in memory (`lib/security/rate-limit.ts`, per instance). Password rules live in `lib/security/password-policy.ts`.
  - Login counts only **failed** attempts (per username+IP, plus a looser per-username and per-IP cap; see `lib/auth.ts`). Refusals reach the client as a `CredentialsSignin` `code` (`lib/auth-messages.ts`), since NextAuth hides thrown messages.
  - `clientIp` prefers `cf-connecting-ip` (Cloudflare), which can be spoofed by anyone hitting the `*.vercel.app` origin directly.
  - Usernames are stored lowercase; login matches case-insensitively when unambiguous.
  - Post-login `callbackUrl`s go through `safeRedirectPath` (`lib/security/safe-redirect.ts`): same-site paths only.
- Baseline security headers are set in `next.config.ts`. There is no script-src CSP yet, because Sandpack and the image hosts need testing first.
- The JWT callback in `lib/auth.ts` re-reads role and ban status every 60s, so a ban ends the session.
- **Anonymous suggestions** (`app/api/suggestions`, table `Suggestion`) must stay identity-free: never store an IP, user agent or user id of the suggester, and always render them as plain text. They are never applied to content automatically: a contributor can "Nhận làm" an ACCEPTED one (`claimedById` is the claimer, never the suggester), and approving the linked proposal marks it APPLIED. Admins can still mark one APPLIED by hand.
- **Uploads go through `sanitizeImage`** (`lib/security/image-sanitize.ts`), which strips all EXIF/GPS/XMP and uses content-hash names. Never store an uploader's original file name, and never add `.withMetadata()`/`.keepMetadata()`. Video, audio and PDF (`lib/security/media-type.ts`) are type-checked but not stripped. Before publishing the repo, `npx tsx scripts/check-committed-media.ts --all` must be clean.
- Every new `public` table needs RLS enabled with no policies, and no `anon`/`authenticated` grants. The nightly backup guard fails otherwise.
- **Course roles are checked in every API, never only in the UI.** `canOnCourse(viewer, courseId, action)` / `canDecideContribution` / `courseScope` (`lib/permissions/course-roles.ts`); nothing is cached in the JWT, so removing a grant works on the next request. Return 404, not 403, where a 403 would reveal a hidden target.
- **Accounts are tombstoned, never hard-deleted** (`tombstoneUser`, `lib/services/account-service.ts`). **Credit is keyed by user id, never by username** (a deleted username can be registered again). `publicHandle` is random and never derived from the username.
- **Publishing a contribution requires `licenceVersion`** on it (copied from the user at submit; `lib/licence.ts`).
- **Discussions, notifications, flag notes and trusted reviewers' undisclosed details are staff-only** and never rendered on cached public pages. Public lesson notices (flags, endorsements) and course credits come from cached reads that are identical for everyone; every mutation that changes them calls `revalidateContent()`.
- Trusted reviewers' details reach learners only as they chose (`ReviewerDisclosure`), and `CREDENTIAL`/`FULL` only after an admin verified them.

## Conventions
- Server components by default; `"use client"` only when needed. App Router only, never the Pages Router.
- Route handlers live in `app/api/<resource>/route.ts` and export GET/POST/PUT/DELETE.
- Reads go through `lib/services/content-service.ts` (`unstable_cache`, tagged). **After every successful admin content mutation, call `revalidateContent()` (or `revalidateLibrary()`)** from `lib/cache.ts`. Otherwise edits stay stale until the TTL expires.
- Slugs: use the helpers in `lib/api-helpers.ts` (`lessonSlugInCourse`, `uniqueSlugForModel`, `chapterSlugInStory`). Lesson slugs are unique per course; course and story slugs are globally unique.
- Contribution publish (`publishContribution` in `contribution-service.ts`) runs in **one transaction**: claim (conditional on PENDING_REVIEW, and on not escalated unless the approver is an admin), licence check, strict re-validation, the type's publisher (`lib/services/publishers/*.ts`: `NEW_COURSE`, `EDIT_LESSON_CONTENT`, `EDIT_CHAPTER_CONTENT`, `EDIT_LIBRARY_ENTRY`, `EDIT_COURSE`), the `Review` row, the linked suggestion (→ APPLIED) and the author's notification. Then `revalidateContent()`/`revalidateLibrary()`. Permission to decide is `canDecideContribution()` (`lib/permissions/course-roles.ts`), never the author.
  - A new publisher must: lock the live row, refuse a stale base (`StaleContributionError` → 409 `stale`) unless `force`, write, record the revision (`recordRevision`, source `CONTRIBUTION`, actor = reviewer, author = contributor), `rebuildUsage` for blocks. Not the Review/notify/revalidate: the core does those.
  - Edit proposals are created only through `createEditProposal` (`lib/services/proposal-service.ts`): visibility (404 for hidden targets), course blocks (403), one open proposal per user per target (409 `existingId`), caps (10 / 30 open) and 10 new per hour (429). The server sets `targetId`, `baseSnapshot` and `baseUpdatedAt`; `PUT` never changes them; rebase moves the base (`…/[id]/rebase`).
  - `NEW_COURSE` creates the course hidden (`isActive: false`) and makes the author its maintainer. Its id is stored in `Contribution.targetId`; contributors see "Đã duyệt — chờ quản trị viên kích hoạt" until it is active, and the admin dashboard lists approved courses still hidden (`getCoursesForContributions`). Promotion is manual.
- Contribution status: saving never changes it. `CHANGES_REQUESTED` stays until the author resubmits (submit sets `PENDING_REVIEW` and clears `resolvedAt`), so the reviewer's feedback stays visible in the editor, the drafts list and the dashboard.
- Code comments and UI copy are often in Vietnamese. Match the language of the surrounding file.
- Don't edit `node_modules/`, `.next/` or the generated Prisma client.

## Accessibility (all app pages)
Target: WCAG 2.2 AA. Full guide, with the reasons and a manual test checklist: `docs/accessibility.md`. Last audit: `docs/accessibility-audit-2026-10-07.md`.
- **`npm run lint:a11y` must pass** before pushing (it gates production deploys). For a genuine exception, add `// eslint-disable-next-line <rule> -- <reason>` on that line; never switch a rule off for a whole file.
- **Colours: Tailwind palette classes only** (`bg-gray-50`, `text-blue-700`). Dark mode (`app/reader.css`, generated by `scripts/gen-reader-css.mjs`) re-points the palette variables, so hex/rgb literals and `bg-[#…]` stay light in dark mode. Meaningful text is gray-500 or darker on white, gray-600 on tinted panels. White text needs -600 fills (blue/indigo/violet/purple/red/pink/rose) or -700 (the other hues).
- **Sizes in rem (Tailwind scale), text-xs minimum.** The reading-size setting scales the root font size; `px` sizes don't follow.
- **Every layout people use needs the `.reader` class** on its wrapper (learner pages, the player, admin, contributor, auth pages), or the dark/font/size settings won't apply. Exceptions with their own fixed light themes: the landing page (`.lp`), the `/courses` hub (`.paper .ch`), and the paper pages `/story/**`, `/thu-vien/**` and `/courses/[slug]` (`.paper`, see [Paper design](#paper-design-learner-ui)).
- **Interactive blocks:** every control is operable by keyboard, has an accessible name, and exposes its state (`aria-pressed`/`aria-checked`/`aria-selected`). Results go to an always-mounted `sr-only` `aria-live="polite"` region; don't mount a live region together with its text. Never signal right/wrong by colour alone.
- **Dialogs and panels:** focus moves in on open, is trapped while modal (`focus-trap-react`), Escape closes, and focus returns to the opener.
- **Don't drop focus:** don't `disabled` a button the user just pressed (use `aria-disabled`), and move focus to newly revealed content.
- **Browser check:** after UI changes, `bash a11y-e2e/run.sh` (Playwright + axe against the Docker stack) and read `a11y-e2e/results/summary.md`.
- **Content:** images need alt text (or are marked decorative); videos need captions or a transcript. The editor warns about both; reviewers should not approve lessons with these warnings.
- **New pages need a specific `<title>`** (`generateMetadata`). Next announces client navigation only when the title changes.

## Analytics (anonymous learner metrics)
Decided in a design session on 2026-11-20, revised on 2026-11-22. **The decisions, metric definitions and accepted risks are logged in `docs/data-tracking-docs/du-lieu-va-bao-cao.md`** (private: not in the mirror); read it before changing what is collected or reported. The public explanation is `/du-lieu` (`app/(marketing)/du-lieu/page.tsx`). Goal: **a leaked database alone must not name a learner** (no IP, account or typed text).
- **Flow:** `lib/analytics/client.ts` (`track`, `tally`) → `POST /api/events` → `AnalyticsEvent` + `AnalyticsTally` (`prisma/sql/2026-11-20-anonymous-analytics.sql`). Self-hosted, no third-party script.
- **Reports** (all ADMIN-only, `app/admin/(restricted)/analytics/**`): overview; `report/` (funder report: reach + engagement per period, CSV at `/api/admin/analytics/report`, printable; `lib/analytics/funder.ts`, `period.ts`); `journey/` (course → lesson → block: reached, stopped, median time per block; `lib/analytics/journey.ts`); `learners/` (recent ids and one id's journey; `lib/analytics/learners.ts`). "Learners" are **browsers**, not people: say so wherever a number is shown.
- **Identity:** `anonId` is random, kept in `localStorage` and **permanent for the browser** (decision 2026-11-22; until then it rotated every 30 days) until the learner switches tracking off (`resetAnonId`) or clears site data (`lib/analytics/ids.ts`). Accepted risk: someone holding both a learner's device and a copy of the database can read up to a year of that browser's history. `sessionId` lives in `sessionStorage` and rotates after 30 idle minutes. **Never store a link between an old and a new id**, and never derive an id from anything about the device.
- **Looking up one id** (`/admin/analytics/learners`): ADMIN only. The id travels **only in the body** of `POST /api/admin/analytics/learners/journey`, never in a URL or query string (Vercel/Cloudflare logs, browser history). Every list view and journey view writes an AuditLog row (`ANALYTICS_LEARNERS_LISTED` / `ANALYTICS_JOURNEY_VIEWED`, targetType `ANALYTICS`) that **never contains the id**, because AuditLog is append-only and would outlive the 365-day deletion. Links to that page use `prefetch={false}` so a hover doesn't write an audit row.
- **Never stored:** IP, full user agent, cookies, user id, or anything the learner typed (chat text, suggestions). The route turns `cf-ipcountry` and the UA into `country`, `device` and browser family, then drops them. **Don't `console.log` the request in `/api/events`** (Vercel logs would keep the IP).
- **Time:** `sessionHour` is rounded down to the hour, plus `tOffsetS` within the session. Don't add a precise `createdAt`.
- **Closed list:** `lib/analytics/schema.ts` uses zod `strictObject` for every event, tally and context. A new field or event goes there first. **If it adds a new kind of data, update `/du-lieu` in the same commit.** That page lists kinds of data, not individual events.
- **`/du-lieu` wording (decision 2026-11-22):** plain words for learners. It must still name every kind of data, but it does **not** state the retention period ("tự động xoá định kỳ") and has no technical detail (no "mã", key names or day counts); the persistent id is described as "bạn có quay lại học tiếp trên cùng trình duyệt không", and switching off as "Tepup quên trình duyệt này". A legal review of this wording (Nghị định 13) is pending with the organisation.
- **Quiz answers:** an id-carrying event records only `correct`. The chosen option goes **only** to `AnalyticsTally` (`quiz_option`), with no id and no day (stored as `1970-01-01`), because answers can reveal political views (sensitive data under Nghị định 13/2023).
- **Tallies:** everyone adds to `AnalyticsTally`, including learners who switched tracking off (starts and completions of lessons, chapters and courses; quiz options; `new_browser`, sent once by `noteFirstVisit()` when a browser with no first-seen mark and no local progress opens Tepup). Dashboards take totals from tallies, and journeys (drop-off, retention) from events. New and cumulative learner counts come from `new_browser`, so they survive the 365-day deletion.
- **Switch:** "Đóng góp số liệu ẩn danh" (`components/analytics/TrackingToggle.tsx`) is on by default. It lives only in the ⚙ Cài đặt dialog under "Quyền riêng tư" (`openSettings('privacy')`), not in the player's "Aa" panel (by decision). Global Privacy Control (`navigator.globalPrivacyControl`) counts as off. Off means no id-carrying events, the id is deleted, and only tallies plus `error` events (no id) are sent.
- **Staff aren't tracked:** the client skips `/admin`, `/contributor`, `/dev` and `/staff-view`. The route also keeps only `error` events (with no id) from any request carrying the session cookie, and drops its tallies.
- **Retention:** `/api/cron/analytics-cleanup` (Vercel Cron, daily, `CRON_SECRET`) deletes events older than 365 days. Tallies are kept. Decided 2026-11-22: `AnalyticsEvent` should leave the nightly backup (pending: the maintainer changes the backup job first, then revokes `tepup_backup`'s SELECT; the other order breaks the backup).
- Tests: `tests/unit/analytics.test.ts`, `tests/unit/analytics-period.test.ts`.

## Paper design (learner UI)
Source: `tepup-design-system/ui_kits/paper/` (handoff of demo-course-stories, 2026-11). Tokens and shared classes live in `tepup/app/paper.css` (`.paper`).
- **Staff pages are paper too** (`/admin`, `/contributor`, `app/(auth)` login/register/banned/feature-request): the wrapper is `reader staff` plus the paper font variables (`lib/fonts/paper.ts`), styled by `tepup/app/staff-paper.css`. Same mechanism as the player: `.staff` re-points Tailwind's `--color-*` to the `--pl-*` tokens, so hard-coded `bg-white`/`text-gray-*` follow light and dark. **blue and teal (the old admin/contributor accents) become paper red**; a blue/teal-50 panel with a matching border becomes an info (blue) panel; red, green, amber, purple keep Tailwind's palette so statuses stay distinct. `h1` is the Fraunces serif.
  - **New staff UI uses `components/staff/`** (`Button`/`ButtonLink` + `staffButtonClass`, `Card`, `PageHeader`, `Badge`) or the classes behind them (`staff-btn--primary|secondary|ghost|danger`, `staff-card`, `staff-badge--*`). Don't write new `bg-blue-600 …` buttons or `bg-white rounded-xl border` cards. A destructive action is `danger` (outlined), never a second filled red.
  - `staff-paper.css` uses `--pl-*` tokens only (no hex) and sits outside `@layer`, like `player-paper.css`. The shrimp cursor stays off there.
- **Route groups:** `(courses-hub)` (/courses), `(paper)` (/story/** pages and the course page /courses/[slug]) `(library)` (/thu-vien/**) and `(marketing)` (/contributor-guide, accents in `app/(marketing)/guide.css`; /block-demo keeps block colours as learners see them) wrap pages in `PaperShell` (`components/paper/`: header pill, paper background, bottom tab bar). They are fixed light themes, **not `.reader`**, so the dark/font settings don't apply there. The players keep `.reader` and map the paper look onto `--pl-*` tokens (`scripts/gen-reader-css.mjs` → `app/reader.css`, `components/learn/player-paper.css`).
- **AA colours:** use the tokens, not the demo's raw hexes: `--red #da3c27` (text and fill), `--red-hover`, `--pink-text`/`--pink-fill`, `--green-fill`, `--grey-fill`. The demo's `#e03e28`/`#2cab8b` fail 4.5:1 for small text.
- `.paper p { margin: 0 }` beats Tailwind's `space-y-*` (`:where`, zero specificity). Shared Tailwind components inside paper pages need the spacing restored (see `app/(library)/library.css`). Non-portalled dialogs inside `.paper-page` (z-index 1) sit under the header unless the page layer is raised (`:has([aria-modal])`, same file).
- **Category colour:** `Category.color` (preset key, `lib/paper/category-colors.ts`, admin picker `components/admin/CategoryColorPicker.tsx`; SQL `prisma/sql/2026-11-19-category-color.sql`). Categories are reordered by drag and drop (`PUT /api/admin/categories/reorder`). `Character.imageUrl` is the stamp, `avatarUrl` the thumbnail.
- **Stamp handoff:** the story detail page flies the stamp to the centre at `introStampSize`, then `setStampHandoff`; the player takes it with `takeStampHandoff(pathname)` (`lib/paper/stamp-handoff.ts`). Keep both sides in step.
- **Course page path** (`components/LearningPath.tsx`, `LessonNode`, `LessonStartCard`, `app/(paper)/courses/[slug]/course.css`): spaced zigzag of big discs centred on the disc axis (`--base`/`--step`/`--disc`), short lesson names (text before " — "), and a sticky "Bắt đầu học" card that follows the selected lesson. No popup any more.
- ⚠️ **`ProgressProvider` starts empty, like the server**, and loads localStorage in an effect. Reading localStorage in the `useState` initialiser caused hydration errors on every page that shows progress. `markCompleted` builds on a fresh `readFromStorage()`, so it never writes over progress the state hasn't loaded yet.
- The shrimp cursor (`components/paper/TepCursor.tsx`) runs on every learner page and is off under `/admin`, `/contributor`, `/dev`.
- **Settings and install:** the ⚙ button (`components/settings/SettingsDialog.tsx`, portalled to `<body>`) holds the iOS/Android install guide, "Nội dung mới" and reading preferences; open it from anywhere with `openSettings()` (`lib/pwa/platform.ts`). The AI chat button shows only inside a lesson or a story chapter (`chatAllowedAt` in `components/ai/AIChatBox.tsx`).
- ⚠️ **Installed PWAs must not show stale content.** `components/pwa/FreshContent.tsx` compares `NEXT_PUBLIC_BUILD_ID` (baked in `next.config.ts`) with `/api/version` when the app returns from the background: same build → `router.refresh()`, new build → full reload (once per build per 10 minutes). It waits while the learner is in a player. Don't cache HTML in `public/sw.js`.

## Course content
- **Vietnamese content: preserve diacritics exactly.**
- Creating or editing lessons **MUST** follow [`docs/(key-doc)-cấu-trúc-một-bài-học.md`](<docs/(key-doc)-cấu-trúc-một-bài-học.md>). The rules:
  - Mở-Thân-Kết structure.
  - A bias/misconception `question` at the very top; its `explanation` leads into the lesson.
  - A mandatory `question` checkpoint after every main idea (4 options).
  - 0–2 optional **explainer** blocks per lesson, replacing body text, and only types that render.
  - An `inline` `library-document` for further reading, and a `success` callout as the summary.
  - A neutral tone, with sources cited.
- Reference: `scripts/add-block-test-course.ts` and `/contributor-guide/block-demo`. Story seeds must pass `scripts/stories-v2/validate.ts`.
- `scripts/audit-block-limits.ts` checks existing DB content against `lib/blockLimits.ts`.

## Git remotes & deployment
- **IMPORTANT**: Only push or deploy to the remotes the user explicitly requests. Do NOT auto-push to all remotes; features may need testing on staging before going to production.
- Vercel builds from `tepup/`; `.vercelignore` excludes `docs/`, `_workspace/` and env folders. Prisma and `pg` are `serverExternalPackages`.

## Admin editors: drafts and publishing
- The lesson and chapter editors (`app/admin/(restricted)/lessons/[id]/content`, `…/chapters/[chapterId]/content`) have two actions.
  - **"Lưu nháp"** (also autosave, about 3s after typing stops, and Ctrl+S) writes a `ContentDraft` row via `PUT …/draft`. **Learners never see drafts.**
  - **"Xuất bản"** (`PUT …/content`) validates and publishes to `LessonContent`/`ChapterContent`, then deletes the draft in the same transaction.
  - "Bỏ nháp" (`DELETE …/draft`) returns to the live version.
  - The sticky bar is `components/admin/editor/EditorSaveBar.tsx`. The hooks are `lib/hooks/useDraftAutosave.ts` and `lib/hooks/useUnsavedChangesGuard.ts` (a leave warning on link clicks and tab close; browser back/forward isn't blocked).
- ⚠️ **Drafts are stored unvalidated on purpose**, so half-written blocks can autosave. Never render a `ContentDraft` to learners or copy it to live content without going through the publish route's validation (`prepareBlocksForSave` plus `sanitizeAdminBlocks`). Lesson settings (slug, visibility, order) are part of the draft and only apply on publish.
- **Publishing checks for conflicts.** The client sends the live `updatedAt` it started from (`baseUpdatedAt`). If live content changed since then (another admin, or an approved contributor edit), the API returns 409 and the editor asks before overwriting (`force: true`). Anything else that writes `LessonContent`/`ChapterContent` should leave `updatedAt` to Prisma, so this check keeps working. The check runs under a row lock (`lockLessonContent`), so two publishers can't both pass it.
- ⚠️ **Every write to lesson content, chapter content, a library entry or a course outline records a version** in `ContentRevision` (`lib/services/revision-service.ts`, `outline-service.ts`). Inside the write's transaction: lock (`lockCourse` first if the outline changes, then `lockLessonContent`/`lockChapterContent`/`lockLibraryEntry`, which lock the parent row too), run the conflict check, write, then `recordRevision(tx, { …, snapshot: <the new version>, previous: <the live version before> })` or `recordOutlineRevision`. The first recorded change of a target stores the old live version as `BASELINE`.
  - Writers today: admin lesson/chapter/library-entry publish and delete, admin course/level/lesson/reorder edits (outline), contribution publishers, maintainer show/hide, restore (`app/api/history/_lib/restore.ts`). Deletion records `DELETED` with the last version. Admin changes are auto-patrolled.
  - Scripts that rewrite content must record `SCRIPT` revisions. Older scripts don't; add it before re-running one.
  - Revisions have **no FK to content**, so history survives deletion, and they are append-only: the app role can't update or delete `ContentRevision`, `RevisionPatrol` or `AuditLog` (`prisma/sql/2026-10-17-contributor-system.sql`). Never add a cascade to a revision table.
- Shared types are in `lib/types/drafts.ts`, and server helpers in `lib/services/draft-service.ts`. The table comes from `prisma/sql/2026-10-02-content-drafts.sql`.
- **Library entries use the same flow** (`ContentDraft` target `LIBRARY_ENTRY`, `meta` = the whole entry form; `/api/admin/library-entries/[id]/draft`; publishing is the entry `PUT`, which checks `baseUpdatedAt` and deletes the draft). A new entry's first "Lưu nháp" creates it hidden.
- ⚠️ **Empty lines never reach saved content.** Every BlockNote paragraph becomes its own `text` block, and without `step-break`s the player reveals one block per tap, so a saved empty line is a blank step for learners. `trimEmptyBlocks` (`lib/editor/trim-empty-blocks.ts`) drops empty text/heading/quote/list blocks and blank line breaks at a text block's edges.
  - It runs in four places: on what the editors send (drafts and publish), in both publish routes, in `validateBlockList` (contributor saves and submits) and in `contribution-service` publish.
  - The player also skips empty blocks (`computeGroups` in `LessonPlayer.tsx`), for content saved before this rule existed.
  - Any new path that writes `LessonContent`/`ChapterContent` must trim too. The editor keeps empty lines while you type, so the line under the cursor isn't deleted.
- ⚠️ **Block numbers have one contract.** The gutter number in the editor (`lib/editor/block-numbering.ts`, rendered by `NotionBlockEditor`) and the `Block #N` in error messages (`describeContentPath` in `content-validation.ts`, `prepareBlocksForSave`) are both the 1-based index into the **trimmed** array.
  - If you change how blocks are converted (`blocknote-converter.ts`) or trimmed, keep all three in step, or errors will point at the wrong block.
- **New lessons start hidden** (`isActive: false` in `POST /api/admin/levels/[levelId]/lessons`). The first "Xuất bản" of a hidden lesson that has never been published asks first ("bài học sẽ HIỂN THỊ CÔNG KHAI…"). Confirming ticks "Hiển thị bài học" and publishes it visible. A lesson that was hidden deliberately after being published stays hidden when its edits are published.
  - Hovering over "Xuất bản" or "Lưu nháp" shows what each does (`publishHint` / `saveDraftHint` on `EditorSaveBar`).
- `NotionBlockEditor` builds itself **once** from its `blocks` prop. To show different content (after discarding a draft, or once publishing has dropped empty lines), remount it by changing its `key`, as the editor pages do (the contributor editor also keys it per lesson).
- ⚠️ **Never change the DOM inside the BlockNote editor directly** (no `setAttribute` from a MutationObserver, no class edits on its nodes). ProseMirror re-renders any node changed outside it, so an observer that re-applies the change loops forever and freezes the editor. This happened with an `aria-level` override on headings (2026-10-15). Change the block's schema or render spec instead.

## Contributor editor
- `app/contributor/contributions/[id]/edit` autosaves the whole `Contribution.data` (plus `message`) with `useDraftAutosave` (`PUT /api/contributor/contributions/[id]`), has the `useUnsavedChangesGuard` leave warning, and Ctrl+S. "Gửi duyệt" saves first and only then submits (submit sends the **server** copy).
- Contributor saves are **validated strictly** (unlike admin drafts). A rejected save keeps the editor as is, shows the error (with the gutter's "Block #N") until the next successful save, and isn't re-sent until the content changes. Until the server has the latest edits, the page keeps a copy in `localStorage` (`tepup:contribution-backup:<id>`) and restores it on reload.
- Contributor routes trim before checking (`prepareContributionData` runs `trimEmptyBlocks` first), and `contentErrorBody(issues, data)` names NEW_COURSE lessons: `Level 1 › <bài> › Block #6 › …`.
- `NotionBlockEditor mode="contributor"` never calls `/api/admin/**` (custom block types, upload, admin library): no upload (BlockNote shows only the URL tab), a Vietnamese note on allowed image hosts, and the library picker uses `/api/library`. Block forms read the mode from `EditorModeContext`. **Image upload is admin-only by decision**; don't add a contributor upload endpoint without asking.
- BlockNote's UI uses its Vietnamese dictionary (`@blocknote/core/locales`).
- The author sees (and writes in) the same discussion thread as reviewers, at the bottom of the editor (`DiscussionThread targetType="CONTRIBUTION"`). A PENDING_REVIEW submission can be taken back with "Rút lại để sửa" on Đã gửi duyệt (`POST …/withdraw`, conditional update against a concurrent decision). DRAFT rows (only) can be deleted from Bản nháp.

## Role-change requests ("Yêu cầu thay đổi quyền")
- A contributor asks the admins for another access level from Cài đặt → Quyền truy cập (`AccessLevelSection`); admins decide on Quản trị › Người dùng (`RoleRequestsPanel`), and the admin dashboard counts pending ones. Service: `lib/services/role-request-service.ts`; table `RoleChangeRequest` (one PENDING per user via a partial unique index — in `prisma/sql/2026-11-17-role-change-requests.sql` and `docker/after-push.sql`, Prisma can't express it).
- Approving applies the role change only while the user's role still equals `roleAtRequest` (otherwise 409: decide from the Users page), audits `USER_ROLE_CHANGED`, and notifies the requester. ADMIN can't be requested; admins are appointed by hand.
- Notification target `ROLE_REQUEST` is rendered only for the requester and admins (`notification-render.ts`).

## Local Docker stack
- `tepup/compose.yaml` runs `db` (Postgres 16, data in a named volume) and `app` (`tepup/Dockerfile`, built on start by `docker/entrypoint.mjs`). The entrypoint does: wait for the database → `prisma db push` as the owner → `docker/after-push.sql` (RLS on every table plus grants, as in production) → `scripts/docker-seed.ts --apply` → `next build` → `next start`.
  - `db push` is fine **only** here, because the database is disposable. Live databases still get reviewed SQL from `prisma/sql/`.
- The app connects as `tepup_app`, which can read and write rows (bypassing RLS) but not change the schema, just like production (`docker/db-init/01-roles.sql`). Permission and RLS mistakes show up locally first.
- Login is `admin` / `tepup-local-admin`; override it with `LOCAL_ADMIN_PASSWORD`. The seed creates `demo-101` (one visible and one hidden lesson) and the story `cau-chuyen-mau` (one chapter).
  - The seed and the entrypoint refuse to run unless `TEPUP_LOCAL_DOCKER=1` and the database host is `db`, so they can't touch staging or production.
- Ports are bound to 127.0.0.1. Use `TEPUP_PORT` and `TEPUP_DB_PORT` (default 3000 and 54322) to change them. Postgres is reachable at `postgresql://postgres:postgres@127.0.0.1:54322/postgres`.
- `docker compose down -v` wipes the local database.
  - No image uploads: Supabase Storage isn't part of the stack.
  - No AI chat answers unless you pass `GROQ_API_KEY`; without it the chat fails gracefully.
  - Not used by Vercel. `.dockerignore` keeps every `.env*` file and `tepup-(.env)/` out of the image.


## Edge caching (Cloudflare)
- Cloudflare caches the public pages for 5 minutes. Two parts must agree: the `Cloudflare-CDN-Cache-Control` header in `tepup/next.config.ts` (`publicPages`), and the Cloudflare Cache Rule "Public pages, anonymous only" (dashboard). Browsers still get `max-age=0`.
- ⚠️ **Pages in `publicPages` must render the same HTML for everyone.** Never read cookies, the session, request headers or `searchParams` on the server in those routes or their layouts. Per-user UI belongs in client components. A personalised server render there would be cached and **shown to every learner**.
- ⚠️ **Signed-in requests are never cached, and that protects hidden content.** `tepup/proxy.ts` serves signed-in users the staff view, hidden lessons included, **at the public lesson URL**. Cloudflare's cache ignores cookies. Caching is only safe because both the app header (`anonymousPageLoad`: the session cookies and the `rsc` header) and the Cloudflare rule skip requests that carry the session cookie, the `RSC` header or `?_rsc`. If you rename the session cookie, change `proxy.ts`, or add another per-user view at a public URL, **update `anonymousPageLoad` and the Cloudflare rule together**.
- To cache a new public route, add it to `publicPages` **and** the rule's path list; until then it's simply not cached. Never add `/api`, `/admin`, `/contributor`, `/staff-view` or auth pages.
- Content edits show within about 10 minutes (5 minutes at Cloudflare plus `revalidate = 300`). **For an urgent takedown**, hide the content in the admin, then Cloudflare → Caching → Configuration → **Purge cache** (custom URLs, or Purge Everything).
- **Don't return 502 or 504 from route handlers.** Cloudflare replaces an origin's 502/504 with its own `error code: 502` page, which hides your JSON error. Use 500 or 503.

## AI chat (low priority, free tier)
- Not a focus of the site. Keep it on free resources and make it **fail gracefully**; don't invest more without a decision.
- Options for letting learners use their own AI (open in your AI, your own key, MCP/llms.txt) are written up and **parked** in `docs/proposal-ai-options.md`.
- It runs on **Groq's free plan**: `openai/gpt-oss-120b`, falling back to `openai/gpt-oss-20b` on 404/413/429 (`app/api/ai/chat/route.ts`). `llama-3.3-70b-versatile` became enterprise-only and returns 404. Mixtral, Llama 3 8B and Gemma 2 were retired.
  - Each model's free quota is 8K tokens/minute and 200K tokens/day, **shared by every learner**. The request sizes in the route (`MAX_TOTAL_CHARS`, `MAX_REPLY_TOKENS`, `reasoning_effort: 'low'`) are tuned to fit. Don't raise them without checking Groq's current limits.
  - Check Groq's model list before changing the models; free-plan models change without notice.
- The browser shows the route's `{ error }` text **verbatim** (`ChatApiError` in `lib/contexts/AIChatContext.tsx`). So error strings must be short, Vietnamese and non-technical: no keys, model names or upstream messages. Groq SDK retries are off on purpose (`maxRetries: 0`).
- Learner text goes to an external AI service. Keep the disclaimer under the chat input, and never send an IP, user id or other identity to the AI.

- **Anonymous analytics (2026-11-20):**
  - Add `CRON_SECRET` in Vercel (Secret, Production only), so the daily cleanup cron is authorised. (owner: maintainer)
  - Have someone with legal background review the wording of `/du-lieu` against Luật Bảo vệ dữ liệu cá nhân 2025 / Nghị định 13. Tracking is on by default without consent; the team chose this knowingly. **Since 2026-11-22 the review matters more:** the id is now permanent per browser (no longer rotated every 30 days), and the page no longer states the retention period or describes the id technically (decisions in `docs/data-tracking-docs/du-lieu-va-bao-cao.md`). (owner: the organisation)
  - Take `AnalyticsEvent` out of the nightly backup (decision 2026-11-22): first change the backup job (outside this repo) to skip that table, **then** `revoke select on "AnalyticsEvent" from tepup_backup` on staging and production. Revoking first makes the nightly backup fail. Until then, backups hold journey data past the 365-day deletion. (owner: maintainer who runs the backup)
## Working agreements for AI assistants
Several people work on this repo through AI coding assistants, and each needs to pick up the others' work without asking. Every assistant follows these rules:
- **Before starting:** read `git log` since your last session, and any handover notes the maintainers keep. If the user's request touches an open item, say so.
- **Commit messages explain the change for the next person.** Say what changed and why, and the effect a user or admin will see. Say how it was tested: which environment (local `next dev`, staging, the Docker stack, a script, a manual check on the live site) and which checks passed. List any manual step it needs (SQL to apply first, environment variables, dashboard settings). One logical change per commit.
- **Test before pushing, in whatever way fits** (see Commands), and write down what you tested. A push to `main` is a production release.
- **Keep this file current.** When you add a rule that others must keep (an invariant, a gotcha, a "never do X"), add it to the relevant section here, in the same commit.
- **Open items** (things left undone, decisions waiting on someone, rotations, clean-ups) go on the maintainers' pending-ops list, with who should do them.

## Grill me
- Interview the user relentlessly about a plan or design until reaching shared understanding, resolving each branch of the decision tree. Use when user wants to stress-test a plan, get grilled on their design, or mentions "grill me".
