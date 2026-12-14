# Thimble Greens · 36-hole implementation and verification

**LOCAL 36-HOLE EXPANSION COMPLETE — READY FOR OWNER REVIEW**

December 14, 2026 · [Play in OEECO](http://127.0.0.1:3128/works/thimble-greens) · [Standalone player](http://127.0.0.1:3128/preview/thimble-greens) · [Course guide](docs/thimble-greens/COURSE_GUIDE.md) · [Gameplay MP4](public/assets/arcade/thimble-greens.mp4)

All three browser runs finished 36/36 holes in **107 strokes against par 126**. They earned six gold medals and all 12 achievements. Each run began in a clean Chrome context. The [locked picker](docs/thimble-greens/locked-390.jpg) opened the [Expert Course](docs/thimble-greens/master-390.jpg) only after [Adventure completion](docs/thimble-greens/medal-18-390.jpg).

Choose **Play Thimble Greens** and **Tee off**. Press the ball and pull away from your target. A completed Adventure save can go straight to **Play hole 19**. A player with a checkpoint can resume or use **Choose a course**. Progress stays in that browser profile.

## Tour structure

Each garden has six Adventure holes and six Expert holes. Scores are sums of individual hole bests. All three screen sizes produced the same garden totals.

| Garden | Adventure IDs | Strokes / par | Expert IDs | Strokes / par |
| --- | --- | ---: | --- | ---: |
| The Greenhouse | 01–06 | 10 / 16 | 19–24 | 23 / 24 |
| Clockwork Garden | 07–12 | 14 / 18 | 25–30 | 21 / 24 |
| Moonlit Grove | 13–18 | 15 / 20 | 31–36 | 24 / 24 |
| **Course totals** | **01–18** | **39 / 54** | **19–36** | **68 / 72** |

Par is **16 + 18 + 20 = 54** for Adventure and **24 × 3 = 72** for Expert. Together they make **126**. Each six-hole scorecard requires all six finishes. Gold is at or below par, Silver is +1 to +3 and Bronze is +4 or more. Expert thresholds are therefore 24, 25–27 and 28+. The stroke limit stays at par plus four per hole, including splash penalties. Failure and a worse replay preserve previous bests.

## Full campaign evidence

[1280 × 900 mouse](docs/thimble-greens/campaign-1280.json) · [390 × 844 touch](docs/thimble-greens/campaign-390.json) · [320 × 640 touch](docs/thimble-greens/campaign-320.json) · [Desktop finish](docs/thimble-greens/victory-1280.jpg) · [Small-screen finish](docs/thimble-greens/victory-320.jpg) · [Expert awards](docs/thimble-greens/expert-awards-390.jpg)

The [browser runner](scripts/verify-thimble-greens.cjs) drove the embedded game through the regular menus and real pointer events. The records include the course time at grab, pull vector, guide status and score for each hole. The first 18 used the existing Adventure test helper. All **117** predicted outcomes agreed with the subsequent shots. On Expert, the runner played a [fixed scorecard](lib/thimble-greens/expert-rounds.ts) against the running course clock. It used the current ball centre for pointer placement. It never searched for an Expert shot in the live game. All **204** Expert pulls had assistance off and no prediction data. These test modules stay outside the player.

| Hole | Par | 1280 | 390 | 320 | Mechanics and route choices |
| --- | ---: | ---: | ---: | ---: | --- |
| 01 Dewdrop Lane | 2 | 1 | 1 | 1 | Direct 74% pull under the capture-speed limit |
| 02 Sandbar Bend | 2 | 2 | 2 | 2 | The first putt skirts the sand and stops beside the bend |
| 03 Mushroom Bounce | 3 | 2 | 2 | 2 | Clear the right edge of the cap and cross above the stone |
| 04 Sunlit Slope | 3 | 1 | 1 | 1 | Downhill acceleration and an angled bank reach the flag |
| 05 Lily Pad Crossing | 3 | 1 | 1 | 1 | The moving deck supports the crossing. Misses restore the lie with one penalty |
| 06 Fern Spiral | 3 | 3 | 3 | 3 | A three-putt line uses the spring, east wall and bottom bank |
| 07 Clockwork Gate | 2 | 1 | 1 | 1 | Freeze the phase as the gate moves away |
| 08 Windmill Turn | 3 | 3 | 3 | 3 | Lay up above the blade, then turn across the upper leg |
| 09 Brass Bridge | 3 | 2 | 2 | 2 | Carry the moving deck and enter the return below the gear |
| 10 Gearline | 3 | 3 | 3 | 3 | Two short setups leave an opening between the teeth |
| 11 Pocket Portal | 3 | 2 | 2 | 2 | An entry bank carries through the portal with heading preserved |
| 12 Grand Mechanism | 4 | 3 | 3 | 3 | Cross the gate and turn through the rotor into the gear lane |
| 13 Moon-Dust Drift | 3 | 3 | 3 | 3 | 59% then about 39% on the two dust legs |
| 14 Whispering Wind | 3 | 1 | 1 | 1 | Crosswind bends the path onto the shelf |
| 15 Glowcap Lift | 3 | 1 | 1 | 1 | A glancing cap rebound carries into the dust chute |
| 16 Floating Causeway | 3 | 2 | 2 | 2 | One crossing per shot with a dry lie between decks |
| 17 Eclipse Garden | 4 | 4 | 4 | 4 | The sun opens the final chute before the crosswind leg |
| 18 Moonlit Crown | 4 | 4 | 4 | 4 | Sun, portal, bridge, then cup. A dry four-putt solution at each width |
| 19 Rootbound Switchback | 4 | 4 | 4 | 4 | Root ends squeeze the inside of three bends. Follow the S to the right wall, then bank north. For a shortcut, stop just past the first root and thread the narrow diagonal to the top shelf. |
| 20 Glasshouse Runoff | 4 | 4 | 4 | 4 | Downhill arrows feed the first bend. Planters, sand and rough absorb a fast approach. Keep below the first planter. Turn up past the bunker and let the second slope carry the ball left. Leave room to pass below the last pot. |
| 21 Sporeline Pinball | 4 | 4 | 4 | 4 | The two caps have different kicks. The stronger gold cap sits beyond the sand. Use the outside loop to reach the gold cap or glance up the inside lane beside the stump. Leave the first cap room to push you away. |
| 22 Fern Needle | 3 | 3 | 3 | 3 | A thin curve opens briefly at the first elbow and narrows beside a root. Start just right of north. Bank at the wider elbow and take speed off the entry to the small putting green. |
| 23 Lily Crown | 4 | 3 | 3 | 3 | Two lily crossings drift in opposite directions at different rates. Cross one at a time with a dry stop between them. The longer left bank stays dry. Keep to the right edge of its sand. |
| 24 Conservatory Heart | 5 | 5 | 5 | 5 | The spiral mixes a lily crossing, two spring caps, two slopes and a bunker. Cross the lily first. Ride the outer slope east and putt firmly through the sand. An early diagonal below the first cap cuts straight toward the flag past a root. |
| 25 Pendulum Passage | 4 | 3 | 3 | 3 | The brass weight swings through the long upright lane. The final gear guards the inside turn. Wait at the bottom bend. Send the ball north as the weight swings left, then pass above the teeth. |
| 26 Counterweight Lift | 4 | 4 | 4 | 4 | A brass platform travels between opposite banks. A ball that stops aboard travels with it. Turn north and roll onto the centre as it reaches the lower dock. Hold the ball at the upper dock, then putt onto land and turn right. |
| 27 Gearbox Switchyard | 4 | 3 | 3 | 3 | Three gears rotate in alternating directions around a diagonal cut. Skirt the left gear and take the high route, or graze the central teeth. The low path crosses a slow sand strip before the right gear. |
| 28 Brass Pinchpoint | 3 | 3 | 3 | 3 | The two gold wall strips are separate switches. Both must register on the same roll. Strike a firm, shallow diagonal up the corridor, bouncing left then right or the reverse. Once the lock opens, play up to the turn and finish east. |
| 29 Escapement Run | 4 | 4 | 4 | 4 | Two gates slide half a cycle apart. The crossing moves on its own beat. Pass the lower gate, wait on dry turf for the bridge, then choose a fresh opening at the upper gate. |
| 30 Clockmaker's Maze | 5 | 4 | 4 | 4 | Two rotating walls sweep the junctions between a pair of timed gates. Take the outer track and pause at each corner. A sharper diagonal from the first upright can catch the centre wall and skip the far gate. |
| 31 Silver Drift | 4 | 5 | 5 | 5 | Three dust lanes preserve speed. The middle stone can redirect a hard bank. Use the green corners as brakes. Take five short legs for safety or bank around the middle dogleg to save a putt. |
| 32 Crosswind Needle | 4 | 4 | 4 | 4 | Three patches reverse on different cycles. Arrows follow the wind. Wait for the first crosswind to help you turn right. Check the vertical gust separately before crossing to the far side. |
| 33 Lantern Orbit | 4 | 2 | 2 | 2 | Two lanterns circle the central void half a turn apart. Both can carry a resting ball. Roll softly onto the nearer light and ride around to the far green. The west bank offers a dry route through two bunkers. |
| 34 Glasscap Ascent | 4 | 5 | 5 | 5 | Three caps throw at different strengths and angles. Their chevrons mark the bias. Work left across the bottom, up, then east across dust. A cap chain can save a shot. Allow extra power to climb against the slopes. |
| 35 Eclipse Gate | 3 | 3 | 3 | 3 | Cyan means open. Amber warns of closure. The solid red bar blocks passage. Line up at the bend between the two stones. Launch as cyan begins and leave enough speed to clear the bar. |
| 36 Last Light | 5 | 5 | 5 | 5 | Silver Dust leads to the wind and moving bridges of Floating Passage. A rail switch and eclipse shutter protect Eclipse Crown. Use a light opening stroke to reach the wide eastern crossing, or cut through the narrow middle bridge. Read the wind, bank against either gold strip in the upper chute and finish while the crown is cyan. |
| **Tour** | **126** | **107** | **107** | **107** | **108 completed hole plays across three fresh campaigns** |

### Calibration

Rapier tests completed every hole at or below its own par, including four-putt lines on 31 and 34. Those two lines amplified small pointer differences after multiple deflections in early browser trials. The final browser runs used a fifth putt on each to take the safer corners. Two strokes saved by riding a lantern on 33 kept Moonlit Master at par. All 18 Expert holes have repeatable scorecards and ten have additional verified routes. Both the wide and narrow crossings on 36 lead to valid finishes.

## Implementation

- **Frozen Adventure.** The [course definitions](lib/thimble-greens/courses.ts) keep the original layout order and IDs. The existing three garden scenes, cover, recorded samples, player route, native game identifier and Rapier dependency are retained. The new holes reuse each garden palette, music and backdrop. [Canvas artwork](lib/thimble-greens/art.ts) adds root rings, flowerpots, cap chevrons, brass counterweights, orbital lights, highlighted bank strips and a crown over the final cup.
- **Aiming.** [CourseView](components/thimble-greens/CourseView.tsx) freezes the course clock while aiming. Adventure creates an isolated simulation and displays [dots and an endpoint](docs/thimble-greens/aim-390.jpg). Expert bypasses the prediction call, the predictor rejects an Expert course, and the renderer suppresses all guide geometry. The [short arrow](docs/thimble-greens/expert-aim-320.jpg) runs from 17 to 32 board units along the launch vector. The ring and meter measure power. Keyboard aim starts north. There is no target correction, bank preview, landing marker or guide toggle.
- **Ball and rails.** [Rapier 2D 0.21.0](lib/thimble-greens/physics.ts) advances a dynamic ball with continuous collision detection at 120 Hz. Its radius is eight board units and mass is 0.0459 kg. A 5-unit dead zone and 92-unit maximum pull give launch speed `475 × p × (0.94 + 0.06 × p)` for normalized power `p`. Rolling resistance, contact spin and dimple rotation continue to follow the surface and motion. A half-power roll travels about 42 units on sand, 90 on rough, 149 on green and 462 on dust. New spring caps can apply a directional impulse after contact.
- **Mechanisms.** [Geometry and timing](lib/thimble-greens/geometry.ts) use a shared phase for the visible shapes and physical bodies. The pendulum swings through ±1.05 radians. The two escapement gates are π radians apart. Wind varies by cosine and the arrows show its current direction and strength. The eclipse is open for half a cycle, with an amber warning over the last 0.8 radians. The bar lets an entering ball clear before closing. The lock on [28](docs/thimble-greens/hole-28-390.jpg) tracks separate left and right contacts within one putt. [36](docs/thimble-greens/hole-36-390.jpg) requires one marked bank and a subsequent open phase. Mechanism timing has no random input.
- **Moving lies.** A settled ball on the [lift](docs/thimble-greens/hole-26-1280.jpg) or [lantern](docs/thimble-greens/hole-33-320.jpg) retains its local offset while the deck travels. The playable centre stays at least 11 units inside the rim. A water miss restores the departure offset at the current phase. Ordinary bridges require a continuous crossing. An unsafe stop, a gate squeeze or a roll exceeding nine seconds recovers to the last safe lie. The Expert gate clearance guard was tightened after a stress case on 29.

## Save compatibility and achievements

[Progress handling](lib/thimble-greens/progress.ts) keeps `oeeco.thimble-greens.v1`, its `.backup` copy and version 1. Valid legacy scores remain in slots 1–18. The loader extends the array with 18 independent empty slots and keeps preferences, the original awards and any valid active lie. The next normal save writes the expanded format. A complete Adventure scorecard unlocks Expert even with three bronze medals. A missing finish keeps it locked. The picker and hole-start logic enforce the restriction.

The eight existing awards are First bloom, Ace in the hole, Off the rail, Through the looking glass, Dry shoes, Solar return, Under the stars and Gilded garden. The new bank locks cannot trigger Solar return. New awards depend on valid completed records.

| New award | Evidence required |
| --- | --- |
| Expert Course Complete | All 18 Expert holes finished |
| No Guide | All 18 finishes recorded with assistance off. This coincides with Expert Course Complete under the permanent rules. |
| Expert Gold | All three Master scorecards at 24 strokes or better |
| Grand Champion | Every Adventure and Expert hole completed |

A legal finish requires a sunk ball at the cup and a valid score. Each Expert best has a matching ID, score and unassisted flag. The loader rejects incomplete, mismatched or score-only Expert records and rechecks award eligibility. Browser migration tests loaded the Adventure portion of real results in the old format. They retained scores, eight awards and preferences, offered hole 19, kept all Expert results empty, then played a stroke on 36. A corrupted primary save recovered the exact lie, clock and score from backup at all three widths. Restart preserved earlier bests.

## Sound and preview

[Web Audio](lib/thimble-greens/audio.ts) retains the [eight recorded impacts and cup](public/assets/thimble-greens/putts.wav), four power bands, alternating takes and surface-sensitive rolling. See [source credits](public/assets/thimble-greens/CREDITS.txt) and [Rapier license](public/assets/thimble-greens/RAPIER-LICENSE.txt). The pendulum uses a falling tone, gears use short metallic ticks, the lift has a low motor and bell, and gates have a latch sound. Bridges use a soft wash, lanterns a paired chime and wind a filtered gust. The eclipse uses different opening, warning and closing tones. [Cue measurements](docs/thimble-greens/mechanisms.json) cover ten holes with music disabled, including a 2.2-second freeze while aiming.

The [new hover preview](public/assets/arcade/thimble-greens.mp4) contains real canvas captures from Brass Pinchpoint, Lantern Orbit and Dewdrop Lane. The silent H.264 file has 140 frames at 24 fps, 600 × 600 pixels, 5.833 seconds and 535,369 bytes. FFprobe confirmed the stream. The hover test confirmed playback. The previous [putting review clip](docs/thimble-greens/putting.mp4) remains a separate historical artifact.

## Verification and performance

| Check | Result |
| --- | --- |
| [Game tests](lib/thimble-greens/game.test.ts) | 74/74 passed, including all 36 holes, ten alternate routes, 6,480 seeded shots, deterministic replays, platform checkpoints, gate timing, spring contacts, penalties, retries, medal boundaries, improvement and invalid saves. No persistent trap appeared in this coverage. |
| Existing games | 96/96 passed. Prism Relay 35, UPDRAFT 29, Little Harbor 27, HOPSCAPE 5. |
| TypeScript and local build | Type check passed. Next.js 16.2.7 generated 118/118 pages with the isolated historical catalog fixture. Historical Latest, readiness and public quality checks passed. |
| [Player checks](docs/thimble-greens/checks.json) | 26/26 passed, including the nine-game local catalog, sitemap, redirect, fullscreen, actual hover MP4, metadata, reload, landscape keyboard input and existing native players. |
| Fresh campaigns | Chrome 158.0.8127.108 registered one local HTTP 204 start per run, 107 putt samples, 36 cup samples, all 12 awards, six Golds and zero captured HTTP or runtime errors in each. Reload preserved the full save. |
| [Controls and recovery](docs/thimble-greens/feel.json) | Mouse and touch cancellation, a second input during a roll, all four impact groups, focus loss, audio suspend/resume, zero paused frames in a 400 ms sample, legacy import, Expert keyboard, backup recovery and restart passed. |

### Frame timing

Each cell gives mean FPS and the 95th percentile frame interval in milliseconds. The [timing runner](scripts/check-thimble-feel.cjs) sampled consecutive canvas draws within each state. Expert samples use Last Light.

| Chrome viewport | Adventure aim | Adventure roll | Expert aim | Expert roll |
| --- | ---: | ---: | ---: | ---: |
| 1280 × 900 | 144 / 11.8 | 144.2 / 7.2 | 144 / 7.1 | 144 / 7.2 |
| 390 × 844 | 141.9 / 11.8 | 143.9 / 7.2 | 144 / 7.4 | 144 / 7.2 |
| 320 × 640 | 144.8 / 11.5 | 143.5 / 7.2 | 144 / 7.4 | 144 / 7.2 |

All measured means exceeded the 60 FPS target on the development host. The two smaller viewports used Chrome touch emulation at device scale 2. Physical Android performance, speaker output and touch ergonomics remain unverified. The campaigns used scripted inputs through the game UI. They demonstrate reachability and repeatability. Human difficulty and every possible collision sequence remain outside that evidence. Local storage validates consistency and offers recovery. A person with full write access to browser storage can still replace a complete save.

### Reproduction

Use Node with the repository dependencies, local Playwright and Chrome. Run `npm run test:thimble-greens` first to compile the course modules. With the offline development site on 127.0.0.1 port 3128, run `node scripts/verify-thimble-greens.cjs WIDTH` for 1280, 390 and 320. Follow with `node scripts/check-thimble-greens.cjs`, `node scripts/check-thimble-feel.cjs` and `node scripts/check-thimble-mechanisms.cjs`. Run `npm run test:historical-latest` for the local site fixture. The fixture supplies a synthetic catalog and separate loopback API.

## Git and release boundary

Branch `main` tracks `origin/main`. Both resolved to `016d2ad0ff8f0af9b4e38202729182b658bf7175` at inspection and delivery. Ahead 0, behind 0. The index is empty of changes. The starting worktree held 10 modified tracked paths and 1,212 untracked files. The previous local implementation was already present. No existing path was removed. `git diff --check` passed with line-ending notices.

The local work URL and development visibility remain in place. Production visibility registration for `thimble-greens` and release require separate authorization. No commit, push, Vercel deployment, production database change, Android package or Google Play publication was performed.

Final inventory includes 10 modified tracked paths and 1,254 untracked files. The lists below separate this assignment from the pre-existing worktree. They use the initial status and SHA-256 comparison for the existing modified and Thimble Greens files. Ignored build caches and temporary verification files are excluded.

### Exact output of `git status --short --branch`

```text
## main...origin/main
 M app/works/[id]/page.tsx
 M components/SiteFrame.tsx
 M components/arcade/GamePage.tsx
 M components/arcade/GamePlayer.tsx
 M docs/project/OEECO_DEVELOPMENT_LOG.md
 M lib/data.ts
 M lib/game-catalog.ts
 M lib/work-service.ts
 M package-lock.json
 M package.json
?? .tmp/
?? HOPSCAPE_COMPLETE_DELIVERY_REPORT.md
?? HOPSCAPE_PRODUCTION_RELEASE_REPORT.md
?? HOPSCAPE_VISUAL_POLISH_REPORT.md
?? LITTLE_HARBOR_PHASE1_REPORT.md
?? LITTLE_HARBOR_PHASE2_3_FINAL_REPORT.md
?? LITTLE_HARBOR_PRODUCTION_RELEASE_REPORT.md
?? OEECO_ADSENSE_PHASE2_PRODUCTION_REPORT.md
?? OEECO_CREATOR_MEMBERSHIP_FAILURE_REPORT.md
?? OEECO_DUAL_IDENTITY_V1_DELIVERY_AUDIT_REPORT.md
?? OEECO_DUAL_IDENTITY_V1_FINAL_CUTOVER_CHECKLIST.md
?? OEECO_DUAL_IDENTITY_V1_FINAL_CUTOVER_READINESS.md
?? OEECO_DUAL_IDENTITY_V1_FINAL_VALIDATION_REPORT.md
?? OEECO_GOOGLE_OAUTH_PHASE2_REPORT.md
?? PRISM_RELAY_PHASE1_REPORT.md
?? PRISM_RELAY_PHASE2_REPORT.md
?? PRISM_RELAY_PRODUCTION_RELEASE_REPORT.md
?? THIMBLE_GREENS_IMPLEMENTATION_REPORT.md
?? UPDRAFT_PHASE1_REPORT.md
?? UPDRAFT_PHASE2_REPORT.md
?? UPDRAFT_PRODUCTION_RELEASE_REPORT.md
?? app/preview/thimble-greens/
?? components/thimble-greens/
?? docs/hopscape-polish/
?? docs/hopscape-production/
?? docs/hopscape-release/
?? docs/hopscape/
?? docs/little-harbor-campaign/
?? docs/little-harbor-phase1/
?? docs/little-harbor-production/
?? docs/oeeco-project-handoff.md
?? docs/prism-relay-phase1/
?? docs/prism-relay-phase2/
?? docs/thimble-greens/
?? docs/updraft-phase1/
?? docs/updraft-phase2/
?? docs/updraft-production/
?? lib/thimble-greens/
?? public/assets/arcade/thimble-greens.mp4
?? public/assets/arcade/thimble-greens.webp
?? public/assets/thimble-greens/
?? scripts/apply-dual-identity-with-freeze.ps1
?? scripts/check-thimble-feel.cjs
?? scripts/check-thimble-greens.cjs
?? scripts/check-thimble-mechanisms.cjs
?? scripts/cutover-freeze.sql
?? scripts/cutover-thaw.sql
?? scripts/verify-thimble-greens.cjs
?? supabase/.temp/
```

### Existing files changed by this expansion (50)

```text
THIMBLE_GREENS_IMPLEMENTATION_REPORT.md
components/thimble-greens/CourseView.tsx
components/thimble-greens/ThimbleGreens.tsx
components/thimble-greens/ThimbleGreensWork.tsx
components/thimble-greens/greens.module.css
docs/project/OEECO_DEVELOPMENT_LOG.md
docs/thimble-greens/COURSE_GUIDE.md
docs/thimble-greens/aim-1280.jpg
docs/thimble-greens/aim-320.jpg
docs/thimble-greens/aim-390.jpg
docs/thimble-greens/campaign-1280.json
docs/thimble-greens/campaign-320.json
docs/thimble-greens/campaign-390.json
docs/thimble-greens/checks.json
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
docs/thimble-greens/home-1280.jpg
docs/thimble-greens/home-320.jpg
docs/thimble-greens/home-390.jpg
docs/thimble-greens/landscape-640.jpg
docs/thimble-greens/medal-12-1280.jpg
docs/thimble-greens/medal-12-320.jpg
docs/thimble-greens/medal-12-390.jpg
docs/thimble-greens/medal-18-1280.jpg
docs/thimble-greens/medal-18-320.jpg
docs/thimble-greens/medal-18-390.jpg
docs/thimble-greens/medal-6-320.jpg
docs/thimble-greens/medal-6-390.jpg
docs/thimble-greens/victory-1280.jpg
docs/thimble-greens/victory-320.jpg
docs/thimble-greens/victory-390.jpg
lib/data.ts
lib/thimble-greens/art.ts
lib/thimble-greens/audio.ts
lib/thimble-greens/courses.ts
lib/thimble-greens/game.test.ts
lib/thimble-greens/geometry.ts
lib/thimble-greens/physics.ts
lib/thimble-greens/progress.ts
public/assets/arcade/thimble-greens.mp4
scripts/check-thimble-feel.cjs
scripts/verify-thimble-greens.cjs
```

### New files added by this expansion (42)

```text
docs/thimble-greens/awards-1280.jpg
docs/thimble-greens/awards-320.jpg
docs/thimble-greens/awards-390.jpg
docs/thimble-greens/expert-aim-1280.jpg
docs/thimble-greens/expert-aim-320.jpg
docs/thimble-greens/expert-aim-390.jpg
docs/thimble-greens/expert-awards-1280.jpg
docs/thimble-greens/expert-awards-320.jpg
docs/thimble-greens/expert-awards-390.jpg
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
docs/thimble-greens/locked-1280.jpg
docs/thimble-greens/locked-320.jpg
docs/thimble-greens/locked-390.jpg
docs/thimble-greens/master-1280.jpg
docs/thimble-greens/master-320.jpg
docs/thimble-greens/master-390.jpg
docs/thimble-greens/mechanisms.json
docs/thimble-greens/medal-24-1280.jpg
docs/thimble-greens/medal-24-320.jpg
docs/thimble-greens/medal-24-390.jpg
docs/thimble-greens/medal-30-1280.jpg
docs/thimble-greens/medal-30-320.jpg
docs/thimble-greens/medal-30-390.jpg
docs/thimble-greens/medal-36-1280.jpg
docs/thimble-greens/medal-36-320.jpg
docs/thimble-greens/medal-36-390.jpg
lib/thimble-greens/expert-rounds.ts
scripts/check-thimble-mechanisms.cjs
```
