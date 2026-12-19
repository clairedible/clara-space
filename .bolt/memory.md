# Project memory

## Product intent & audience

- Monorepo managed with Turborepo (`turbo build` at root), containing multiple packages: web, desktop, and mobile apps.
- Deployed via a pipeline that installs dependencies with **npm** (not Bun).
- Feature work in progress: a Settings panel (gear icon in header) that toggles visibility of tabs: College, Board, Week, Monthly, Links.

## Brand personality & voice

- (Not yet established.)

## Visual design & UX direction

- Header includes a gear icon opening a settings panel with tab show/hide toggles; tab visibility is a persisted, tested feature.

## Decisions, constraints & rationale

- **npm-only dependency declarations:** `workspace:*` version protocol is not supported by the npm-based deployment install; package versions must use npm-compatible formats (e.g. `*`). Rationale: deployment failed with `command not found: turbo` because npm rejected `workspace:*`, so dependencies never installed.
- Build verified from monorepo root after the fix; all packages (web and desktop) build successfully.

## Open questions & assumptions

- Assumption: Bun-specific workspace protocols are not usable anywhere in the repo while deployment uses npm.
- Unknown whether the mobile package builds in the deployment pipeline (fix verified web + desktop only); mobile package was the original source of the `workspace:*` reference.
- Whether other Bun-specific features (lockfile, scripts) exist that could break npm installs.