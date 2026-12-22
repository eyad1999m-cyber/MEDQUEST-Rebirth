# MEDQUEST Rebirth

A medical study prototype with an illustrated dashboard, a scripted medical tutor and Desk Rush, a three-lane runner that asks questions from the student's own question books.

## Run locally

Use Node.js 24 and pnpm. This handoff was also checked with Node.js 26 and pnpm 11.25. From a GitHub account with access to the private repository:

```sh
git clone --branch master https://github.com/eyad1999m-cyber/MEDQUEST-Rebirth.git
cd MEDQUEST-Rebirth
pnpm install --frozen-lockfile
pnpm dev
```

Open the Local URL printed by Vite. No environment file, API key or database is required.

| Destination | Path |
| --- | --- |
| Dashboard | `/#dashboard` |
| Professor AI | `/#professor-ai` |
| Game Arena | `/#game-arena` |
| Start Desk Rush | `/?play=desk-rush` |
| Character Lab, development only | `/character-lab` |
| Runner developer controls, development only | `/?rushDev#game-arena` |

## Checks and build

```sh
node tests/sprites.mjs
node tests/rush-v02.mjs
pnpm build
pnpm preview
```

The tests use Node's native TypeScript stripping. The build runs strict TypeScript checking and Vite bundling. Preview serves the built `dist/` locally.

## Dependencies

React 19 and React DOM render the UI. Lucide supplies icons, Manrope supplies local fonts, and react-markdown with remark-gfm renders tutor replies. Development tools include Vite 8, TypeScript 5, React types, Prettier and Playwright. See [package.json](package.json) for ranges and [pnpm-lock.yaml](pnpm-lock.yaml) for resolved versions. Python with Pillow and NumPy is needed only for asset regeneration.

Start with [AGENTS.md](AGENTS.md) and [HANDOFF.md](HANDOFF.md) in Google Antigravity.
