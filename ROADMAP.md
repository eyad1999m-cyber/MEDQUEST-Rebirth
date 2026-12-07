# Review and future work

This is a handoff of working software. Items below describe dependencies and review decisions. They are not active implementation assignments.

| Stage | Owner decision or dependency | Acceptance evidence |
| --- | --- | --- |
| Desk Rush review | Approve pace, gate slow motion, reaction time, existing environment and both doctors | One full run on desktop and a physical phone, including a shielded hit and an untimed question. Confirm the tested commit matches the deployed revision. |
| Production character assets | Obtain individual approved transparent sheets for each animation and variant | Inspect actual alpha, frame count, consistent proportions and foot anchor in Character Lab. Check transitions in the runner. |
| Lecture-backed active learning | Agree on import formats, studied-source selection, citation shape and missing-evidence behavior | Every production MCQ and flashcard can be traced to its selected lecture and passage or page. |
| Live tutor | Approve provider, privacy policy, server-side credential handling, request cancellation and error behavior | Real responses honor mode and preferences, with source-grounded claims distinguished from external knowledge. |
| Persistence | Decide what should sync across accounts and devices. Evaluate Supabase as a future option. | Review schema, migrations, access controls, backup and recovery before moving local data. |
| Optional progression and hospital | Approve account rewards, unlocks, cosmetics and hospital mechanics independently | Session rewards cannot be collected twice and all core educational tools remain open. |

Additional arcade modes await Desk Rush approval. Light theme, Arabic interface localization, sustained-device performance and accessibility are separate review tracks.

## Approved, awaiting implementation

[Focus Laboratory V1](docs/features/FOCUS_LABORATORY.md) is approved for future Google Antigravity development. It will present the focus timer as an interactive centrifuge and store one labeled blood sample per completed study session. Implementation and integration of the owner's separately prepared artwork are pending.
