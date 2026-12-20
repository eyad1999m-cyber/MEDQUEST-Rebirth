# MEDQUEST development
Use Node 24 and pnpm. Run `pnpm install --frozen-lockfile`, then `pnpm dev`. Run `pnpm build` for strict type checking and bundling, and `node --test tests/*.mjs` for the committed suites.
Keep code and documentation in English. Communicate with the owner in Egyptian Arabic.
Read [CURRENT_STATE.md](CURRENT_STATE.md) for what `master` contains, and [AGENTS.md](AGENTS.md) for working rules. [PROJECT_SPEC.md](PROJECT_SPEC.md) and [HANDOFF.md](HANDOFF.md) hold design notes and phase history.
`master` currently includes Focus Laboratory Phase 6. Work one owner-approved phase at a time and stop for review before starting the next one.
Never edit the legacy projects (MEDQUEST, MEDQUEST-v1-).
Use the `caveman` skill (`.claude/skills/caveman`) for chat replies to save tokens: short answers, every technical fact kept, still in Egyptian Arabic. Code, docs and commits stay in normal English.
