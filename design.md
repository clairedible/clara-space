# Clara's Space — Design

A personal daily task tracker for Clara. Web only (Bun + Vite + React + Hono + Drizzle). Visual direction: Gumboard-inspired — soft off-white canvas, chunky bold headlines, pastel sticky-note cards holding checklists — recolored around a soft pastel pink palette. Core job: see every task grouped by theme (HMDTIF, EC, DS, Lomba, …), nest subtasks under their parent, and spot this week's deadlines at a glance.

## Brand & Colors

Tokens live as CSS variables in `packages/web/src/web/styles.css`.

| Token | Value | Use |
|-------|-------|-----|
| background | #FDF7F8 | Page canvas (warm off-white pink) |
| card | #FFFFFF | Cards, surfaces |
| foreground | #26181D | Primary text (near-black plum) |
| mutedForeground | #8A7379 | Secondary text, meta |
| primary | #E8779A | Buttons, active state, brand accent |
| primarySoft | #FBE4EC | Accent fills, hovers, active tab pill |
| border | #F1E2E6 | Hairlines |
| destructive | #E05252 | Delete, overdue |

**Category pastels** — each category picks one; used for group card tint, dot, and calendar chips:
pink `#FBD9E4`, peach `#FBE0CF`, butter `#FAF0C8`, mint `#D6F1DE`, sky `#D6E8FA`, lilac `#E4DCF8`, sage `#DFEBD7`, sand `#EFE4D6`, blush `#F8DAD6`, lavender-grey `#E3E3F0`.
Each pastel has a matching deep ink text color (~30% lightness of the same hue) for readable labels.

## Typography

- **Display**: Bricolage Grotesque (700/800), tight tracking (-0.03em) — page titles, category names, big numbers.
- **Body/UI**: Plus Jakarta Sans (400/500/600) — rows, labels, inputs.
- Both loaded from Google Fonts in `index.html`. Hierarchy through weight + size; generous line height (1.5) in body text.

## Pages

- **Board** (`packages/web/src/web/pages/index.tsx`, route `/`) — the main dashboard. Summary strip (total / in progress / done / due this week), status + category filters, then one pastel card per category containing its tasks. Each task row: checkbox · title (inline edit) · deadline (calendar popover) · status pill · notes popover · file link popover · add-subtask · delete. Subtasks render as indented rows directly beneath their parent, with the same controls.
- **Week** (`packages/web/src/web/pages/week.tsx`, route `/week`) — 7 columns Mon→Sun for the running week, each holding the tasks whose deadline falls that day, colored by category. Prev / next / "This week" navigation, today's column highlighted, overdue flagged.

## Components

`components/layout.tsx` (header + nav), `category-group.tsx`, `task-row.tsx`, `date-picker.tsx` (own calendar popover), `status-pill.tsx`, `popover.tsx` (click-outside primitive), `manage-categories.tsx` (modal: add / rename / recolor / delete).

## Key User Flows

1. Type a task in the "+ Add task" row inside a category card → it appears instantly (optimistic) → set deadline from the calendar, pick a status, tick the checkbox when done (title strikes through).
2. Hover a parent task → "+ Subtask" → a new indented row appears under it, with its own checkbox, deadline, status, notes, and file.
3. Open **Manage themes** → add "Lomba", pick a pastel → a new group card appears on the board and its chips show up in the week view.
4. Switch to **Week** → see Mon–Sun with every deadline in the running week; jump between weeks.

## Architecture

- **API**: oRPC procedures in `packages/web/src/api/routes/{tasks,categories}.ts`; SQLite (Turso) via Drizzle. Tasks self-reference via `parentId` for subtasks; deadlines stored as `YYYY-MM-DD` text (timezone-proof).
- **State**: TanStack Query hooks in `src/web/queries/`, optimistic updates for checkbox, status, title, and deadline edits.
- No auth — single-user dashboard.
