# MEDQUEST Rebirth 0.1.0
Phase 1 delivers a standalone React, TypeScript and Vite dashboard. Learning takes priority. Future questions must use the student's selected lecture sources. Only optional gameplay, upgrades and cosmetics may depend on level.

Hash routes share a persistent shell. The focus clock uses a wall-clock deadline, pauses at the next phase after 90 or 20 minutes, and resets on mode change or reload.
The fixed anatomy question stores one answer per browser origin under medquest.demo.valve.v1. XP is derived from that answer and never accumulates. Clearing storage resets the example. Blocked storage limits persistence to the current session. No daily rotation or real economy exists.
Patient recovery illustrates day four of seven. All profile values, rewards, boosters, thresholds and unlocks are examples pending approval.

## Optional unlock preview
Pulse Rush, the Cardiology hospital department and Midnight Scrubs illustrate the same provisional Level 13 requirement. Each meter uses the existing account XP and shared demo threshold. No purchases, entitlements, department logic or education gates exist. Weekly focus and mission progress share the same seven daily samples. Dashboard tutor actions now open Professor AI.


## Phase 02.1
Professor AI is open to every level. All tutor state lives in React memory and resets on reload. Only dashboard quiz storage persists. No patient data should be entered. Attachments retain names and categories only. No file contents are read or transmitted.

src/tutor/useChats manages turns and cancellation. service.ts defines a provider-independent request and abortable reply contract. The adapter returns fixed text only. Modes and preferences travel with requests but do not personalize the script. The example and Quiz me require the sample lecture. Heart Sounds is marked external when its notes are deselected. Existing citations describe the sources used at response time. Regeneration uses the current selection and preserves quiz feedback. Other learning actions preview future integrations.

Sample pages are authored fixtures with illustrative pagination. Background reading for the cardiac example is [CV Physiology](https://cvphysiology.com/heart-disease/hd002b). Future integrations must validate source and page provenance for every generated MCQ and flashcard, separate external explanations, and keep credentials server-side. Educational simulations are never clinical guidance.

## Character Lab
Run pnpm dev and visit /character-lab in a separate tab. The Vite DEV guard excludes the lab and reference from production. Select character and state, then import a static PNG up to 16 MiB and 16 megapixels. Specify cell width and height (1–2048 px) and frame count (1–256). Cells tile exactly in row-major order without gutters. Trailing cells may be unused. Import replaces only the selected slot. IndexedDB retains original PNG bytes, frame layout, anchor, offsets, speed and loop per origin. Wait for Saved locally before reloading. Clearing browser storage removes registrations. Keep original files. Scale, selection and guides are temporary. The catalog loads first and preload decodes the selected PNG before playback. Default cells are 256 × 256. Keys include the animation set to isolate both Victory clips.

src/sprites/engine.ts is independent of React and game rules. Keys include character, skin, outfit and animation. Playback consumes elapsed milliseconds. Clip anchors default to bottom center. Frame offsets are signed source pixels. Pass the same world origin to paint across clips. Preview centers the cell and shows the anchor in gold. Drag to pan or double-click to center. Scale snaps to whole physical pixels on high-density screens. Thumbnail previews fit their cells. Run node tests/sprites.mjs on Node 24.


## Desk Rush — future mode only
Approved references are MedQuest Doctor Animation Pack-2.png and MEDQUEST Pixel Art Animation Pack-1.png. Preserve the doctor identity, rear third-person camera, converging three-lane perspective, detailed pixel art, medical study setting and lighting. Titles and labels inside the boards do not define gameplay or production grids. No thumbnail crops, placeholder characters or artificial resolution increases. Use individually supplied transparent sheets, matching canvas size and foot anchor across states. Keep airborne displacement relative to the same ground point.

src/sprites/deskRush.ts defines contracts only. Start with three lives. Rear Idle leads to automatic Rear Run. Freeze movement and obstacle timing before contact. Present a medical MCQ grounded exclusively in selected, studied lectures. Validate every citation and answer against the selected passages before presentation. Absent valid content, remain paused without penalty. Never ask the player which movement to perform.

Resolve each obstacle once. Correct answers automatically trigger Rear Jump over low obstacles, Rear Slide under high ones, or Rear Dodge Left or Rear Dodge Right into a safe adjacent lane. Resume Rear Run after clearance. Incorrect answers trigger Rear Hit and Rear Fall, subtract one life and show a source-linked explanation. After review, use Rear Get Up and resume if lives remain. End at zero lives. Victory marks successful completion.

Reserve combo, shields, collectibles, XP, coins, difficulty and equipped skin/outfit fields. Effects, rewards and balancing require approval. No simulation, question provider, game UI or production animations are implemented. Learning access always remains independent of level.
Desk Rush playable preview and asset preparation are documented in DESK_RUSH_SPEC.md and ASSET_PROCESSING_REPORT.md.
