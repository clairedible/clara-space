# Project memory

## Product intent & audience

- Monorepo with multiple packages: web, desktop, and mobile.
- Deployment pipeline installs dependencies with **npm** (not Bun), including `npm ci`.
- Features in progress: Settings panel (gear icon in header) with show/hide toggles for tabs: College, Board, Week, Monthly, Links — tested and retained.

## Brand personality & voice

- (Not yet established.)

## Visual design & UX direction

- Header gear icon opens a settings panel with per-tab show/hide toggles; tab visibility is persistent and tested.

## Decisions, constraints & rationale

- **Builds no longer depend on the turbo binary.** Deployment shells executed the native turbo binary as a shell script (`"foo(" must be followed by )` error), caused by the binary losing its execute permission / being misinterpreted in the deployment environment. Build now runs each package's build directly via npm workspaces (web and desktop individually) with equivalent results; verified via exact deployment-path simulation (`npm ci` clean install then build).
- **npm-only dependency declarations:** `workspace:*` protocol is not supported by npm installs in the pipeline; use npm-compatible specifiers (e.g. `*`). Rationale: deployment failed `command not found: turbo` because npm rejected `workspace:*`, leaving dependencies uninstalled.
- **All package.json files must have a `version` field:** root and web packages lacked it, crashing `npm ci` with "Invalid Version". Both fixed.
- **Lockfile must be a clean npm lockfile:** a corrupted lockfile (empty entries) from a prior Bun install was regenerated from scratch.
- **Remove Bun artifacts:** leftover `packages/*/node_modules` from Bun workspace usage confused npm; cleaned before fresh installs.

## Open questions & assumptions

- Assumption: Bun-specific workspace protocols cannot be used anywhere in the repo while deployment uses npm.
- Unknown whether the mobile package builds in the pipeline (only web + desktop verified); mobile was the original source of the `workspace:*` reference.
- Other possible Bun-specific artifacts (lockfile, scripts) that could break npm installs have not been exhaustively audited.