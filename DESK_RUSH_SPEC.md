# Desk Rush
Launch from Game Arena or open /?play=desk-rush. Select demo lectures, question count, difficulty and doctor. Prepare the run and start the countdown. Move with A/D, arrows, swipes or the two lane buttons. Escape pauses. Every obstacle opens an untimed medical question.

The session state machine owns movement, collision resolution, shields, three lives, feedback and results. Sound and scene rendering follow simulation time. Answers are accepted once per gate. Rewards belong to the current run. The question provider accepts selected lecture IDs and uses a small authored deck with repeat sampling. Production integration requires a validated lecture bank. Developer controls are available in development using /?rushDev#game-arena.

Both doctors have a temporary rear-facing atlas. Locally registered Desk Rush sheets override bundled poses. Character Lab saves adjustments in IndexedDB. Results include the correct choices and explanations for mistakes.

## V0.2
Each segment spawns two normal rows with one or two blocked lanes. Collectible trails point into an open lane. The final Question Gate fills all three lanes at a common depth. Normal impacts resolve once per row. Each gate records one lecture answer and uses the obstacle in the occupied lane to select jump or slide. Question time is unlimited. The default maximum boosted speed leaves over two seconds between consecutive normal rows. Tune speed, spacing and gate depth with trackRules in session.ts.

Physical KeyA/KeyD and arrow keys work during gameplay. Escape toggles pause. Horizontal pointer swipes and the arrow buttons steer. Vertical drags, repeated keydowns and answer taps do not steer. Coin flights target the active HUD counter. XP uses the supplied cyan ring effect. The shield bubble disappears on the first protected impact and its sprite splits during the break effect.
