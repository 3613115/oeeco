# OEECO --- Development Log

> **Purpose:** A compact, durable record of meaningful OEECO project
> progress.\
> **Owner:** OEECO Owner\
> **Created:** 2026-12-09\
> **Update rule:** Every completed Codex task must add or update a
> concise entry in this file.

------------------------------------------------------------------------

## Current Snapshot

| Item | Current state |
| --- | --- |
| Product direction | Browser-game platform. The core direction is recorded in the [product and design plan](../product/OEECO_PLATFORM_CORE_PRODUCT_AND_DESIGN_PLAN.md). |
| Existing production site | [oeeco.com](https://oeeco.com) serves `9f46b5f` on `dpl_8LsLU1zi4LeJMdDxuQCYVj26DcoE`. |
| Current milestone | Ten games including Thimble Greens and GLOWTAIL are listed in Latest. The US West room and account service runs the pickup fix, build `963c8616531c0120d663be61`. |
| Latest product decision | One Supabase account supports Player and Creator. A separately bound Owner reviews each game. Submissions use external game and media URLs. |
| Open items | Collector and Neon Drift Dodge still lack a confirmed platform start event. |
| Next intended step | Verify GitHub installation and the dedicated deployment trigger for glowtail-accounts. |

**Snapshot accuracy rule:** Update this section whenever the project's
actual state changes. Do not describe work as committed, deployed, or
production-verified unless that state has been confirmed.

------------------------------------------------------------------------

## How to Maintain This Log

### 1. What must be recorded

After each completed Codex task, add one concise entry when the task
produces a meaningful deliverable, implementation change, investigation
result, or verified milestone.

Record significant blockers or failed attempts when they materially
affect the project or the next action. Do not create entries for every
command, tiny edit, or routine intermediate check.

### 2. Required information

Each entry should briefly answer:

-   **Task:** What coherent task was completed?
-   **Result:** What was delivered, and what is its status?
-   **Changes:** Which important areas or files changed?
-   **Verification:** What was actually tested or checked?
-   **Remaining / next:** What important gap or next action remains?

Include a commit ID, deployment ID, production URL, or report path when
applicable. Link to detailed reports instead of copying their contents
into this log.

### 3. Keep entries short

-   Target approximately 5--10 concise lines per task.
-   Record outcomes and evidence, not a command-by-command transcript.
-   Do not paste full test output, stack traces, screenshots, or long
    technical explanations.
-   Mention only the most important tests and their actual results.
-   If a task has no deployment, explicitly say `Not deployed` where
    that distinction matters.
-   Do not repeat product principles already documented in the product
    plan.

### 4. Preserve history

-   Add new entries at the end under **Task History**, in chronological
    order.
-   Do not rewrite, silently remove, or replace earlier entries.
-   Update **Current Snapshot** when the current state changes.
-   Correct factual errors transparently; do not rewrite history to make
    an earlier result look better.
-   Keep detailed implementation reports as separate artifacts and link
    to them.

### 5. Status vocabulary

Use a clear status and do not overstate completion:

-   `PASS` --- the defined task and its required checks passed.
-   `PASS WITH GAPS` --- the main deliverable works, but named gaps
    remain.
-   `BLOCKED` --- work cannot proceed until a stated blocker is
    resolved.
-   `IN PROGRESS` --- work has started but is not yet a completed
    delivery.
-   `DECISION RECORDED` --- an Owner product or scope decision was
    documented; this does not imply implementation.

Distinguish these delivery states where relevant:

`LOCAL` → `COMMITTED` → `DEPLOYED` → `PRODUCTION VERIFIED`

These states are not interchangeable. A successful local build does not
prove a production deployment. A Vercel deployment marked Ready does
not, by itself, prove that the live user experience was verified.

### 6. When the log grows

Keep this active log easy to scan. When it reaches approximately **30
task entries or 20 KB**, whichever comes first:

1.  Move older entries verbatim into a dated archive under
    `docs/project/archive/`.
2.  Keep the current snapshot and the most recent entries in this file.
3.  Add a link to each archive at the end of this file.
4.  Never discard historical entries.

Do not create an archive before it is needed.

------------------------------------------------------------------------

## Task History

### 2026-12-09 --- OEECO Platform Direction and Design Baseline

**Status:** `DECISION RECORDED`

-   Owner confirmed OEECO's long-term direction as a browser-game
    platform, with future creator submissions and potential revenue
    sharing.
-   The agreed design baseline covers the game-discovery homepage, Last
    Played feature card, hover video previews, Latest and Most Played
    rows, game-type taxonomy, and a unified game-page framework.
-   The detailed product decisions are recorded in
    `OEECO_PLATFORM_CORE_PRODUCT_AND_DESIGN_PLAN.md`.
-   **Repository state:** Both continuity documents still need to be
    added to the OEECO repository.
-   **Code / deployment:** No implementation change or production
    deployment is part of this decision record.
-   **Next:** Have Codex place both documents in the repository, commit
    them, and confirm their final paths.

**Repository integration update (2026-12-09)**

-   **Status:** `PASS`
-   **Result:** Added the [product and design plan](../product/OEECO_PLATFORM_CORE_PRODUCT_AND_DESIGN_PLAN.md) and this development log.
-   **Verification:** The plan matches the attachment byte for byte. This log retains the original decision record. Git checks passed for the two documentation files.
-   **Delivery:** `COMMITTED` locally on `main`. No code changes or production deployment.
-   **Remaining / next:** No initialization work remains. The redesigned platform is future work.

### 2026-12-09 --- Game Platform V1 local review

**Status:** `PASS WITH GAPS`

-   **Result:** Added game-only discovery, publication-date ordering, keyword search, eight gameplay MP4s and a shared player at the existing game URLs. The player preserves game saves and guides.
-   **Tracking:** Six games report explicit starts. Guest history persists in the browser. Most Played counts one start per browser, game and UTC day. Local review uses a separate store.
-   **Verification:** Chrome opened all eight players at 1280, 390 and 320px. Browser playtests covered controls, reload, fullscreen, touch, history, ranking, duplicate starts, preview fallback, canonical URLs and sitemap entries. The optimized Next.js build passed. [Review screenshots](../game-platform-v1/)
-   **Delivery:** Local owner review only. No push, production deployment, database migration or ad activation.
-   **Remaining:** Collector and Neon Drift Dodge require a confirmed start signal from their external frames for history and rankings. The existing public login reached Google. The local OAuth callback still needs configured credentials. The proposed production statistics schema is in `supabase/game-starts.sql`.

### 2026-12-09 --- Homepage, navigation and brand correction

**Status:** `PASS WITH GAPS`

-   **Result:** Unified the lowercase wordmark across the site, simplified the home headings and tile overlays, and restyled Account. The floating navigation, footer and game tags open the same searchable game grid. Old search bookmarks retain their keywords.
-   **Browser verification:** At 1280, 390 and 320px, checked sticky navigation, keyboard and touch search, guest Account, and all eight players. All eight hover videos played on desktop. Prism Relay progress and Last Played survived navigation and reload. [Review screenshots](../game-platform-v1/brand-correction/)
-   **Checks:** All eight legacy play links resolved to their game pages. TypeScript, the optimized Next.js build and all 96 tests across the four native games passed.
-   **Delivery:** Local owner review. Not deployed. No database migration. The existing Google sign-in flow still needs local public Supabase settings for an end-to-end callback check.

### 2026-12-09 --- Official brand identity and light theme

**Status:** `PASS WITH GAPS`

-   **Result:** Adopted the Owner's PNG and added purple and white wordmarks plus browser and app icons cropped from its first letter. The source matches the attachment byte for byte and the two production wordmarks have identical alpha channels.
-   **Changes:** Applied the light palette to navigation, discovery, search, Account, shared pages, dialogs, footer and player frames. Updated the product specification with the approved identity.
-   **Verification:** Chrome checked the eight game routes at 1280, 390 and 320px, all eight desktop video previews, keyboard and touch search, navigation, favicon loading, guest Account and saved Prism Relay progress after reload. TypeScript, the optimized build and all 96 native-game tests passed. [Screenshots](../game-platform-v1/light-theme/)
-   **Delivery:** Local commit `Adopt the official oeeco wordmark and light platform theme` on `main`, based on `31e9dc5`. Not deployed.
-   **Open:** Local Google sign-in still needs public Supabase settings for a callback test. Before and after this change, the readiness script expected older copy on About and Latest, and the public-quality script flagged the text length of Latest and Most Played.

### 2026-12-09 --- Softer platform background

-   **Result:** Changed the shared canvas to `#F3F0F7` and dividers to `#DED7E8`. The floating navigation now uses the same white surface as cards and search.
-   **Verification:** Chrome confirmed the colors and viewport fit at 1280, 390 and 320px on Home, Latest, Most Played, Search, Account and the Prism Relay detail page.
-   **Delivery:** Local preview and commit. Not deployed.

### 2026-12-09 --- Game Platform V1 production release

**Status:** `PASS WITH GAPS`

-   **Delivery:** Pushed `332bf8b` over GitHub HTTPS. The existing Git integration deployed it to [production](https://oeeco.com) as `dpl_9pSP1xYKj19kpcUUHFFj3s7cCdhc`.
-   **Changes:** Configured the local public Supabase client and verified existing production settings. Applied `game_platform_v1_game_starts` and confirmed RLS and server access. Updated the site checks and synchronized the approved colors in the blueprint.
-   **Browser:** At 1280, 390 and 320px, verified the brand, floating navigation, Latest, Most Played, Search and Account. Played all eight games, ran all eight hover previews, and reopened a Prism Relay save captured on the previous release. Last Played survived reload.
-   **Ranking:** Six games wrote one confirmed start each. Prism Relay replayed in the same browser without adding a second start. The totals appeared in a separate browser session.
-   **Checks:** TypeScript, production build, 96 game tests, and both local and production site checks passed. All 84 previous sitemap URLs are present. Canonical tags, robots.txt and ads.txt passed.
-   **Open:** Google authorization reached the provider. The Owner needs to complete one sign-in and check the return to My submissions. Collector and Neon Drift Dodge remain playable, with no ranking events from their published GitHub Pages builds.

------------------------------------------------------------------------

### 2026-12-09 --- Dual identity and Owner administration

**Status** `PASS WITH GAPS` · **Delivery** `LOCAL`

- Moved the original submission desk, profile and inbox to Creator Studio, opened Player Account, and replaced the shared-passcode dashboard with five Owner administration views. The [approved specification](../product/OEECO_DUAL_IDENTITY_AND_PLATFORM_ADMIN_SPEC.md) includes the coordinated release procedure.
- The [incremental migration](../../supabase/migrations/20261210030000_dual_identity.sql) adds Creator membership, game versions, review events, public-version pointers, native visibility and private Owner binding. A read-only production check found 30 profiles, 17 works, 76 tags, six prior submitters and the single V1 migration. Both Storage buckets are public, with no object RLS policies. This release uses URL submissions.
- A disposable PostgreSQL 18 rehearsal preserved original identifiers, relationships, review fields, timestamps and tag rows in representative fixtures. It produced six Creator memberships and 17 baseline versions, with no retrospective audit events. [Role checks](../../scripts/check-dual-identity.sql) used PostgreSQL roles and an isolated Supabase Auth/PostgREST stack for the browser flows. Production runs PostgreSQL 17.6.
- Chrome verified Guest, Player, Creator and Owner at 1280, 390 and 320px, three callback destinations using local sessions, draft import and review through publication, visibility changes, and working UUID and previous-name redirects. The release comparison retained 82 exact sitemap paths, moved one eligible author to their username and omitted one author with only non-game works.
- All eight games played, six reported starts, and Prism Relay restored a modified save after reload. TypeScript, the optimized Next.js build, 96 native-game checks, site readiness and public-page quality passed locally.
- Remaining release work includes confirmation of the production Owner UUID, a separately authorized migration and deployment, and real Google sign-in on the new build. Production continues at `332bf8b`.

------------------------------------------------------------------------

### 2026-12-14 --- Thimble Greens

**Status** `PASS` · **Delivery** `LOCAL`

- Built an 18-hole miniature golf game across The Greenhouse, Clockwork Garden and Moonlit Grove. Added fixed-step physics, touch and mouse controls, audio, local recovery, medals and eight achievements.
- Integrated the existing player, catalog, guide and start reporting, with original cover art and a silent gameplay MP4. The local catalog contains nine games.
- Passed type checking, 24 game tests, 96 existing native-game tests and three complete Chrome campaigns at 1280, 390 and 320 px. Mobile results use touch emulation. Physical Android performance remains unverified.
- [Implementation and verification](../../THIMBLE_GREENS_IMPLEMENTATION_REPORT.md) · [Course guide](../thimble-greens/COURSE_GUIDE.md). No commit, deployment or production database change.

------------------------------------------------------------------------

### 2026-12-14 --- Thimble Greens physics and putting

**Status** `LOCAL UPGRADE COMPLETE — READY FOR OWNER REVIEW` · Not deployed

- Replaced the previous collision solver with Rapier 2D 0.21.0 and added terrain-specific rolling, displacement-based dimple rotation, backward pulls and a separate prediction world. Preserved course geometry, par, saves, platform media and the game URL.
- Added eight recorded putts and a recorded cup, with [CC0 sources and credits](../../public/assets/thimble-greens/CREDITS.txt). Updated the [course guide](../thimble-greens/COURSE_GUIDE.md).
- Passed 36 game tests, 96 other game tests, the local fixture build, historical catalog, site readiness and public quality checks. All 18 holes passed at 1280, 390 and 320 px. The mobile runs used Chrome touch emulation.
- [Implementation, calibration and measurements](../../THIMBLE_GREENS_IMPLEMENTATION_REPORT.md). Physical Android testing remains open. No commit, push, production change or Android package.

------------------------------------------------------------------------

### 2026-12-14 --- Thimble Greens expands to 36 holes

**Status** `LOCAL 36-HOLE EXPANSION COMPLETE — READY FOR OWNER REVIEW`

- Preserved Adventure holes 1–18, the v1 save key and the eight existing awards. Any finish on all 18 unlocks Expert. Holes 19–36 use direction and power alone. Added platform rides, timed mechanisms, four achievements and three Master medals.
- Completed 36/36 in Chrome at 1280 px with a mouse and at 390 and 320 px with emulated touch. Each final scorecard shows 39 + 68 = 107 strokes, six gold medals and all 12 awards. Passed 74 game tests, 96 other game tests, 26 player checks, mechanism audio checks, type checking and the local fixture build.
- Updated the [gameplay preview](../../public/assets/arcade/thimble-greens.mp4), [guide](../thimble-greens/COURSE_GUIDE.md) and [report with scorecards](../../THIMBLE_GREENS_IMPLEMENTATION_REPORT.md). Physical Android remains unverified. No commit, push, deployment, production database change or store release.

------------------------------------------------------------------------

### 2026-12-14 --- Thimble Greens release preparation

**Status** `PASS` · **Delivery** `COMMITTED` locally on `main`. Not deployed.

- Isolated the accepted 36-hole game, assets, Rapier dependency, verification records and player integration. The [release plan](../thimble-greens/RELEASE_PREPARATION.md) identifies the commit and its production baseline.
- Used the release commit's author time for Latest and the VideoGame publication date. A local production-mode fixture returned eight titles with the row absent or hidden and nine with it visible. TypeScript passed.
- Rechecked the saved results for all three campaigns and reused the 170 recorded tests. Physical Android coverage remains open.
- Step 2 needs separate Owner authorization for the push, native visibility row, deployment and live checks. No production access or changes.

------------------------------------------------------------------------

### 2026-12-16 --- GLOWTAIL release date

**Status** `PASS` · **Delivery** `PRODUCTION VERIFIED`

- Registered the author time of release commit `ff0dd9e` in the native catalog. The web release `9f46b5f` changes only this entry.
- Verified GLOWTAIL first in both Latest views, all nine existing entries in their previous order, the game page, client and server configuration. Previous Vercel deployment `dpl_8TQk67ZGGprWMteviZs6oejr2W8Q`. Receipt `2026-12-16T16-55-00-077Z-1c253584`.

------------------------------------------------------------------------

### 2026-12-16 --- Railway GitHub deployment preparation

**Status** `PASS WITH GAPS` · **Delivery** `LOCAL`

- Based the dedicated branch on the deployed pickup fix `59074c4`. The [release guide](../../GAME_UPDATE_STANDARD.md) covers the GitHub Docker build, service-specific watch paths and validation of a native deployment before recording its rollback target.
- The Linux image passed 42 checks and joined a local Timed lobby. The bundled server SHA-256 matched the production package. Native deployment still requires verified repository access and a service trigger.

------------------------------------------------------------------------

## New Entry Template

Copy this block for each meaningful completed Codex task. Keep it
concise.

### YYYY-MM-DD --- Short Task Name

**Status:** `PASS` / `PASS WITH GAPS` / `BLOCKED` / `DECISION RECORDED`

-   **Result:** One or two sentences describing the actual outcome.
-   **Changes:** Main files, components, data, or routes changed.
-   **Verification:** Important checks performed and their results.
-   **Delivery:** `LOCAL` / `COMMITTED` / `DEPLOYED` /
    `PRODUCTION VERIFIED`; include commit or deployment reference when
    applicable.
-   **Remaining / next:** Only material gaps or the next action.
-   **Report:** Link to a detailed report if one exists.

------------------------------------------------------------------------

## Archive Index

No archives yet.
