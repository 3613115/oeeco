# Thimble Greens release preparation

**Step 1 · Local only · 14 December 2026**

**No production change has been made.** No push, production query, SQL execution, migration, registration, deployment, domain change, live verification or store operation took place in Step 1. All operations below require separate Owner authorization for Step 2.

## Release identity

- Branch `main` in `3613115/oeeco`, subject `feat(thimble-greens): complete 36-hole expert course`.
- **Final local commit SHA** is the addition commit of this file. Resolve it from the full local history with the command below. Git hashes this document as part of that commit, so the delivery report records the literal SHA.
- Required parent and December 13 public release `016d2ad0ff8f0af9b4e38202729182b658bf7175`, Vercel deployment `dpl_JCZpM8TnSabiLpE25DsWdvYPApBJ`. The December 13 OEECO public launch report supersedes older development snapshots. This is the recorded baseline. Reconfirm it before release.
- Target [Thimble Greens](https://oeeco.com/works/thimble-greens). The [implementation report](../../THIMBLE_GREENS_IMPLEMENTATION_REPORT.md) describes the pre-commit build and campaigns. See the [course guide](COURSE_GUIDE.md) for expected play.

```powershell
$release = git log -1 --diff-filter=A --format=%H -- docs/thimble-greens/RELEASE_PREPARATION.md
git show -s --format="%H %P %aI %s" $release
git diff-tree --no-commit-id --name-only -r $release
```

## Step 2 release sequence

1. Reconcile the resolved SHA, parent, manifest below, local tip, GitHub `main` and current production. Check that only this commit would be pushed. Record current aliases, protection settings, eight game IDs, sitemap, native visibility rows and start totals. Pause on drift, a conflicting row or an unexpected release in progress.
2. Confirm Vercel project `oeeco` (`prj_VDKf6m3uM4vumb2imtrG1ZxIrUDl`), Git integration, Production branch `main`, environment and rollback target. Verify automatic production domain assignment before pushing. Use the existing [staged production workflow](https://vercel.com/docs/deployments/promoting-a-deployment) if assignment is disabled. If enabled, a push may immediately serve the new build. Require authorization covering that behavior before proceeding. Keep Standard Protection, WAF and domain settings intact.
3. Fast-forward the remote branch to the exact release SHA through Git. Build only that tree. Never upload this mixed local directory. Use the root lockfile (`npm ci` for a clean install), the existing compatible Node runtime (Next requires ≥20.9), and `npm run build` (`next build`). Expect Next 16.2.7, React 19.2.7 and Rapier 2D compat 0.21.0. Check build logs, READY, Production target, SHA and immutable deployment ID. A failed build needs no registration.
4. Check the candidate through the existing authorized access path. Before registration expect the original catalog, the new static files and no public game entry. Perform the registration below. On a staged build, verify the nine-game catalog, Latest, page, cover, preview and sitemap before promoting that same deployment. If already current, registration is the public launch point. Avoid a test start on the staged host, which shares production statistics.
5. Confirm the intended deployment owns the official aliases and run the live checklist. Record the UTC time, SHA, deployment ID, row result, observed URLs, counts and any anomalies. Keep credentials and session material out of release records.

### Production configuration and assets

Verify the existing [server configuration](../../lib/supabase-server.ts) and [site origin](../../lib/site.ts) without exporting secrets. `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` must reference project `sqmypgzukxdaqioprdsz`. Keep `SUPABASE_SERVICE_ROLE_KEY` server-only for starts and totals. `NEXT_PUBLIC_SITE_URL` should resolve to `https://oeeco.com` (also the default). Preserve the other Production settings. No game-specific key is required.

[Seed data](../../lib/data.ts) supplies the game, creator, summary, tags and controls. [Catalog code](../../lib/game-catalog.ts) uses the release commit author time `2026-12-14T09:46:26-08:00` for Latest and VideoGame JSON-LD, following the native release convention. This is a source timestamp. Record actual public availability separately. The development-only timestamp originally excluded the registered game from production Latest.

Vercel serves the cover and gameplay loop from `/assets/arcade/thimble-greens.webp` and `/assets/arcade/thimble-greens.mp4`. Ship `0.webp`, `1.webp`, `2.webp`, `putts.wav`, credits and the Rapier license under `/assets/thimble-greens/`. The historical putting clip is documentation. No Storage upload, Creator membership, submission, work, version, tag row or seeded play is required.

## Supabase registration proposal

The December 13 ledger contained `20261210022544` (game starts) and `20261210030000` (Dual Identity). Confirm both and the existing schema. **No migration is proposed.**

- [Dual Identity SQL](../../supabase/migrations/20261210030000_dual_identity.sql#L54-L78) seeds four native IDs. The only registration columns are `game_id text primary key` and `visible boolean not null default true`. Anonymous and authenticated readers have SELECT with the `visible_native` row policy. The additional Owner read policy can show hidden rows.
- [Work service](../../lib/work-service.ts) intersects visible IDs with native seed data in production. Its local override applies only in development. [set_native_visibility](../../supabase/migrations/20261210030000_dual_identity.sql#L238-L246) only updates an existing row. December 13 restrictions also deny authenticated callers execution. Leave all seven function restrictions, RLS, guards and grants unchanged. Use a separately authorized privileged database session against the verified project with verified TLS and stop-on-error.
- [Game statistics](../../supabase/game-starts.sql) already support text IDs, a unique pair of game ID and daily key, and totals. [Start handling](../../lib/game-stats.ts) uses the server role. Confirm the existing writes are enabled and totals readable.

First inspect all native rows with the privileged session, including hidden entries. Expect visible `hopscape`, `little-harbor`, `prism-relay` and `updraft`. Capture the result before acting.

```sql
SELECT game_id, visible FROM public.native_game_visibility ORDER BY game_id;
SELECT game_id, plays FROM public.game_play_totals ORDER BY game_id;
```

Only for a confirmed absent key, run the following statements interactively. Expect exactly one returned row with `visible = true`. Commit only that result. On error or mismatch issue `ROLLBACK` and investigate. The primary key rejects a concurrent registration. If the row already exists, reconcile its provenance and skip the insert. Never silently override a hidden row.

```sql
BEGIN;
INSERT INTO public.native_game_visibility (game_id, visible)
VALUES ('thimble-greens', true)
RETURNING game_id, visible;
-- After confirming exactly one expected row
COMMIT;
```

Repeat the reads in a fresh session. Verify the four prior IDs are unchanged, five native games are visible and public catalog reads include the new ID exactly once. Registration itself should create no start.

## Production acceptance checklist

- [ ] Confirm HTTPS on the apex and `oeeco.vercel.app`, the www 308 to the apex, and protection of generated URLs. Check nine unique games at `/api/games/catalog`, Home, search and `/latest`. Confirm the new card opens the correct game and the Latest order uses the recorded date.
- [ ] Check cover fallback, touch navigation and actual muted hover playback, looping and stop on exit. Expect a silent 600 × 600 H.264 MP4, 140 frames at 24 fps, 535,369 bytes. Verify all three backgrounds, audio, physics initialization and fullscreen without console or asset failures.
- [ ] At 1280, 390 and 320 px verify three worlds, 36 holes, par 126, Adventure dots, pull-back controls and locked Expert on a fresh profile. Finish 1–18 to unlock 19–36. Check direction and power alone on Expert, including Last Light. Confirm six medals and 12 awards are available.
- [ ] Reload a settled shot and resume. Check best scores, preferences and recovery with a disposable test profile. Verify a complete legacy 18-hole save unlocks Expert and preserves Adventure. Never replace a real player's save. Keys are `oeeco.thimble-greens.v1` and its `.backup` copy.
- [ ] Check HTTP 200, “Thimble Greens – Mini Golf Adventure”, description, canonical URL, index/follow, social cover and `VideoGame` JSON-LD. Confirm `/play/thimble-greens` redirects to the work's `#play-thimble-greens` anchor, the standalone preview returns 404, and `/sitemap.xml` gains the canonical path once while retaining prior public paths.
- [ ] Confirm hover and page load produce no start. From a fresh browser use Play Thimble Greens and Tee off. Observe the genuine [start request](../../app/api/games/%5Bid%5D/start/route.ts) to `POST /api/games/thimble-greens/start` returning 204. Check Last Played, Recently Played and Most Played against the totals. Allow for live traffic. A repeat in the same browser on the same UTC day adds no second count. Never synthesize requests or insert statistics.
- [ ] Recheck the original eight players, old links, previews, saved progress and existing rankings. Cover HOPSCAPE, Little Harbor, UPDRAFT, Prism Relay, Orbital Salvage, One Button Dodge, Collector and Neon Drift Dodge. Retain guest admin denial and Creator restrictions.

## Rollback and open checks

If a staged candidate fails, withhold promotion. If live, use [Vercel Instant Rollback](https://vercel.com/docs/deployments/rollback-production-deployment) to the verified previous production deployment `dpl_JCZpM8TnSabiLpE25DsWdvYPApBJ`. Confirm the immutable ID, baseline SHA, aliases, eight players and public access. Pause if the previous deployment differs.

For a committed registration created by this release only, verify the before-image, current state and absence of intervening edits. With rollback authorization, hide just that row. Confirm exactly one returned false value before committing. Otherwise roll back the transaction and investigate. Leave pre-existing rows alone.

```sql
BEGIN;
UPDATE public.native_game_visibility
SET visible = false
WHERE game_id = 'thimble-greens' AND visible IS TRUE
RETURNING game_id, visible;
-- After confirming exactly one expected row
COMMIT;
```

This restores public visibility to the eight-game baseline while retaining the key for [review event references](../../supabase/migrations/20261210030000_dual_identity.sql#L61) and preserving real starts and saves. Recheck the catalog, Latest, search, sitemap, unavailable game route, unaffected totals and existing games. A later retry must account for the retained hidden row. Keep the deployment history and Git history intact.

**Limits of evidence.** The earlier 74 game tests and 96 regression tests, browser campaigns, 26 player checks and fixture build were local. Step 1 checked TypeScript and an in-memory production-mode catalog fixture with the ID missing, hidden and visible. No live settings or row state were rechecked. Physical Android, fresh sign-in, independent membership isolation and automatic starts for Collector and Neon Drift Dodge remain unverified. Step 2 depends on Owner authorization and fresh preflight.

## Exact commit manifest

114 paths, including this document. Only Thimble Greens snapshot lines and task entries are included from the shared development log.

```text
THIMBLE_GREENS_IMPLEMENTATION_REPORT.md
app/preview/thimble-greens/page.tsx
app/works/[id]/page.tsx
components/SiteFrame.tsx
components/arcade/GamePage.tsx
components/arcade/GamePlayer.tsx
components/thimble-greens/CourseView.tsx
components/thimble-greens/ThimbleGreens.tsx
components/thimble-greens/ThimbleGreensWork.tsx
components/thimble-greens/greens.module.css
docs/project/OEECO_DEVELOPMENT_LOG.md
docs/thimble-greens/COURSE_GUIDE.md
docs/thimble-greens/RELEASE_PREPARATION.md
docs/thimble-greens/aim-1280.jpg
docs/thimble-greens/aim-320.jpg
docs/thimble-greens/aim-390.jpg
docs/thimble-greens/awards-1280.jpg
docs/thimble-greens/awards-320.jpg
docs/thimble-greens/awards-390.jpg
docs/thimble-greens/campaign-1280.json
docs/thimble-greens/campaign-320.json
docs/thimble-greens/campaign-390.json
docs/thimble-greens/checks.json
docs/thimble-greens/expert-aim-1280.jpg
docs/thimble-greens/expert-aim-320.jpg
docs/thimble-greens/expert-aim-390.jpg
docs/thimble-greens/expert-awards-1280.jpg
docs/thimble-greens/expert-awards-320.jpg
docs/thimble-greens/expert-awards-390.jpg
docs/thimble-greens/feel.json
docs/thimble-greens/hole-1-1280.jpg
docs/thimble-greens/hole-1-320.jpg
docs/thimble-greens/hole-1-390.jpg
docs/thimble-greens/hole-12-1280.jpg
docs/thimble-greens/hole-12-320.jpg
docs/thimble-greens/hole-12-390.jpg
docs/thimble-greens/hole-18-1280.jpg
docs/thimble-greens/hole-18-320.jpg
docs/thimble-greens/hole-18-390.jpg
docs/thimble-greens/hole-19-1280.jpg
docs/thimble-greens/hole-19-320.jpg
docs/thimble-greens/hole-19-390.jpg
docs/thimble-greens/hole-26-1280.jpg
docs/thimble-greens/hole-26-320.jpg
docs/thimble-greens/hole-26-390.jpg
docs/thimble-greens/hole-28-1280.jpg
docs/thimble-greens/hole-28-320.jpg
docs/thimble-greens/hole-28-390.jpg
docs/thimble-greens/hole-33-1280.jpg
docs/thimble-greens/hole-33-320.jpg
docs/thimble-greens/hole-33-390.jpg
docs/thimble-greens/hole-36-1280.jpg
docs/thimble-greens/hole-36-320.jpg
docs/thimble-greens/hole-36-390.jpg
docs/thimble-greens/home-1280.jpg
docs/thimble-greens/home-320.jpg
docs/thimble-greens/home-390.jpg
docs/thimble-greens/landscape-640.jpg
docs/thimble-greens/locked-1280.jpg
docs/thimble-greens/locked-320.jpg
docs/thimble-greens/locked-390.jpg
docs/thimble-greens/master-1280.jpg
docs/thimble-greens/master-320.jpg
docs/thimble-greens/master-390.jpg
docs/thimble-greens/mechanisms.json
docs/thimble-greens/medal-12-1280.jpg
docs/thimble-greens/medal-12-320.jpg
docs/thimble-greens/medal-12-390.jpg
docs/thimble-greens/medal-18-1280.jpg
docs/thimble-greens/medal-18-320.jpg
docs/thimble-greens/medal-18-390.jpg
docs/thimble-greens/medal-24-1280.jpg
docs/thimble-greens/medal-24-320.jpg
docs/thimble-greens/medal-24-390.jpg
docs/thimble-greens/medal-30-1280.jpg
docs/thimble-greens/medal-30-320.jpg
docs/thimble-greens/medal-30-390.jpg
docs/thimble-greens/medal-36-1280.jpg
docs/thimble-greens/medal-36-320.jpg
docs/thimble-greens/medal-36-390.jpg
docs/thimble-greens/medal-6-1280.jpg
docs/thimble-greens/medal-6-320.jpg
docs/thimble-greens/medal-6-390.jpg
docs/thimble-greens/putting.mp4
docs/thimble-greens/victory-1280.jpg
docs/thimble-greens/victory-320.jpg
docs/thimble-greens/victory-390.jpg
lib/data.ts
lib/game-catalog.ts
lib/thimble-greens/art.ts
lib/thimble-greens/audio.ts
lib/thimble-greens/courses.ts
lib/thimble-greens/expert-rounds.ts
lib/thimble-greens/game.test.ts
lib/thimble-greens/geometry.ts
lib/thimble-greens/input.ts
lib/thimble-greens/physics.ts
lib/thimble-greens/progress.ts
lib/thimble-greens/routes.ts
lib/work-service.ts
package-lock.json
package.json
public/assets/arcade/thimble-greens.mp4
public/assets/arcade/thimble-greens.webp
public/assets/thimble-greens/0.webp
public/assets/thimble-greens/1.webp
public/assets/thimble-greens/2.webp
public/assets/thimble-greens/CREDITS.txt
public/assets/thimble-greens/RAPIER-LICENSE.txt
public/assets/thimble-greens/putts.wav
scripts/check-thimble-feel.cjs
scripts/check-thimble-greens.cjs
scripts/check-thimble-mechanisms.cjs
scripts/verify-thimble-greens.cjs
```
