# Focus Laboratory V1

**Status: Implemented and browser-tested.**

Turn a focus session into a visual laboratory simulation. Replace the traditional timer appearance with an interactive centrifuge while preserving the dashboard layout, the global timer across navigation and a readable time remaining.

## Session flow

1. Select a subject, topic and study duration. Start creates a stable session ID and fixes these selections for the run.
2. Animate the lid closing and the rotor spinning. Drive simulated blood separation from active elapsed time divided by the selected duration. Use the existing timer state as the single clock.
3. Pause freezes elapsed time and separation and lets the rotor wind down. Resume continues the same session. Stop ends it early without creating a sample or awarding completion credit.
4. At full duration, stop the rotor, open the lid and store exactly one completed sample. Break time does not count toward a sample.

## Sample record and credit

Persist a completed record keyed by session ID. Build its visible label from the saved subject, topic, study duration, completion date and unique ID. For example: **Cardiology · Cardiac Cycle · 90 min · 7 Dec 2026 · FL-0142**. Labels must remain stable when the next session's selections change.

Phase 4 renders this data as a paper label on every stored tube and in Sample details. A label shows the sample ID, the optional sample name or type ("Unnamed Sample" when absent), subject, topic and duration, the original creation timestamp in a fixed `7 Dec 2026, 14:32` format, status (Stored or In transfer) and the page/shelf/slot location. Edit label may change the name, subject and topic only; ID, duration and creation time are fixed, and location changes only through Move.

Count distinct completed samples toward achievements at **1, 100 and 500**. Each milestone unlocks once. When XP, Coins and Focused Care integrations become available, use the session ID as the idempotency key for each integration. Record successful credit separately so retrying a failed integration cannot duplicate another reward. Completion and sample storage must work independently of those services. Reward amounts remain undecided.

## Presentation and scope

The implementation uses optimized WebP derivatives of the supplied laboratory background, centrifuge layers, tube and samples in public/focus/ (built from the pixel art sources by scripts/focus-art.py; the desk is its own layer in front of the room). Use CSS for controls and lid transitions, and Canvas 2D where useful for rotor motion and progressive separation. Rive is optional. Provide keyboard-accessible controls and a reduced-motion view showing time and separation progress without continuous spinning.

Keep V1 limited to the centrifuge, sessions, sample records and three milestones. Equipment upgrades and additional currencies are out of scope.

## Acceptance checks for implementation

- Navigate away and return while running or paused. Remaining time, separation and controls must agree.
- Pause halfway, wait, then resume. The paused interval must not advance the sample.
- Stop early, then complete a new session. Only the completed session appears in stored samples.
- Replay completion after a reload or retry. Verify the same sample, reward credits and milestone count remain unchanged.

