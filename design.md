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

## College HTML Code
Subject-colored collapsible groups matching Bubble Chat, with Name and HTML columns. Monospace plain-text source editor; search, subject selection, copy and confirmed deletion. Stored source is not rendered or executed.

## HTML visualization
A compact Preview action opens a separate browser tab with a full-height sandboxed iframe and a slim title/restart toolbar. HTML, CSS and JavaScript run inside an opaque-origin sandbox, without access to the app's storage or parent page. Editor previews use the current unsaved draft; list previews use saved source.

## Plain Board nesting
Drag directly from the existing task title or row whitespace; no new symbol, grip, or action button. A subtle target outline appears only while dragging. Preserve subtrees and existing row controls; nesting can cross Board themes and inherits the destination theme. College create dialog starts with Pool checked, with manual opt-out.

Board nesting is reversible by dropping on group whitespace/header; no extra controls. Inline additions consume drafts synchronously so Enter/blur only saves once and Escape cancels.

Only standalone Board tasks show an Add Subtask input/button/menu action. Once nested, that action disappears; it returns when the task becomes standalone again. Existing descendants remain visible and preserved.

## HTML Code and Bubble Chat row ordering
Use the shared College Links six-dot grip as the leading column, with identical floating-row drag feedback. Reorder within the visible subject/theme group; reuse existing ordering slots so hidden rows and other groups stay untouched. Persist order without modifying names or source/template contents.

## No Deadline default
The existing No Deadline section (on Week) starts collapsed whenever the page opens. Its count and toggle stay visible; users can manually expand and collapse it. No task data or other sections change.

## College nesting and Week subtask details
College uses the same plain title/row drag as Board, without new grips. Dropping on a task nests the existing subtree; dropping on a subject header/whitespace restores it to a standalone task. Descendants inherit the destination subject, and Board/College cannot be mixed. Only standalone tasks offer Add Subtask; nested descendants remain visible recursively. Week's task detail shows the full subtask tree separately from Steps, with immediate per-subtask date/time editing and errors surfaced.

## Subtask CRUD and hierarchical Pool
Task details allow adding direct children to standalone tasks, inline subtask rename/status/deadline changes, opening the full child editor with a back-to-parent action, and confirmed subtree deletion. Existing root-only Add Subtask rule remains. Pool groups related work in one card, with recursive indented children (including children without their own Pool flag). Every actionable row has its own drag grip and queues only that ID in Flow, preserving parent relationships. Ancestors already in Flow/tags/star remain muted context only when needed to locate remaining children; never queue them twice or move descendants implicitly. Implicit Pool children must not duplicate into loose My Day, Overdue or No Deadline lists.

## Pool deadline priority
Order Pool cards and sibling branches by the earliest deadline among their remaining actionable task/subtasks; dated branches precede undated ones. Keep parent-before-child hierarchy intact. Same-day times break ties, followed by title/ID; context-only ancestors do not affect priority. Show each saved deadline/time in a high-contrast calendar badge, including context rows: red for overdue, amber for today, pink for upcoming; no-deadline text stays muted. Never persist display ordering or change task/Flow data.

## Pool and My Day group highlights
Use a shared compact subject/theme badge with the group's existing pastel fill, matching border and dark readable ink. Pool shows the badge for every task/subtask, including context ancestors. My Day subject labels in plain tasks, tags, star and Flow use the same badge; Flow's existing theme labels are highlighted too. Long names wrap rather than hide behind truncation. Keep deadlines, hierarchy, queue state and all controls unchanged; presentation only.

## My Day completed-task visibility
Match the theme-card Eye/EyeOff pill beside the My Day summary, with completed count and hidden/unhidden state. Default visible; remember a separate My Day hide-done preference in localStorage, independent of theme settings. Filter completed tasks/subtasks from the existing My Day plain task list only; toggling restores the same records and supports reopening them. Keep open work, routines, Pool ancestry context, Flow/star lifecycle, summary totals and weekly calendar unchanged. Hide is presentation-only, never delete or update task data.

## Week quick task links
Every existing Week task/subtask surface (Pool/context, plain My Day, tags, star, Flow, No Deadline, Overdue and weekly day cards) gets an always-visible independent compact action. A filled ExternalLink icon opens the saved link directly in a new tab with noopener/noreferrer; an empty Link icon opens a small URL/optional-label form, not task details. Save explicitly through existing fileUrl/fileLabel mutation; trim and normalize bare domains to HTTPS, accept only HTTP(S) URLs and show validation/server errors. No new list, no inherited parent links, no changes to drag/completion/hide/hierarchy behavior.

## Flow handoff and active steps
Reuse existing drag grips on starred task cards. Moving queued/starred tasks to tags releases their star and hands a running head to the next item. Flow labels and drag ghosts use the same active-step helper as My Day; keep task identity, steps, hierarchy and quick links intact.

## Monthly College editing and URL-only task links
Monthly College task/subtask content opens the shared live TaskEditor, with independent completion checkbox and parent/child navigation. Keep existing calendar filters/layout. All task link controls across Board, College and shared Week/detail surfaces accept URLs only; remove optional label UI/tooltips. Preserve existing URLs and legacy metadata until a link is explicitly edited, then save a null label. No schema migration or bulk changes.

## Running Flow dismissal
Cross on the running star or a Flow row dismisses only that queue entry, never completes/deletes the task. Reuse completion handoff to star the next entry, stop/clear when empty. Paused Flow does not auto-advance. Tag moves retain the same running handoff. Refresh Flow and star together; avoid optimistic empty-star flashes.

## First step as task context
Once step 1 is done and a later step is displayed, show step 1 verbatim in a secondary line above the active step, with no prefix or extra label. Highlight the text with a compact, softly rounded blush background, a subtle rose outline, and readable berry text. Align the highlight with the active step and keep the active step bolder. Wrap the secondary line naturally except in compact Overdue chips, where it can truncate with the full text in its tooltip. No duplicate text on step 1 or tasks without steps. Derive from existing ordered Steps, so edits and reloads need no extra data or migration.

## Week tag order
Reorder tag boxes by dragging their existing names; no new handle, symbol, or button. The destination box gets a temporary outline, and an ordinary click still opens settings. The same name supports Alt + arrow keys for keyboard moves. Remember the arrangement in the current browser, append new tags, and keep tag contents, collapse state, and existing task/routine drop behavior unchanged.
