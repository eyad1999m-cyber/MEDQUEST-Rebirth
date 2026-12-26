# Changes
## Desk Rush playable preview
Added Game Arena entry, session setup, lecture question gates, rear-view runner, local audio, collectibles, results and temporary bundled character atlases.

## Desk Rush V0.2
Corrected pickup and HUD artwork. Added two avoidable normal obstacles per segment, randomized safe lanes, collectible trails and three-lane question gates. Added layout-independent keyboard controls and pointer swipes. Tested normal hits, shield consumption, gate answers, reward idempotence, heart cap, 1,000 generated layouts and browser play at 1366×768, 390×844 and 844×390.

## Focus Laboratory Phase 4 · Dynamic sample labels
Every stored tube carries a paper label built from its own record: sample ID, sample name or type (optional, "Unnamed Sample" when absent), subject, topic and duration, original creation time, status (Stored or In transfer) and page/shelf/slot location. The barcode is a valid Code 39 encoding of the sample ID. Hovering or focusing a tube enlarges its label in place; Sample details shows a full-size copy. Edit label changes the name, subject and topic and persists under the existing sample key. Moves update the location automatically. ID, duration and creation time are never edited. No storage keys, timer, centrifuge, cabinet logic or assets changed.

## Code splitting
Desk Rush and the Focus Laboratory now load as separate chunks. JavaScript loaded with the page shrinks from 505.7 kB to 434.1 kB (164.7 to 135.3 kB gzipped) and CSS from 47.2 kB to 25.2 kB. vite.config.ts puts every Lucide icon in an icons chunk that loads with the page, so each lazy feature depends only on files already loaded and Retry can recover after a full network drop. Bundled Desk Rush sheets moved to src/rush/bundled.ts so the sprite registry imports them statically, removing the ineffective dynamic import warning. LazyBoundary retries a failed chunk download twice automatically, using a cache-busting URL because browsers remember failed module loads, then shows Retry and Reload page in place of that feature while the rest of the app keeps working.

## Cloud sync Phase C0 · Supabase schema
Added the Supabase migration for profiles, Focus Lab samples, cabinet positions and import audits, with own-row RLS, no delete access and immutable study time. Added a rollback script, transactional RLS checks (tests/cloud-rls.mjs, skipped without SUPABASE_TEST_DB_URL), .env.example and ignore rules for local env files. Verified on local Postgres 16 with an auth stub: two students cannot read or change each other's rows, signed-out access is refused, rollback and re-apply work. No application code or storage behaviour changed. See docs/features/CLOUD_SYNC.md.

## Cloud sync Phases C1–C2 · Student accounts
Profile now hosts email and password accounts on the new medquest-rebirth Supabase project: sign in, create account, forgot password, set new password and sign out, with the session kept across reloads. supabase-js loads only on the Profile route; without VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY the app stays local-only. The build fails if a secret Supabase key reaches dist. Tested with mocked Auth in Chromium at 1280×720 and 390×844 (validation, wrong password, sign-up notice, reload, sign-out, reset). Focus Lab storage and all other features are unchanged; no progress syncs yet.

## Student card Phase P1 · Supabase schema
Migration 0002 adds the student ID card fields to profiles: a registration-order student number (identity column, shown as 00001), full name, male/female, academic year, university, specialization, and the character editor choices as JSON. Students can update only their card fields; the student number cannot be changed, including by `set student_no = default`. Added rollback and RLS checks, verified on local Postgres 16 including an existing profile being numbered, rollback and re-apply. Not applied to any Supabase project. No application code changed.

## Student card Phase P2 · Required sign-in
When Supabase is configured, MEDQUEST shows only the sign-in, create account and reset password form until the student is signed in; signing out returns to it. The Profile account panel now reads the same session. Sign out also ends the session on the device when the server cannot be reached. Local development without Supabase variables is unchanged. Checked in a production build with test variables: signed-out gate, signed-in app with Profile, sign-out back to the gate, and the create-account form on a phone screen.

## Student card Phase P3 · First card setup
After the first sign-in the student fills in the card fields (full name, male/female, academic year, optional university and specialization) before the app opens; they are saved to their profile and Profile opens next. A load failure shows Retry. Checked in a production build with a mocked database: load failure and retry, saved values (trimmed, empty optional fields stored as empty), and the app opening on Profile afterwards. Requires migration 0002.

## Student card Phase P4 · Student ID card on Profile
Merged the doctor editor (PR 10). Profile now opens on the student ID card from the owner's Standard design, with the student's own doctor as the portrait; clicking it opens the editor and Back returns to the card. Doctor choices save to the account as well as the browser, and the account copy is used on load. The drawing code moved into drawDoctor so the card and the editor share it. Checked in a production build with a mocked database on desktop and phone widths, including an editor change saved to the account.

## Student card Phase P5 · Study statistics
Profile shows Study statistics under the student card: total study hours, study days, longest session and average daily study from this browser's Focus Lab samples, plus total questions, correct answers and accuracy from a new answer log (`medquest.answers.v1`) that Desk Rush fills on every answered gate, counted from now on. Total lectures shows a dash until Book topics (PR 8) is merged. Tested in tests/stats.mjs and in a production build with sample data.

## Student card Phase P6 · Visual analytics
Profile adds Visual analytics: current and longest study streak, best study day, most productive hour, a this-week bar chart, a last-12-months bar chart and a GitHub-style study heatmap for the past year (shows the newest weeks first on narrow screens). A session counts on the day and hour it started. Plain SVG and CSS, no chart library; each bar and heatmap cell has a hover tooltip. Logic tested in tests/stats.mjs (streak across days, yesterday keeping a streak alive, late-night starts, empty history).

## Monster Battle · M1 art and M2 battle screen
Added Monster Battle under Gaming (#monster-battle, lazy chunk). The student, seen from behind with the pen, fights Staph Slime (3 HP) with 3 hearts by answering lecture questions: a right answer fires a pen bolt and hurts the monster, a wrong one makes it throw a pus blob and costs a heart. Answers are logged for Study Statistics. scripts/battle-art.py keys the owner's magenta art into webp sprite strips in public/battle (1.2 MB). vite.config.ts now loads src/rush/questions.ts with the icons chunk so Desk Rush and the battle share it without a new lazy dependency. Defeat log and Bestiary come in M3.

## Monster Battle · M3 Bestiary
Each win is counted per monster on this device (medquest.bestiary.v1). Profile shows a Bestiary under the study charts: an undefeated monster is a dark silhouette named "???", and wins earn Bronze (1), Silver (5) and Gold (15) medals with a progress bar to the next one. The win screen shows the new count and medal.

## Monster Battle · polish
Every sprite strip is decoded before the fight starts, and the attack sequence is shorter (about 0.9 s). The cave breathes slowly, glowing spores rise, the monster shakes and flashes when hit and the screen shakes red when the student is hurt (all off with reduced motion). Synthesized sounds (src/battle/sfx.ts, no audio files) play for the pen bolt, the monster's hit, its throw, the student's damage, win and loss, with a mute button saved in medquest.battle.muted.v1. Monster Battle left the sidebar and has a card under Desk Rush on Game Arena.

## Monster Battle · B1 result screen, B2 battle setup and helpers
The result screen shows Victory or Defeat, 1 to 3 stars, correct answers, accuracy, hearts left, medal progress, confetti on a win, and Fight again, Change battle and Back to Game Arena. Before a fight the student picks 1–100 questions and the lectures. The count picks the monster: Staph Slime up to 20, Phage Titan up to 40, Arrhythmia Wraith up to 60, Tubercle Knight up to 80, Cerebral Cyst Lord up to 100; monsters without art yet are locked in the setup and the Bestiary. The question count is the monster's HP (one hit per right answer) and the student always has 3 hearts; stars count the hearts kept. Four helpers (Hint, Remove two, Shield, Extra heart) work in the fight and are counted in medquest.items.v1; all start at 0 until the Shop can sell them.

## Rewards R1 · real XP and coins without farming
src/wallet.ts keeps XP, coins and the questions already answered right in medquest.rewards.v1. A question pays 10 XP only the first time it is answered right, and a battle win pays 5 coins per question solved for the first time in that fight, so replaying the same questions earns nothing. The result screen shows the reward. The header, Dashboard and Progression now show the wallet's XP and coins instead of demo numbers, with flat 4,000 XP levels until the level system is designed. The Dashboard sample question now pays 10 real XP.

## Rewards R2 · Monster Battle achievements and Double XP
src/battle/achievements.ts records battle wins of 5 or more questions (medquest.battle.record.v1): per monster, without helpers, without damage and with one damage at most. Each achievement has three stars (1/50/100 wins per monster, 1/10/25 for the others). Each star is claimed once on the Achievements page for 50 XP + 25 coins, 150 XP + 75 coins, then 400 XP + 200 coins and 30 minutes of Double XP, which doubles first-time question XP and shows in the header with the minutes left.

## Bomb Defusal · timed quiz
A third Game Arena card opens Bomb Defusal (#bomb-defusal, lazy chunk). The student picks a 2, 4 or 5 minute bomb and the lectures; questions come in random order. Every question has a 45 s fuse, a wrong answer burns 45 s off the bomb, and 3 right answers per minute (6, 12 or 15) defuse it. If a fuse or the bomb timer runs out it explodes with the owner's BOOM art. The countdown is drawn over the bomb's own LCD and blinks with ticking in the last 10 s. Rewards use the wallet: 10 XP per first-time right answer, 5 coins per fresh question when defused. Rules are in src/defuse/bomb.ts with tests/bomb.mjs. vite.config.ts also keeps src/battle/sfx.ts in the up-front chunk because both games use it.

## Bomb Defusal · realistic explosion
The boom now plays in stages: a white flash, a fireball, two shockwave rings, drifting smoke, flying debris and rising embers, with the screen shaking, before the BOOM art punches in. The result panel waits one second so the blast reads first. The boom sound is deeper, with a crack, a long low rumble and trailing debris noise. Reduced motion skips the animation.

## Faster images on return
src/keepImages.ts keeps a decoded copy of every image the app shows, plus the large CSS backgrounds, so pages paint at once when you come back instead of loading again.

## Revenge Mode
New Game Arena card, #revenge-mode. Every question answered wrong in Desk Rush, Monster Battle or Bomb Defusal is kept in medquest.revenge.v1 (recordAnswer now takes the question id); a later right answer anywhere takes it off. Pick lectures, then Review the answers (answer key marked plus the explanation) or Memory Fragments: 15 glass shards float around the owner's mirror frame and each right answer flies one into the memory picture. A wrong answer cracks and shakes the mirror and costs one of 3 hearts; losing the last heart shatters every placed shard in slow motion before "You lost". A restored memory counts toward the new "Memory restorer" achievement (1 / 10 / 25) and pays coins like the other modes. Shards are cut in code (src/revenge/revenge.ts, 3 rings of 3/5/7 cells) so they always fit; art keyed by scripts/revenge-art.py into public/revenge.

## Revenge Mode polish
The void now lives: drifting dust motes and slowly swaying light rays. Floating shards are see-through glass and burst into full colour as they lock into the picture. Losing breaks the mirror frame itself into ten wedges that fall away (the glass shatter strip plays only if shards were placed). Review marks the answer key with a green badge, border and glow.

## Revenge Mode sound and question cues
Revenge Mode has its own soundscape: a slow breathing drone with stray chimes under a long dark echo, as if in an empty hall, plus glass chimes when a shard locks in, a ringing crack on a wrong answer, a long shatter on losing and a rising chord on a restored memory. The echo and new sounds live in src/battle/sfx.ts (startAmbient). Review now underlines the words in each question that unlock the answer with a glowing gold line (cue per demo question in src/rush/questions.ts).

## Bomb Defusal sounds
A low pulsing drone and a quiet clock tick play under every round. A right answer snips the wire with a chime, a wrong one sounds a two-tone alarm with a thud (the 45 s penalty), each of the last 10 seconds gives a loud beep with a heartbeat thump, and defusing powers the bomb down before a short fanfare. The sound button silences everything.

## Volume settings
Settings now has Sound effects and Background music sliders (medquest.sound.v1, src/sound.ts). Every game uses them: battle, bomb and revenge sounds run through an effects bus and a music bus in src/battle/sfx.ts, and the Desk Rush / My Hospital AudioBus scales by the same values. Desk Rush's own sliders now change these shared settings.

## Monster battle music
Each monster has its own background music, described as data (tempo, root note, bass line, arpeggio, sound colour) in its fight.ts entry and played by startTheme in src/battle/sfx.ts through the music volume. Staph Slime gets a bubbly D minor cave groove with dripping slides and stray bubble pops; the four monsters without art already have themes (mechanical Phage, skipping-beat Wraith, marching Knight, fast heavy Cyst Lord). Music starts once the arena has loaded and fades out at the result.

## Desk Rush sound and shield
Desk Rush now has a background groove synced to the run (kick, hats, snare, bass and a pluck over Am-F-C-G) and richer layered effects: noise whooshes for jumps, slides and dodges, a heavier hit, a chime for right answers, coin sparkle, a power-on hum when the shield goes up and a glass crack with sparkles when it breaks. The shield is now an energy bubble: breathing glow, drifting hex lattice, two spinning arcs, a shine and a glowing ring on the floor (static with reduced motion). My Hospital uses the same sounds.

## Desk Rush pace
The runner is about 30% faster (base 0.125, top 0.17; the layout test now guarantees 1.5 s between obstacle rows at top boosted speed). Approaching a question gate is real slow motion: it starts earlier and slows the world to a tenth, while the screen edges darken and cool. Book stacks are no longer lane obstacles; books stay on the side shelves.

## Desk Rush: pick by lane
Setup has a new Answer style: Classic (stop and choose from four) or Pick by lane. In Pick by lane the question appears over the track once the gate comes into view, slow motion starts earlier, and each of the three lanes carries a glowing answer sign (the correct choice plus two random wrong ones, in random lanes). The lane you are in when you reach the gate is your answer; your current lane's sign is highlighted. Signs are drawn in code, no new art.

## Desk Rush: mixed gates
The Answer style option is gone. Each gate now picks at random between the classic stop-and-choose question and pick-by-lane, so both appear in one run.

## Your doctor in the games
Desk Rush and Monster Battle sprites now wear the skin tone and hair color picked in the Profile doctor editor. The sprites have no layers, so src/avatar/classify.ts finds skin and hair by color (warm red-brown masses are hair, bright peach is skin, unsure pixels follow their neighbors, small hair-colored patches such as shaded hands go to skin) and src/avatar/recolor.ts gradient-maps them once per sheet into a cached blob URL. Default colors skip the work. The full front doctor (hairstyle, facial hair, outfit) shows on the Monster Battle, Bomb Defusal and Desk Rush result screens. Hairstyles and outfits do not reach the in-game rear sprites yet: that needs back-view art.

## Sign-up screen
Password fields have a show/hide button, and a new password gets a strength bar (src/cloud/strength.ts, advice only). After sign-up a dialog says which address the confirmation link went to. The student card form shows example text for university and specialization.

## NOOR: Islamic study reminders
A small card on the first opening of the day and when a break starts, a skippable dialog before a study timer the student starts, a "how do you feel" strip on the Dashboard, and a Settings card to switch each one off or set how often they show. Words and sources are data in src/noor/content.ts; settings live on the device (medquest.noor.v1) and survive a progress reset. No XP, coins or records of skipping. Adds no requests and no database change.
