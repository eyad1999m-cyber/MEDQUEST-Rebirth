# Google Antigravity handoff

Open the repository root as the workspace and work from `master`, which includes Focus Laboratory Phase 6. See [CURRENT_STATE.md](CURRENT_STATE.md) for what it contains. The sections below are a history of checkpoints, oldest first. The Desk Rush V0.2 checkpoint is `bee464b`; the faster run and question-gate slow motion followed in `3ede0bd`.

## First session

1. Clone the private repository and follow the install and test commands in [README.md](README.md). GitHub authentication is needed for the clone. Application startup needs no credentials.
2. Confirm `git remote get-url origin` points to `https://github.com/eyad1999m-cyber/MEDQUEST-Rebirth.git` and inspect `git status -sb`. A normal clone restores code and game art. Local tutor sessions, quiz answers and imported character sheets belong to the previous browser.
3. Read [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) for architecture, [CURRENT_STATE.md](CURRENT_STATE.md) for behavior and [KNOWN_ISSUES.md](KNOWN_ISSUES.md) before triage. [ROADMAP.md](ROADMAP.md) separates review work from future systems.
4. Follow the smoke test below on a disposable browser profile. The dashboard quiz allows one attempt per origin.

| Area | Smoke test |
| --- | --- |
| Shell | Start the focus timer, visit Professor AI, return and confirm time advanced. Pause and reset. Answer the daily question, reload and verify the recorded result and XP. |
| Tutor | With no book saved, confirm the reader shows "No book open". Open a PDF, select words and press Explain. Create a thread and attach a filename. |
| Character Lab | In development, inspect both doctors in the Desk Rush set. Step through Rear Run. Import a disposable uniform transparent PNG into a test slot, edit its anchor, reload and verify the saved clip. |
| Desk Rush | With no question book, confirm the game asks for one. Upload a question book in the Library, then select lectures. Start, change lane with A/D and arrows, then pause. On touch, swipe and use the buttons. Confirm normal hits consume a shield or heart. At a question, check the slow approach, unlimited reading, disabled steering, action, explanation and results. |
| Responsive layout | Check desktop at 1920×1080 and 1366×768, tablet at 768×1024 and phone in portrait and landscape. Inspect the game HUD and answer targets with the keyboard and touch. |

## Build and deploy

Run `pnpm build` and serve the contents of `dist/` at the origin root, including its hashed assets. The current app uses root-relative image URLs. A static HTTPS host is sufficient. Configure an index.html fallback if direct navigation to `/desk-rush` is required. Hash routes and `/?play=desk-rush` work from the root document. `pnpm preview` is for local build verification. Character Lab and runner developer controls are gated by Vite's development flag.

The existing owner-private [Desk Rush site](https://medquest-desk-rush-play-7b83.recentchipmunk5.chatgpt.site/?play=desk-rush) was published through ChatGPT Sites using a separate staging checkout. Its root entry was configured to open Desk Rush. GitHub master uses the dashboard as its default. Pushing to this GitHub repository does not trigger a deployment. No hosting credentials or deployment workflow are tracked here. To update that site, the owner needs Sites publishing access, a build from the intended revision, and a verified deployment result. For another host, publish the same static build and test a direct game link.

## Asset maintenance

Use `python scripts/assets.py` from the root with Pillow and NumPy installed when deliberately rebuilding assets. Inspect generated PNGs at native resolution and on a contrasting background. The runtime consumes manifests in `assets/manifests/`. Review and sync the two root manifest copies if output changes. Keep source boards intact. Consult [ASSET_PROCESSING_REPORT.md](ASSET_PROCESSING_REPORT.md) for temporary artwork provenance.

The ignored `.qa/` directory on the original machine held screenshots, ad hoc browser scripts, a backup bundle and Sites staging. A clean clone needs none of these to run the app. Playwright is a development dependency. There is no committed end-to-end test command.

## Focus Laboratory V1
Open Focus Lab in the global header. Current sessions are memory-only, consistent with the original timer. Completed samples persist under one localStorage key per session ID. Milestones are derived from distinct records. Account XP, coins and focused care remain demo values with no supported credit API. No credits are issued. If storage fails, retry saving before closing the tab.
Run node tests/focus.mjs in addition to the existing suites. Browser checks used clock advancement in Brave at 1366x768 and 390x844 for pause/resume, navigation, break expiry, stop, sample persistence and the first achievement. The 100 and 500 thresholds were checked using synthetic records.

## Focus Laboratory V1.1 review branch
Use /#focus-lab with pnpm dev. The mounted header owns the shared clock and renders the laboratory into its route. Session records retain the V1 storage format. Header break controls, machine controls, two rotor tubes, progressive separation, a six-slot paged cabinet and milestone counts are present. Samples persist before the visual transfer. Local browser preview was checked at 1366 and 390 CSS pixels. Animation choreography and supplied layer alignment await owner visual review. No merge or hosted deployment requested by this checkpoint.

## Focus Laboratory V1.3 machine review
The trimmed 580 × 494 body already includes the LCD bezel, indicator lights and all three keys. Register overlays against the body in src/focus/calibration.ts. The runtime masks only the painted numbers and drives RPM from simulated rotor speed. Use a single hinged cover and project the rotating wheel into the fixed elliptical well. The supplied PNG audit and runtime WebP audit are in docs/features. The original background returned PermissionError. Its runtime copy was readable.

## Precision animation checkpoint
FocusLaboratory owns the visual stages and reads the existing useTimer clock. The projected rotor and two opposite slot anchors use the same angle. The body, glass and LCD stay outside the rotating layer. Sample persistence precedes braking and reveal. The local review recording is .qa/focus-lab-phase2.mp4. Cabinet changes, break settings and label work await separate approval.

## Phase 3.6 final checkpoint

Branch `feature/focus-laboratory-v1.1` contains the approved Physical Sample Cabinet implementation and manual storage controls. Sample records retain their existing storage prefix. Legacy records are migrated to unique cabinet slots on read, while slot moves persist under `medquest.focus.position.v1.<sample-id>`. The cabinet has six visible slots per page, clickable empty slots, automatic first-free placement, cross-page move support, and a completed transfer animation. The glass door remains the interaction gate for stored samples. Use `node .qa/phase35-check.mjs` and `node .qa/phase35b-check.mjs` with isolated browser storage for focused browser regression checks, then run `node --test tests/*.mjs` and `npm run build`. The final local preview is `http://127.0.0.1:5191/#focus-lab`. The Phase 3 checkpoint was pushed to GitHub without merging into master. Phase 4 label work was later implemented; see below.

## Phase 6 persistent shelf checkpoint

This checkpoint is merged into `master`. Sample records retain `medquest.focus.sample.v1.<session-id>` as the source of truth; each record's cabinet location is stored separately as `v2:<page>:<shelf>:<slot>` under its existing position key. Legacy numeric locations migrate on read. Each page has three independently selectable shelves with six slots each. Pages 1–4 are always available, and additional pages appear when existing or future samples need them, so the cabinet does not strand records after 72 slots. Empty-slot selection, Add Sample, sample details, cross-shelf and cross-page moves, and directional depth transitions are in the Focus Laboratory component. Navigation and animation do not delete or recreate sample records.

Verification for this checkpoint: `node --test tests/*.mjs` passed all three suites; `npm run build` passed with the existing chunk-size and ineffective dynamic-import warnings. An isolated Brave run at 1440×1000 and simulated 390×844 verified all three shelves, Pages 1–4 forward and reverse navigation, empty-slot selection without creating a sample, unique sample IDs and positions, details, within-page and cross-page moves, refresh persistence, and no horizontal overflow. The browser run used disposable context storage. Start the preview with `npm run dev` and open `/#focus-lab`. Re-run the committed suites and production build before further changes. No timer, centrifuge, or saved study-session model changes were made for Phase 6.

## Phase 4 dynamic label checkpoint

Each stored tube renders a paper label from its sample record through `sampleLabel()` in `src/focus/samples.ts`. The optional `name` field is the only addition to the record; `updateSample()` rewrites name, subject and topic under the same `medquest.focus.sample.v1.<id>` key and preserves ID, minutes and `completedAt`. `storeSample()` still never overwrites, so completion replays cannot revert an edit. Location comes from the separate position key, so Move updates it. The label barcode is a valid Code 39 encoding of the full sample ID (`code39()` in `samples.ts`, start/stop `*`, 10-module quiet zones); it is omitted for legacy IDs with characters Code 39 cannot carry. The shelf copy is too small to scan; the Sample details copy is the full-size one. `public/focus/label.webp` is unused; it needs matting before it could be used. Run `node --test tests/*.mjs` and `pnpm build` before further changes.
