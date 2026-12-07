# Product and architecture

MEDQUEST combines personalized medical tutoring, active study from lecture sources and optional RPG progression. Education takes priority. The owner approved the modern dashboard first, used a competing layout to refine density, then approved detailed pixel art for characters and interactive game environments. Desk Rush is the first playable mode.

| Location | Responsibility |
| --- | --- |
| `index.html`, `src/main.tsx`, `src/navigation.ts` | Vite entry, React shell, hash routing, persistent top bar, drawer and development-only lab entry. Tutor stays mounted across page navigation. |
| `src/Dashboard.tsx`, `Progression.tsx`, `scene.tsx` under src | Profile, lecture and patient cards, activity, example unlocks, background registry and portrait slots. |
| `src/demo.ts`, `src/ui.tsx` | Local demo state, wall-clock focus timer and shared UI. |
| `src/tutor/` | Sample passages, thread management, abortable service interface, preferences, composer, Markdown, citations and inline quiz. |
| `src/sprites/`, `src/lab/` | Frame geometry, playback, variant keys, IndexedDB, runner contracts and developer inspection tools. |
| `src/rush/Game.tsx` | Setup, modal game UI, input, HUD, feedback, results and animation-loop lifecycle. |
| `src/rush/session.ts`, `questions.ts` | Simulation, collisions, transitions, scoring and lecture deck provider. |
| `src/rush/render.ts`, `audio.ts`, `assets.ts` | Canvas scene projection, procedural Web Audio, art preloading and local overrides. |
| `assets/source/`, `assets/processed/`, `assets/manifests/` | Source boards and generated artwork, runtime PNGs, extraction and animation metadata. |
| `public/`, `scripts/assets.py` | Dashboard WebP illustrations and offline asset processing respectively. |

## State ownership

The fixed dashboard question saves one response under localStorage key `medquest.demo.valve.v1`. The display derives XP from the answer. Storage events synchronize tabs. Timer state survives navigation and resets on reload. Focus and break default to 90 and 20 minutes and stop at phase boundaries.

Tutor chats, drafts, preferences, selected sources and quiz answers are session memory. Attachments retain names and categories only. The demo service receives prompts, history, mode, preferences, sources and an abort signal. Responses are scripted. The sample illustrates Egyptian Arabic explanations, English terminology, page references and clinical correlation.

Character Lab stores PNG bytes and calibration in IndexedDB database `medquest-character-lab`. A slot includes animation set, gender, skin, outfit and state. The runner preloads local registered clips before falling back to bundled clips. Browser data is origin-specific. Keep original files when moving devices.

Desk Rush owns its score, combo, coins and XP in memory for one run. Dashboard account values and game rewards remain separate.

## Supabase status

There is no Supabase SDK, client initialization, authentication, schema, SQL migration, RLS policy, CLI configuration or Edge Function in this repository. The app reads no Supabase configuration. There is also no live OpenAI integration. A future backend requires a separately approved design.
