# Repository Guidelines

## Project Structure and Style

《探方》 is a desktop-first React, TypeScript, Vite, and WebGL archaeology simulator. Write in Simplified Chinese.

- `src/excavation/`, `src/lab/`, and `src/archive/` implement H690. Three.js and native WebGL share trench geometry.
- In `src/majiayao/`, `vessel.ts` defines eight sherds and their seams, `table.ts` handles fitting, and `journal.ts` replays actions.
- `src/dazuizi/` contains the F3 room, jar, and grain views. Each case keeps its manifest, assets, and credits in `public/cases/<case-id>/`.
- Use two-space indentation, PascalCase components, and camelCase functions and variables.

## Local Development

- `pnpm dev` starts Vite. `pnpm build` type-checks and builds `dist/`. `pnpm preview` serves the build.
- `pnpm test` runs colocated Vitest `*.test.ts` files. `pnpm test:e2e` runs Playwright in `tests/e2e/`. `pnpm check:case` checks attribution, photos, and manifests.

Reuse installed tools. For dependency or model downloads and environment changes, document versions, sources, absolute paths, impact, and rollback steps. Obtain explicit approval first.

## Evidence and Interaction

- **H690.** Preserve IDs, licenses, and verified pairs. Compare two excavated sherds on the 3D table and save proposed edge marks. Label unverified pairs and late entries (`补记`). Connect only findspots recorded before lifting. [Daxinzhuang-18K dataset](https://doi.org/10.5281/zenodo.21553799)
- **半山彩陶.** Base the vessel on four Met photographs of object `1992.165.9`. Label breaks, findspots, and depths as simulated. Both 3×4 maps open the selected findspot. Show all lifted pieces together, including joined groups. Drag to move, right-drag to turn, drag empty space to orbit, and scroll to zoom. Highlight matching edges and snap on release within the table.
- **F3.** Map the measured boundary, 15 finds, and five postholes across views. Label teaching vessels and translucent architecture. Verify vessel identities and species against sample records.
- Share meshes across field and study views. End brush strokes on pointer exit and resume on a new press. Keep deterministic rules across renderers and separate IndexedDB journals with localStorage fallback. Replay legacy actions and store group poses independently of the camera.

## Verification and Pull Requests

Use Source Han Serif SC headings, Source Han Sans SC text, and monospaced IDs. Use charcoal for H690’s side-lit cover, daylight in trenches, warm gray worktables with contact shadows, and ivory reports.

Maintain SDD scenarios in `specs/<case-id>/`. With browser MCP, test incomplete records, maps, joins, reloads, and restoration at 1366×768 and 1440×900, including disabled WebGL. Preserve touch controls.

Use imperative commits. PRs link an issue or scenario, list checks, and include screenshots for visual changes.
