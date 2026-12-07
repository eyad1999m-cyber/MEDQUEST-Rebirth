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
Detailed pixel art supersedes the proposed 2.5D direction for characters and interactive environments. Retain the modern dashboard. The supplied concept board is a visual reference only. All slots start empty. Concept crops and artificial upscaling are prohibited. Await individually approved full-detail PNG sheets. Never infer production grids or frame counts from the board. Use individual transparent sheets, integer positions and nearest-neighbor rendering.

