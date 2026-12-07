# Interface foundations
src/tokens.css defines semantic surfaces, text, spacing, radius and typography. Manrope is bundled locally. Cyan highlights learning, violet identifies AI, blue tracks XP, gold denotes currency and emerald marks recovery. The legacy purple palette and bright progress bars inform the darker navy redesign.
Use ui.tsx for native progress, currency, XP, actions, dialog, empty and loading states. Use shared article, badge and button styles. Navigation uses Lucide icons and native title tooltips. The shield mark is custom SVG. Generated WebP illustrations are decorative and both portraits are provisional.
The rail becomes a drawer at 900px and the dashboard stacks at 740px. Logical spacing supports future RTL. Before localization, mirror directional icons, hero shading and active edges, translate copy and test Arabic typography. Light mode needs surface overrides and review of fixed illustration colors.

## Phase 1 dashboard refinement
dashboard.css arranges paired rows on a 12-column desktop grid. Profile and lecture share the first row. Professor AI spans eight columns with four action tiles alongside patient care. Activity and the question precede optional progression. Tablet and phone grids follow DOM order. The supplied Claude screenshot informed grouping only.

scene.tsx owns the background registry with desktop and mobile focal points. A future entitlement layer can supply a validated registry key to bannerStyle. DoctorFrame accepts a renderer inside a square stage with the badge outside. PatientScene accepts a wide bed renderer, reaction overlay and optional live message. Supply accessible fallback text and respect reduced motion when implementing animation. Without renderers both components retain their original portraits.

## Professor AI
TutorAvatar accepts a future character renderer and defaults to the existing brain artwork. History and sources share a single optional panel position, left and right respectively. Below 1160px the panel replaces the reading pane until closed. The transcript scrolls independently. GFM tables and fenced code allow local overflow. Raw HTML and embedded images are disabled. Arabic paragraphs and drafts use automatic direction.

## Approved character direction
Detailed pixel art supersedes the proposed 2.5D direction for characters and interactive environments. Retain the modern dashboard. The supplied concept board is a visual reference only. General slots accept individual assets. Desk Rush includes temporary rear-facing atlases for both doctors. Imported clips override the matching bundled slot. Use the concept boards to guide identity and proportions. Final production characters require approved individual sheets. Never infer production grids or frame counts from the board. Use individual transparent sheets, integer positions and nearest-neighbor rendering.



## Desk Rush and Character Lab
Use the indoor medical study desk as the reference. Keep a stable rear camera, three lanes, warm wooden surfaces, cool cyan lighting and independently placed medical props. Normal obstacles use physical desk items. Question gates carry a question marker across the lanes. Use clean transparent collectible art in the scene and HUD. Preserve the distinction between red hearts, gold coins, cyan XP, the blue shield and the speed pickup. The fast run eases into slow motion before each untimed medical question.

Character Lab uses nearest-neighbor rendering, a visible ground anchor and integer zoom where practical. Start imports at 256 × 256 pixels per cell and keep the original sheet resolution. Adjust frame offsets in source pixels. Check the feet against the guide during stepping and playback. Preserve the approved character size and viewpoint in Desk Rush. Keep effects restrained under reduced motion.

## Tokens and interaction
Use src/tokens.css for palette, radius, spacing and font tokens. The dashboard background is #080f20, panel is #111d34, cyan is #38dfef, violet is #bb9aff and gold is #ffcf5e. Keep medical text readable against these surfaces. Reuse UI primitives before adding another card treatment. Test keyboard focus, dialog dismissal, compact HUD and touch targets in portrait and landscape. Use direction-aware text in the tutor and keep medical terminology legible in mixed Arabic and English.
