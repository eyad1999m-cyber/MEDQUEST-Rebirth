# Changes
## Desk Rush playable preview
Added Game Arena entry, session setup, lecture question gates, rear-view runner, local audio, collectibles, results and temporary bundled character atlases.

## Desk Rush V0.2
Corrected pickup and HUD artwork. Added two avoidable normal obstacles per segment, randomized safe lanes, collectible trails and three-lane question gates. Added layout-independent keyboard controls and pointer swipes. Tested normal hits, shield consumption, gate answers, reward idempotence, heart cap, 1,000 generated layouts and browser play at 1366×768, 390×844 and 844×390.

## Code splitting
Desk Rush and the Focus Laboratory now load as separate chunks, reducing the main bundle from 501 kB to 431 kB. Bundled Desk Rush sheets moved to src/rush/bundled.ts so the sprite registry imports them statically, removing the ineffective dynamic import warning.
