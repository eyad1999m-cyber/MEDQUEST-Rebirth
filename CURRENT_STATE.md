# Current state

`master` includes Focus Laboratory Phase 6 (persistent multi-shelf storage), merged from `feature/focus-laboratory-v1.1` at `4a0aaff`. Package version 0.1.0 describes the app. V0.2 refers to Desk Rush. Pushing to `master` does not deploy anything. The only hosted build is the Desk Rush V0.2 site described in [HANDOFF.md](HANDOFF.md). Deployment of the later pacing adjustment was never confirmed, and Focus Laboratory has not been published.

| Surface | Implemented | Data and boundaries |
| --- | --- | --- |
| Dashboard | Collapsible rail, mobile drawer, timer, player banner, lecture, AI shortcuts, patient preview, daily MCQ, activity, missions and optional unlocks | Fixed sample stats, seven-day patient care preview and three provisional Level 13 unlocks. The quiz persists locally. |
| Professor AI | Search, create, rename, archive, restore and delete chats, six modes, preferences, Markdown tables, source page previews, copy, cancel and retry | Session-only scripted tutor. Sample fixtures supply citations. Future active-learning actions open development dialogs. |
| Character Lab | Character and animation selection, PNG import, playback, frame stepping, integer scaling, anchors, offsets, guides and local registration | General slots accept user art. The Desk Rush set has bundled temporary rear-facing atlases for both doctors. Frame sizes are configurable, initially 256×256. |
| Desk Rush | Playable Arena entry with lecture setup, two doctors, countdown, speed, lane changes, effects, audio, pause, medical gates, explanations, results and mistake review | Authored demo lectures and shuffled answer placement. Difficulty changes deck ordering. Run rewards stay local to that session. |
| Focus Laboratory | Route `/#focus-lab`. Shared focus timer, centrifuge loading, braking and reveal, persistent sample cabinet, three selectable shelves per page, four-page minimum with dynamic overflow, labels, sample details and cross-page moves | Session records persist under their existing per-session IDs in localStorage. Cabinet positions use a separate per-sample page/shelf/slot key. XP and coins remain demo values. |
| Remaining navigation | Grouped links and development placeholders | Hospital management, production study tools, social pages, shop and account systems await future phases. |

## Runner mechanics

Two normal hazard rows precede each mandatory three-lane question gate. Each normal row blocks one or two lanes and leaves an open route. Coins, XP, hearts, boosts and shields appear in trails. Hits consume one shield or one of three lives. A heart restores one missing life. Each pickup and row resolves once.

In `src/rush/session.ts`, `trackRules` controls course spacing and velocity. Base speed is 0.095 segment units per second. Approaching a gate, simulation speed eases from full speed at depth 0.745 toward 24% at depth 0.86. The question freezes the world and accepts one answer. Real session duration includes reading time. Correct answers trigger a jump or slide according to the lane obstacle. Incorrect answers show the correct choice and explanation, reset the combo and cause impact. Finishing the selected questions with lives remaining leads to victory. Zero lives leads to defeat. Results show mistakes, accuracy, score, distance and run-only rewards.

The owner approved the existing scene and character movement. Future edits should preserve the indoor desk, three-lane perspective, rear-view doctor, blue lighting and illustrated props. Source and release history are in [CHANGELOG.md](CHANGELOG.md) and [PROGRESS.md](PROGRESS.md).
