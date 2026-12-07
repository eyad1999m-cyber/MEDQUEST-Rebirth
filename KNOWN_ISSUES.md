# Known issues and limits

## Reproducible discrepancies

| Observation | How to verify | Impact |
| --- | --- | --- |
| The About this demo dialog says only the question response is saved. | Open it from the dashboard, then inspect the development Character Lab registry after a sheet import. | Accurate for dashboard data alone. The whole origin also retains lab assets in IndexedDB. |
| Lab loop settings and runner playback can differ. | Set Rear Run to non-looping in Character Lab, then inspect its run in Desk Rush. The renderer selects looping for Rear Run and Rear Idle by pose. | A saved clip-level loop toggle does not override the runner's state-specific playback policy. |
| The two root manifests can go stale after regenerating assets. | Read the final write loop in scripts/assets.py. It updates the files under assets/manifests. | Runtime data uses those generated files. Sync the root copies before committing asset updates. |

## Current limitations

- Desk Rush uses a small fixed lecture deck. Choosing more questions than the available material repeats questions. Applied-first changes ordering. Sample page numbers are illustrative.
- Character art has temporary poses and procedural transitions. Some frames reuse or mirror artwork. Visual review is still needed for a production asset pack.
- Tutor modes, preferences and sources are interactive UI with a scripted response service. Attachments keep filenames. Live inference, file parsing and retrieval are pending.
- Tutor state and runs reset on reload. Dashboard quiz and lab data are per origin. A Git clone does not transfer browser state.
- Full Arabic UI, RTL mirroring and light theme have not been validated. Arabic paragraphs inside the tutor are supported.
- Prior browser QA used Brave and desktop/mobile viewport emulation. Physical iOS/Android, Safari, long-session memory behavior and broad device performance remain unverified.
- The pipeline may report that the dynamic import of rush/assets from sprites/registry is also statically imported by Game.tsx. This bundling diagnostic does not prevent a successful build.

Reports of gameplay bugs should include source revision or hosted URL, doctor, lecture selection, viewport, input method, local sprite overrides and the action immediately before the issue.
