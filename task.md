# Request 11 — star auto-clear + My Day tag zones

## Done
- Server: clearStarIfMatches in star.ts; called in tasks.update(done)/tasks.remove, routines.complete/remove
- Server: routines.tagId (schema + create/update); tags.remove nulls routines.tagId; DDL applied to remote DB
- Client: day-drop.tsx (useDayDrop, DragGrip, StarZone, TagZone, DragGhost), tag-settings.tsx
- week.tsx MyDay rewritten: star zone + tag zones, drag, untag X, tag edit/create/delete
- Old tag UI removed: task-row.tsx, task-editor.tsx, pages/index.tsx, pages/college-tasks.tsx, lib/group.ts
- Deleted tag-bar.tsx, star-drop.tsx
- star.get invalidation added to task/routine caches
- prettier + `bun run build` GREEN

## Verify log
- FIXED: <MyDay> call site was missing allTasks/allRoutines -> blank page. Now renders.
- Added items-start to tag grid.
- Star zone at (505,287); tag boxes render; grips present.

## Next
1. Browser verify at localhost:4200/week (token localStorage["claras-space.unlock-token"]="ok.NTQ4OQ")
   - drag task+routine into tag, move between tags, untag X
   - rename/recolour/create/delete tag
   - star item, tick it -> star empties
   - 390px layout
   - RECORD original JSON before test writes, REVERT after (no agent rows left)
2. deliver [{name:"Clara's Space",type:"website",path:"/home/user/claras-space",port:4200}]
3. Summary in Indonesian
4. Open questions: (a) routine "Bayar listrik" keep/delete? (b) Board deadlines in Monthly tab?

## Request 12 (2026-09-06) — done tasks leave their tag box
- `MyDay` in `week.tsx`: `taggedTasks` now excludes `t.done` entirely (tag boxes only hold open work).
- New `finishedFromTags` = tagged + done + finished today + not already in today's list; appended to `listedTasks`.
- `MyDayTask` already renders `line-through opacity-60` when `task.done`, so finished items show struck through in the plain My Day list.
- Verified in browser with temp task 282 (created, tagged Home, ticked done -> left box, struck in My Day), then deleted. `bun run build` green.
- Tag audit: the missing tag 5 "Before College Start" + 8 untagged tasks were user actions (user is using the app live; task 280 was created+tagged by her during the session). No agent-caused loss; nothing restored.

## Request 13 (2026-09-06) — routines show once, only on their due day
- `taggedRoutines` now filters against `dueIds` (from the `routines`/dueRoutines prop) so a tagged routine only appears in its tag box from its due date onward, not every day.
- `starredRoutine` resolves only when the routine is `active` and `nextDue <= today` — the star slot no longer shows a routine on the wrong day.
- Removed the duplicate "Routines due (n)" banner below My Day plus the now-unused `lateRoutines` memo: late routines already appear inside My Day (tag box or plain Routines list) with a `due <date>` label, so they were being rendered twice.
- Verified in browser: routines 5/9/25/31 (due today, tag Home) render exactly once inside the Home box; 13/26/14/17 (future due) render nowhere; temp late routine 32 (due 2 Sep) rendered once in My Day with "DUE 2 SEP", then deleted. No agent rows left. `bun run build` green.

## Request 14 (2026-09-07) — star always releases when the starred task finishes
Request 11a already covered `tasks.update` (done) and `tasks.remove`. Closed the remaining paths:
- `src/api/routes/steps.ts`: `syncTask()` now calls `clearStarIfMatches("task", [taskId])` when the last step flips the task to done (step tick / advance / delete).
- `src/api/routes/tasks.ts`: `clearStarIfMatches` added to `clearDone` and to `purgeOldDone` (7-day auto-cleanup), so a deleted starred task never leaves a dead star.
- `src/web/queries/steps.ts`: step cache `invalidate()` also invalidates `orpc.star.get` so the slot empties without a reload.
- Verified in browser: temp task 292 with 2 steps, starred, final step ticked from the star slot -> slot showed "Drag a task or routine here" instantly and `star/get` returned null. Temp task + steps deleted; the user's own star (task 291) was recorded before testing and restored afterwards (verified in UI).
- `bun run build` green.

## Request 15 (2026-09-09) — search hides groups that have no hit
- `src/web/lib/group.ts`: both `buildBoard` and `buildCollege` now drop groups whose `parents` array is empty **while a search query is active** (`filter.search.trim() !== ""`). Status / category filters keep the old behaviour (empty groups stay visible so you can still drop tasks into them).
- Empty-state copy is now search-aware: `pages/index.tsx` shows `No task matches "<query>"` and `pages/college-tasks.tsx` shows `No assignment matches "<query>"` instead of the "No themes/subjects yet" hint.
- Verified in browser: Board search "lomba" -> 11 theme boxes collapse to 1 (Lomba); College search "laprak" -> only ASD + JarKom render; College search "zzzznope" -> 0 groups + the no-match message.

## Request 16 (2026-09-09) — subtabs in the side rail and on hover in the top bar
- `src/web/pages/college.tsx`: subtabs are URL-addressable. Exports `CollegeSubTab` + `COLLEGE_SUBTABS` (`/college/task`, `/college/schedule`, `/college/links`). The open subtab comes from the URL param, falling back to `localStorage["claras-space.college-subtab"]`; a bare `/college` redirects once (`replace`) to the remembered subtab. Pills navigate instead of setting state, so every section is linkable.
- `src/web/app.tsx`: added `<Route path="/college/:sub" component={CollegePage} />`.
- `src/web/lib/nav.ts` (new): the single nav definition shared by the header and the rail — `NavTab`/`NavSubTab`, `TABS` (College carries `subtabs`), and `tabIsActive(location, to)` which also matches `/college/*` so the parent tab stays lit. Own file to avoid a layout <-> side-rail circular import.
- `src/web/components/layout.tsx`: new `HeaderTab` component — hover/focus opens a dropdown of that tab's subtabs (140 ms close delay so crossing the gap does not close it, auto-close on route change), each entry a wouter `<Link>`, active subtab inverted.
- `src/web/components/side-rail.tsx`: takes `NavTab[]`, uses `tabIsActive`, and renders each tab's subtabs as an indented list under the parent link (hidden links keep `tabIndex={-1}` while the rail is closed).
- Verified in browser: hover College in the header -> Task/Schedule/Links dropdown, clicking Schedule goes to `/college/schedule` with College still highlighted; rail open -> subtabs listed under College, clicking Task goes to `/college/task`; bare `/college` redirects to the remembered subtab.
- Known, pre-existing: at 390 px the header tab row already scrolls horizontally, so the hover dropdown is a desktop affordance — on mobile the in-page subtab pills remain the way in.
- `bun run build` green. No agent test rows created; the user's star was already empty because task 291 was completed by the user on 07 Sep (`doneAt` verified).

## Extra (2026-09-10) — Links subtabs in the rail and on hover
- `src/web/pages/links.tsx`: the Links/Bubble Chat toggle is URL-driven instead of `useState`. Exports `LinksSubTab` + `LINKS_SUBTABS` (`/links/saved` = "Links", `/links/bubbles` = "Bubble Chat"); the subtab comes from `useRoute("/links/:sub")`, falls back to `localStorage["claras-space.links-subtab"]`, and a bare `/links` redirects once (`replace`). The internal `mode` is derived from the subtab so the rest of the page was untouched.
- `src/web/app.tsx`: added `<Route path="/links/:sub" component={LinksPage} />`. `src/web/lib/nav.ts`: the Links tab now carries `subtabs` from `LINKS_SUBTABS`.
- Verified: `/links` redirects to `/links/saved`; header hover on Links lists both; clicking Bubble Chat goes to `/links/bubbles` with Links still lit; the rail lists both under Links.

## Request 17 (2026-09-10) — theme names on hover over Board (header only)
- `src/web/lib/nav.ts`: `NavSubTab` gained optional `icon`, `dot` (colour dot instead of an icon) and `anchor` (element id to scroll to once `to` has rendered); `NavTab` gained `dynamic?: "themes"`, set on the Board tab. `TABS` itself lists **no** theme names, which is why the side rail (it consumes `TABS` unchanged) stays a plain tab list — exactly what was asked.
- `src/web/components/layout.tsx`: `Layout` builds `headerTabs` by expanding the `dynamic: "themes"` tab with one entry per category (`useCategories`), each carrying its pastel dot and `anchor: theme-<id>`; the header nav renders `headerTabs`, the rail still gets plain `TABS`. New `scrollToAnchor(id)` waits for the target with a `requestAnimationFrame` retry loop (up to 45 frames) then `scrollIntoView({ behavior: "smooth" })`, so a click from another page navigates first and scrolls after Board renders. The dropdown is `max-h-[70vh] overflow-y-auto` so many themes scroll.
- `src/web/components/category-group.tsx`: each theme section now has `id="theme-<id>"` and `scroll-mt-24` so it lands below the sticky header.
- Verified in browser: hovering Board lists all 11 themes with their colour dots; clicking one scrolls the Board to that section; the side rail shows no theme names (`aside a` = College/Task/Schedule/Links/Board/Week/Monthly/Links/Links/Bubble Chat).

## Request 18 (2026-09-11) — My Day tag boxes collapse into a dropdown
- `src/web/components/day-drop.tsx` (`TagZone`): added a chevron button next to the count that collapses the box to its header row, hiding every task inside it. Open is the default; the choice is remembered per tag in `localStorage["claras-space.tag-open.<id>"]` (missing = open, so nothing changes for existing tags). Chevron rotates -90 deg when closed, `aria-expanded` + "Collapse tag"/"Expand tag" labels for a11y.
- Dragging a card over a closed box reopens it (`useEffect` on `over`), so a drop never disappears behind a collapsed header. The drop zone itself is registered on the outer div, so a collapsed tag still accepts drops.
- Verified in browser: 5 tag boxes render open; collapsing "Home" takes it 315 px -> 40 px with its count badge still showing; the state survives a reload; expanding restores the list. All boxes left expanded afterwards.
- `bun run build` green. No data touched.

## Request 19 (2026-09-12) — link field inside the Week task editor
- `src/web/components/task-editor.tsx`: new "Link" section between Notes and Steps — a URL box plus an optional label box, writing to the task's existing `fileUrl` / `fileLabel` columns (the same pair the Board row's link button uses, so a link added from Week shows up on the Board and vice versa). An "Open" shortcut appears in the section header once a URL is saved, and a "Remove" button clears both fields.
- Saves on blur / Enter like the rest of the modal (no separate save step). A URL typed without a scheme (`drive.google.com/...`) gets `https://` prefixed so Open really leaves the app; clearing the URL also clears the label.
- Verified in browser on a throwaway task (ZZ agent link test, id 334): typed `drive.google.com/file/abc` + label "Laprak ASD" -> stored as `https://drive.google.com/file/abc` / `Laprak ASD`; Open link rendered; Remove set both back to null. Test task deleted afterwards (`tasks/remove`), user rows untouched (86 before and after).
- `bun run build` green.

## Request 20 (2026-09-13) — search inside the Routines dialog
- `src/web/components/manage-routines.tsx`: added a search box between the "Add routine" form and the routine list (only rendered when at least one routine exists), so a routine can be found before changing its settings. Local `search` state, no server round-trip.
- Matches the routine name, its theme name (or "no theme"), its cadence via `cadenceLabel` ("every 2 weeks", "every month") and its state ("on" / "paused"), all case-insensitive — so the list can be narrowed by whichever detail is remembered.
- A counter shows `matches/total` while filtering (plain total otherwise), an X button and the Escape key clear the query (Escape is `stopPropagation`'d so it does not close the whole dialog), and a no-match line replaces the list when nothing hits. The query is not persisted — reopening the dialog starts clean.
- Verified in browser: "wash" -> 6/21, "every month" -> 3/21, "socks" -> 2/21, "zzzznope" -> 0 rows + `No routine matches "zzzznope".`; clear button restores all 21; reopening the dialog shows an empty box and all 21 rows. Editing while filtered works — a throwaway routine (ZZ agent routine test, id 36) was found by search and its interval changed 1 -> 3 through the filtered row, then deleted (21 routines before and after, no ZZ rows left).
- `bun run build` green.

## Request 21 (2026-09-14) — overdue tasks drag onto tags/star + overdue flag
- `src/web/pages/week.tsx`: lifted the drag context (`useDayDrop` + `grab`) out of `MyDay` up into `WeekPage` and passed it down as props, so the Overdue strip (rendered outside `MyDay`) shares the same drag session and can drop onto the star slot and every tag box.
- Each overdue chip now starts with a `DragGrip`; the chip highlights (solid destructive border) while it is the card being dragged.
- `MyDayTask` computes `overdue` itself, so an overdue task keeps a visible flag wherever it lands — tag box, star slot or the plain list: destructive border tint plus an `overdue · <date>` badge with the warning icon.
- An overdue task moved into My Day (a tag, or the star) leaves the strip instead of showing twice; the header keeps counting it as `· N moved into My Day`, and the strip shows "All of them are up in My Day already." once nothing is loose.
- Verified in browser with a throwaway task (ZZ agent overdue drag test): grip present on the chip, synthetic pointer drag landed it in a tag box with the overdue badge showing, strip counter updated. Test row deleted afterwards (90 tasks before and after).
- `bun run build` green.

## Request 22 (2026-09-16) — "Pool" for College tasks
- DB: new `tasks.pool` boolean column (default false) in `src/api/database/schema.ts`, added live with `ALTER TABLE tasks ADD COLUMN pool INTEGER NOT NULL DEFAULT 0` (db:push needs a TTY). No existing row changed.
- API (`src/api/routes/tasks.ts`): `pool` accepted on create and update. It is College-only by construction — create forces `pool` to false when `subjectId` is null, and update clears it when a task ends up without a subject. Verified: a Board task cannot be given `pool: true`, and moving a College pool task to the Board drops the flag.
- Task editor (`src/web/components/task-editor.tsx`): a "Pool" checkbox card under Deadline, rendered only when the task is a College task ("Work you chip away at a bit at a time — it shows up in My Day every day, without waiting for the deadline"). Board tasks show nothing.
- Board/College rows (`src/web/components/task-row.tsx`): a `pool` badge next to the other row flags, plus an "Add to pool" / "In the pool" entry in the row's More menu, shown only for College tasks.
- My Day: pool tasks join today's work regardless of deadline (and regardless of `hideUntilDue`), deduped against tasks already due today; the header counts them as `· N from pool`. Cards carry a small `pool` badge. Pool tasks can be dragged into tags and onto the star like anything else.
- Week tab: a "Pool (n)" section between Overdue and the week grid — the place to see everything in the pool, with drag grips, a tick box, subject name, step progress and deadline (or "no deadline"; overdue dates in red). Finished pool tasks drop out. Empty state points at the Pool checkbox.
- Verified in browser with throwaway tasks (ZZ agent pool test / pool board test): checkbox renders for the College task only, row badge shows, My Day gained the task with `1 from pool`, dragging it from the Pool box into the "Whatsapp" tag box worked (tagId 15, badge intact). Test rows deleted afterwards (90 tasks before and after, no pooled rows left, star untouched).
- `bun run build` green.

## Request 23 (2026-09-19) — Pool section moved up + every task can be pooled
- `src/web/pages/week.tsx`: the "Pool (n)" section moved from below the Overdue strip to directly under My Day, so the Week tab now reads My Day -> Pool -> Overdue -> week grid. Verified in browser by comparing the text offsets of the four headings and by screenshot.
- Pool is no longer College-only. `src/api/routes/tasks.ts`: create no longer forces `pool` to false when `subjectId` is null, and update no longer clears it when a task has no subject — the flag now survives a move between Board and College. `src/api/database/schema.ts` comment updated to match.
- `src/web/components/task-editor.tsx`: the Pool checkbox card is no longer wrapped in the College-only branch — it renders for every task.
- `src/web/components/task-row.tsx`: the "Add to pool" / "In the pool" entry in the row More menu now shows on every row, Board rows included.
- `src/web/pages/week.tsx` pool list: filter is `pool && !done` (the subject requirement is gone). A pool card that has no subject falls back to its Board theme name, or plain "Board" when it has no theme either. Section subtitle and empty state reworded to stop saying "College".
- Verified in browser: a throwaway Board task (ZZ agent board pool) could be pooled through the API, showed in the Pool section with the `BOARD` label and `NO DEADLINE`, appeared in My Day's `from pool` count, and could be toggled off both from the Board row menu and from the Week task editor checkbox. A real Board task (untouched) shows "Add to pool / Chip away at it any day" in its More menu and an unchecked Pool box in its editor.
- Test rows (363, 364, 365) deleted afterwards — 88 tasks before and after, 3 pooled rows (all the user's own), star untouched (`star/get` -> null).
- `bun run build` green.

## Request 24 (2026-09-20) — filed tasks leave the Pool and Overdue lists
- `src/web/pages/week.tsx`: the `movedIn` test (task sits in a tag box, or on the star) now drives the Pool list too — `poolLoose` hides anything already placed in My Day, so a pool task filed into a tag shows once, in its tag box. The header counts the rest as `Pool (n) · m moved into My Day`, and a short "All of them are up in My Day already." line replaces the cards when the whole pool is filed. The pool-is-empty state (nothing ticked as Pool at all) is unchanged.
- The Overdue strip now disappears entirely once every overdue task has been filed — the box renders only while `overdueLoose.length > 0`, and its count is the loose count. The old "All of them are up in My Day already." placeholder box is gone.
- The overdue flag itself is untouched: `MyDayTask` still computes it per card, so a task filed into a tag or the star keeps its red border and `overdue · <date>` badge (and pool cards keep the `pool` badge).
- Verified in browser: with everything filed, Pool reads `Pool (0) · 3 moved into My Day` + the "already in My Day" line and no Overdue box renders, while the tag boxes still show `OVERDUE · 16 SEP` / `POOL`. Two throwaway rows (ZZ agent pool loose / ZZ agent overdue loose) appeared in Pool (1) and Overdue (1) while untagged, then vanished from both the moment a tag was set — deleted afterwards (86 tasks before and after, star left as the user set it).
- `bun run build` green.

## Request 25 (2026-09-24, revised 2026-09-30) — group dropdowns in the header nav
The first pass put the dropdowns on the in-page subtab pills; the user asked for them in the
**top header nav** instead ("aku maunya dia bisa muncul di menu tab di bagian atas, di luar
halaman"), with the second-level flyout always opening to the **right**, and **no** dropdown on
Schedule at all (header *and* in-page pill).
- `lib/nav.ts`: `NavSubTab` gained `groups?: NavSubTab[]` and `groupless?: boolean` (only Schedule sets it). `NavTab.dynamic` widened to `"themes" | "subjects" | "subtab-themes"` — College feeds `useSubjects()`, Links feeds `useCategories()`.
- `components/layout.tsx`: new `SubTabRow` (one row of the first-level dropdown; shows a `ChevronRight` and opens a second-level flyout on hover/focus, anchored `left-full pl-1.5` so it is always on the right) and `GroupRow` (colour dot + name; navigates then `focusGroup(anchor)`). When a tab has groups the first-level dropdown drops its `max-h-[70vh] overflow-y-auto` (a scroll container clipped the flyout), and a measured `shift` nudges the first-level menu left just enough that the 320px flyout still fits on screen — that is what un-clipped the rightmost tab (Links).
- `lib/scroll.ts`: added `FOCUS_GROUP_EVENT` / `focusGroup()` / `onFocusGroup()`. Pages listen and clear their own search + filters first, so a group picked from the nav is never hidden: `pages/links.tsx`, `pages/college-tasks.tsx`, `pages/college-links.tsx`.
- `components/subtab-pill.tsx`: the dropdown only renders when `groups.length > 0`, and the hover handlers are gated the same way — so Schedule's pill (`groups={[]}` from `pages/college.tsx`) is a plain button again. The `emptyHint` prop is gone.
- Verified in the browser: College→Task flyout on the Week page lands on `subject-5`; Links flyout on the Monthly page renders fully on screen, opening right; Schedule shows no dropdown in either place. `bun run build` green, no test rows.

## Request 25a (2026-09-24, superseded) — subtab pills drop their groups on hover
- New `src/web/components/subtab-pill.tsx` (`SubTabPill` + `SubTabGroup`): a subtab pill that opens a hover/focus dropdown listing its groups (colour dot + name), right-aligned under the pill with a 140ms close delay, a `max-h-[60vh]` scroll and an empty hint. Picking a name calls `onOpen(anchor)` and `scrollToAnchor(anchor)`.
- `src/web/lib/scroll.ts` (new): `scrollToAnchor` lifted out of `layout.tsx` so the pills and the header nav share one retry-then-`scrollIntoView` helper.
- College (`pages/college.tsx`): Task / Schedule / Links pills now list the mata kuliah from `useSubjects()`, anchored `subject-<id>`. Anchors added on all three subtabs — `components/subject-group.tsx` (Task), `pages/college-schedule.tsx` (`TopicCard` gained an `anchorId` prop), `pages/college-links.tsx` — each with `scroll-mt-24`.
- Links (`pages/links.tsx`): Links / Bubble Chat pills list the theme names, anchored `theme-<id>`; picking one resets the theme filter to `all` first so the target card exists. Anchors on `LinkGroup` (links.tsx) and `components/bubble-group.tsx`. The old `ModeTab` helper is gone.
- Clicking the pill itself still just switches subtab; clicking a name switches subtab *and* scrolls (cross-subtab and in-page both verified: BI lands at `top: 96` under the sticky header, HOLOGY at `top: 86` on `/links/bubbles`).
- Dev-server note: two stale vite instances were both bound to the project and serving a stale module graph, which rendered `#root` empty with no console error (only a `does not provide an export named 'CollegeSchedule'` failure visible via a manual `import()`). Killed both, cleared `node_modules/.vite`, restarted one on 4200.
- `bun run build` green. No agent test rows created (81 tasks, unchanged).

## Request 26 (2026-09-30) — Flow: a run-queue for My Day
A new **Flow** box in My Day (Week tab): drag tasks in, press **Run**, and the first one takes the
day star. Finishing it hands the star to the next in line automatically, until the queue runs dry.
- Schema (`api/database/schema.ts`): `flow_items` (`id`, `taskId`, `sortOrder`, `createdAt`) is the ordered queue; `flow_state` (single row, id 1) holds `running`. Both created directly via SQL (`db:push` needs a TTY).
- `api/routes/flow.ts`: `list` (prunes items whose task was deleted), `add`, `remove`, `reorder`, `run`, `stop`, `clear`. `flowTaskFinished(ids)` is the auto-advance: it pops finished/deleted tasks out of the queue and, while running, stars the new head — or flips `running` off when the queue empties.
- `api/routes/star.ts`: new `setStarTo(kind, refId)` so server code can hand over the star.
- Auto-advance is hooked in beside every existing `clearStarIfMatches` call: `tasks.ts` (mark done, remove, clearDone, purgeOldDone) and `steps.ts` (finishing the last step).
- `web/queries/flow.ts` mirrors `star.ts`; finishing a task now also invalidates the flow key (`queries/tasks.ts`, `queries/steps.ts`).
- `components/day-drop.tsx`: new `FlowZone` (sky-tinted drop box with Run / Stop / empty buttons) and `FlowRow` (position number, star badge when it is the current one, up/down reorder, remove). New `"flow"` zone key.
- `pages/week.tsx`: `FlowZone` sits right under the star slot; the shared `useDayDrop` callback gained a `flow` branch (tasks only — routines keep their own schedule). A queued task is filtered out of the tag boxes and the plain list, so it lives in the Flow box while it waits.
- Verified end to end: drag-into-Flow via the browser, Run stars item 1, completing 1 → stars 2, 2 → stars 3, 3 → star cleared and `running: false`. Test rows (`ZZ agent flow …`) deleted afterwards, star restored to task 410, task count back to 91. `bun run build` green.

## Request 27 (2026-10-01) — College marks on the Monthly tab
Quizzes, exams, assignments and notes from College → Schedule now show up in the Monthly grid,
so exam dates are visible a month ahead.
- `pages/month.tsx`: reads `useCollegeMarks()`; each day cell draws them first (exam → quiz → assignment → note), coloured by kind from `MARK_KINDS` (quiz/exam solid border, assignment/note dashed), with the subject name underneath. Clicking one opens the existing `CollegeMarkEditor`, a new **Quiz / Exam** header button adds one straight from Monthly.
- A "College marks" chip row toggles each kind on/off with a per-month count; the header line now reads "… · N exams · N quizzes this month". Search also matches mark label, subject and kind. A Board theme chip hides them (same rule as College deadlines).
- Dev server needed the usual clean restart (stale module graph → blank page). Build green, no data written.

## Request 28 (2026-10-06) — material on College markers
- Added nullable `college_marks.material` without replacing existing rows; create/update API supports optional text (4,000 characters).
- CollegeMarkEditor has a multiline Material field for tested chapters/topics/pages, loaded on edit and saved with the marker.
- Material appears on Schedule and Monthly marker cards; Monthly search includes it.
- Verified create, edit/save in browser, and Monthly display using test marker 13. Test marker removed. Build/typecheck passed.

## Request 29 (2026-10-06) — routines in Flow
- Extended flow_items with kind (task/routine); existing task_id storage is exposed as refId. Existing task entries retained.
- Routine drag is accepted by Flow; mixed queue uses kind+refId so task/routine ids cannot collide. Routine rows show repeat icon and cadence.
- Routine completion, skip and deletion advance the running queue. Query invalidation refreshes Flow and star. A routine selected by running Flow can occupy the star even before its due date.
- Verified browser drag of routine 47, then mixed queue run: routine 47 → task 439 → routine 48. API returned the expected starred kind/refId at each transition.
- Future-due starred routine display was not separately verified: user changed the queue between the API test and screenshot. Current user Flow/star were preserved during cleanup (task 443, running).
- Removed only test routine ids 47/48 and task 439. Final build/typecheck passed; no test routines or markers remain.

## Request 30 (2026-10-07) — Add Task on Week, integrated with Board
- Week header now has Add Task, opening CreateBoardTask modal with title, Board theme, deadline (today by default), optional notes and Pool.
- Uses the existing useCreateTask / tasks.create shared store; no duplicate table or separate Week task list. Theme is required so the new task appears in its Board group.
- Undated, unpooled tasks remain on Board; modal explains that they do not appear in Week.
- Browser-tested creation from Week (test id 452), verified appearance on Board, then marked done on Board and verified DONE in Week. Test row removed, no Flow/star changes made.
- Build/typecheck passed and modal screenshot inspected.

## Request 31 (2026-10-07) — collapsible No Deadline box on Week
- Moved the previous bottom-of-page undated list to a box beneath Pool, above the calendar. Default expanded, header ChevronDown toggles it with aria-expanded/aria-controls.
- Open undated tasks support drag, completion, editing and assigning a deadline. Tasks already in tags, star, Flow or Pool are counted as in My Day and hidden from this source box.
- Page-level movedIn now includes Flow membership, avoiding duplicates in Pool and Overdue too. CreateBoardTask helper text updated for the new No Deadline box.
- Browser verified default open and collapse/reopen. Test task 453 dragged from No Deadline into College Task tag: tagId=12, visible in My Day, absent in source. Deleted only test task afterwards; star and Flow untouched.
- Configured Vite server to use the existing preview port 4200 with strictPort so root bun run dev works without port overrides; server running in tmux web.
- Build/typecheck passed, screenshot inspected.

## Request 32 (2026-10-08) — disable Add Task input history
- Set autocomplete="off" on Week's Add Task form, title and notes fields, and the per-day AddOnDay title input. This requests that the browser not save/suggest previous task names in its autocomplete dropdown.
- Task creation remains submit/click-only; typing only updates the local draft, no database writes.
- Build/typecheck passed; browser DOM verified autocomplete off on form/title/notes. No task data changed. Native browser autocomplete compliance is browser-dependent.

## Request 33 (2026-10-11) — College task deadline time
- Added nullable tasks.deadline_time (HH:mm), validated by create/update API. Existing date keys untouched; clearing a date clears its time too.
- College task rows and TaskEditor offer optional time control with clear button, disabled until a deadline date exists. Draft is saved on blur rather than each partial keystroke; browser renders its native time format.
- Schedule and Monthly College deadline cards display saved time alongside task information.
- Build/typecheck passed. Test id 480 created with 23:59; College row displayed stored value, updated to 18:30 and confirmed in Schedule. Clearing date returned both date/time null. Deleted only test id 480.

## Request 34 — analog deadline clock
- Replaced native time input with pink analog clock popover in the shared DeadlineTime component (College rows and editor). Hour/minute hands, AM/PM, click numbers or drag dial; minute precision is one minute, with arrow-key support.
- Draft changes save only on Apply. Cancel/Escape/outside click discard drafts; saved values stay HH:mm. Clear and date-required disabled state preserved.
- Build/typecheck passed. Browser test task 481: 23:59 loaded, chose 18:30 and reopened, Cancel preserved 18:30, dragged minute hand to 09 and saved 18:09, clear returned null. Disabled control verified after removing deadline. Deleted only test task 481.
- Clock screenshot /tmp/analog-clock.png inspected; existing user task/Flow data untouched.

## Request 35 — typing-only deadline time
- Restored compact inline field with text input (HH:mm, 24-hour), removing analog clock, native picker, AM/PM controls, and clear button. Time can only be entered/changed by typing; erase text to clear.
- Saves on blur or Enter; invalid/partial times show format error without changing stored value. Autocomplete off, optional date-required behavior unchanged. Shared component covers College rows and editor.
- Build passed. Browser verified typed 18:30 saved; invalid 25:90 did not replace it; deleting text saved null. Removed only test tasks 482/483.

## Request 36 — restore original time field
- Restored first implementation: native type=time field beside deadline date, optional clear button, save on blur, disabled without a date. Removed custom text validation; no custom analog picker. Display format follows browser locale, stored value stays HH:mm.
- Schedule/Monthly displays and existing date/time data unchanged. Build passed; mb browser confirmed native time inputs and test 494 loaded 23:59, changed to 18:30 and persisted on blur. Removed test 494; failed separate-browser test attempts 492/493 also cleaned.

## Request 37 — compact deadline time
- Reduced input width from 88px to 80px, padding/gap and removed redundant decorative clock (native picker icon retained). Filled field is now 104px instead of 134px; native format and blur-save unchanged.
- Build passed; restarted stale Vite graph, browser measured new dimensions and screenshot /tmp/time-compact.png inspected for readable time/AM-PM. No task data changed.

## Request 38 — date-style clock chip
- Matched DatePicker padding, border, weight, icon size: compact Clock icon + HH:mm text (~81px). Removed native AM/PM and picker icon by using validated typing field; no extra clear button. Blur-save, optional/date-required behavior preserved.
- Build passed; browser screenshot /tmp/time-date-style.png visually checked with DOM-only 00:09 example. Reload confirmed actual saved 12:34 unchanged; no database data modified.

## Request 39 — edit My Day routines directly
- Routine names in My Day (plain list, tags, star and Flow) now open a focused RoutineEditor without going through the Routines manager. Reuses RoutineRow to edit name, cadence, next due, pause/resume and steps, plus theme chips. Existing complete/skip/drag controls remain separate.
- Saves through existing shared routines update hook; no duplicate records or new storage. Build passed. Browser opened a tagged user routine without changes; test routine 49 renamed and interval changed to 2, API and reload/reopen confirmed both. Deleted only test routine 49; user's Flow/star preserved. Screenshot /tmp/routine-direct-editor.png inspected.

## Request 40 — separate hour/minute choices
- Replaced typing-only time field with independent compact select controls: hours 00–23, minutes 00–59, separated by colon, keeping Clock/date-style chip. Saves once both parts exist; -- clears optional time; disabled without date. Existing HH:mm values unchanged.
- Build passed; browser verified 24 hour/60 minute choices. Test task 513 selected 00:09, API and reload confirmed, -- cleared to null. Screenshot /tmp/time-select.png inspected; removed only test 513.

## Request 41 — type or choose deadline hours/minutes
- Each time part now has a numeric typing field plus compact dropdown arrow offering all hour/minute choices. Colon and clock chip retained; typing commits on blur/Enter, choices commit immediately when both parts valid. Single digits normalize to two; out-of-range drafts never persist.
- Build passed. Test 519: typed 18 and 7 → 18:07; chose minute 30 → 18:30; reload confirmed; invalid hour 25 retained stored 18:30 and marked invalid. Screenshot /tmp/type-select-time.png inspected. Deleted only test 519.

## Request 42 — remove dropdown symbols
- Removed both dropdown arrows and tightened colon spacing; time chip is ~80px. Clicking hour/minute input now opens choices directly while still allowing typing; ArrowDown also opens choices, Enter commits and closes.
- Build passed. Restarted stale Vite graph; browser verified zero arrow buttons and clicking hours opens 24 choices. Screenshot /tmp/time-no-arrows.png inspected. No task data changed.

## Request 43 — shorter marker placeholders
- CollegeMarkEditor: What happens → "Event title"; Material → "Topics or chapters" (Note → "Key notes"). Labels and save behavior unchanged.
- Build passed; opened New marker in College Schedule and verified placeholders for Quiz and Note, then closed without saving. No data changed.

## Request 44 — Flow six-dot reorder handle
- Replaced up/down buttons with GripVertical six-dot handle; pointer drag moves tasks/routines to any queue index with target ring and floating row feedback. Drop persists insertion order via existing flow.reorder; keyboard arrows on grip retained for accessibility.
- Build passed. Browser pointer test dragged first to fourth and verified reorder payload matched expected insertion order. Network write intercepted to preserve active user queue; API queue snapshot unchanged. Screenshot /tmp/flow-grip-drag.png inspected.

## Request 45 — create College tasks from Week
- Added a separate Add College Task button in Week. Its dialog selects an existing College subject and creates through the shared `tasks.create` mutation with `subjectId` and no Board `categoryId`; existing Add Task for Board is unchanged.
- Matched the Board dialog's deadline, Pool, and notes options. Build passed; modal screenshot `/tmp/college-task-modal.png` inspected.
- Browser test created temporary task 545 via Week, confirmed it appeared in Week and College → Task with the same ID and subject, then removed only task 545. An earlier test task 544 was also removed; shared task list confirmed no test rows remain.

## Request 46 — hide weekly material and nest Pool in My Day
- Removed the "Material this week" section and its client-side query/editor from College → Schedule. Existing weekly-topic data and API were left untouched; classes, markers, and deadlines remain.
- Moved the existing Pool section into the Week tab's My Day panel, below Flow. Added a collapsible heading, open by default. Pool task interactions and drag behavior remain the same.
- `bun run build` passed; browser confirmed Schedule has no material section, Pool is inside My Day and starts open, and closing/reopening works. Screenshot `/tmp/myday-pool-nested.png` inspected. No data changed.

## Request 47 — matching create buttons on College and Board
- College → Task now has an Add College Task button opening the same CreateCollegeTask dialog used in Week; Board has an Add Task button opening the same CreateBoardTask dialog used in Week. Both continue through the shared tasks.create query.
- Board dialog now chooses its first theme if categories load after it opens, matching the College dialog's existing late-loading behavior.
- Browser created temporary College task 550 and Board task 551, verified each in its source tab and Week with the same task ID, then removed both IDs. List confirmed no temporary rows left. Screenshots `/tmp/college-add-task-button.png` and `/tmp/board-add-task-button.png` inspected; `bun run build` passed.

## Request 48 — Board Add Task top-right placement
- Board's title now stands above a stats row; Add Task is right-aligned on that row, mirroring the College → Task layout. No create behavior changed.
- Build passed; browser confirmed Board and College buttons share the same right edge at desktop width and Board's dialog still opens. Screenshot `/tmp/board-add-task-top-right.png` inspected. No task data changed.

## Request 49 — drag tasks from Flow into My Day tags
- The existing six-dot grip on a queued task now works both for in-Flow reordering and for dragging it out to a tag. Flow's drag callback distinguishes a queued task; dragging back within Flow does not add it twice.
- Added `flow.moveToTag` to set the tag and remove the task from Flow in one server action, with Flow/star invalidation. If the running head moves, the next queued item inherits the star (or Flow stops if empty); a paused/moved starred task releases its star so it becomes visible in the tag.
- Build passed. Browser dragged a temporary task from Flow into College Task tag: its `tagId` changed, it left Flow, and the original queue/order/running state and star were preserved. Reorder grip also triggered exactly one intercepted reorder request (zero add requests); actual queue unchanged. Temporary tasks 565/566/567 deleted, no leftovers. Screenshot `/tmp/flow-to-tag.png` inspected.

## Request 50 — Pool is not duplicated in My Day
- Open unfiled Pool tasks no longer appear again in the plain My Day task list or loose Overdue list. Existing tag/Flow/star placement behavior remains unchanged.
- Browser test created an open Pool task due today, confirmed exactly one occurrence within the full My Day section and that it belongs to Pool. Temporary tasks 571/572/573 removed by test cleanup. Build passed.

## Request 51 — College HTML Code
- Added College → HTML Code, including header/side navigation and subject flyouts. Dedicated html_codes table and typed htmlCodes oRPC CRUD, with subject validation, keep storage separate from Bubble Chat.
- Bubble Chat-style subject-colored collapsible groups show Name and HTML columns, with inline rename, full source editor, subject selection, search/filter, clipboard copy, and confirmed deletion. Source is kept verbatim as plain text; never injected into the application or executed.
- Subject removal preserves saved HTML in No subject. Additive db:push succeeded; bun run build passed. A separate full frontend tsc check found only existing errors in create-board-task, side-rail, task-editor and queries/star; no new HTML Code errors remain.
- Browser verified create, reload persistence, edit/move subjects, search inside HTML, exact clipboard copy, confirmed delete, and that embedded scripts do not execute. Temporary HTML IDs 1–5 cleaned. Screenshot /tmp/college-html-code.png visually inspected.

## Request 52 — HTML visualization in a new browser tab
- Added Preview in new tab icon to saved rows and Preview button to editor (uses current unsaved source). Dedicated /html-preview/:id viewer lives outside Shell, inside PIN gate, with full-height iframe and Restart toolbar.
- HTML/CSS/JavaScript execute only in sandbox="allow-scripts allow-modals", without allow-same-origin/top-navigation/popups. New tabs use noopener/noreferrer; draft transferred via one-time localStorage to viewer sessionStorage for reload. No database changes.
- bun run build passed. Browser verified saved and unsaved preview tabs, interactive counter and CSS, Restart, reload, no opener, blocked parent DOM and app storage access. Unsaved preview did not modify saved code. Only temporary record created for test was removed. Screenshot /tmp/html-interactive-preview.png inspected.

## Request 53 — College Pool checked by default
- Shared CreateCollegeTask dialog starts with Pool checked (College and Week). API defaults Pool true when subjectId is present, including inline College additions; explicit false still wins. No migration or changes to existing tasks; Board default remains false.
- Browser verified checked dialogs in College and Week, creating checked and manually unchecked tasks, API defaults and opt-out. Temporary records cleaned.

## Request 54 — plain drag/drop Board nesting
- Drag existing title/row whitespace onto another task/subtask to nest it, across themes too. No new handles, symbols, or buttons; only a temporary target outline. Clicking titles still edits, controls retain normal behavior; drag threshold, Escape/cancel, cleanup and cycle exclusion included.
- Dedicated transactional tasks.reparent validates Board-only records and prevents self/descendant cycles. Moves existing record rather than copying, preserves notes/deadlines/completion/steps and descendant parent relationships; entire subtree inherits destination theme.
- Recursive Board rendering/search retains ancestor paths at all depths; task completion/category changes/deletion and cleanup now handle descendants, with optimistic cache and rollback.
- bun run build passed. Separate full frontend tsc has only preexisting errors previously logged (create-board-task, side-rail, task-editor, star), none in new work. Actual browser title dragging verified parent-to-parent, subtask-to-parent and parent-to-subtask; checked persistence/reload, search, data preservation, invalid requests and recursive completion/deletion. Only temporary test IDs 644–659 created and cleaned. Screenshot /tmp/board-plain-nesting.png inspected.

## Request 55 — duplicate-safe additions and reversible nesting
- Board/College inline task and subtask drafts now use synchronously consumed refs before create. Enter followed by blur can save only once; Escape clears draft before closing, so blur cannot accidentally save cancelled input. Existing duplicate user records were not removed.
- Board theme cards accept root drops on their header/whitespace (including Add task area), with no added symbols. Reparent supports parentId=null plus optional destination categoryId; validates themes, preserves subtree, and updates optimistic cache. Dropping back on a task still nests normally.
- Browser tested same-turn Enter+blur with exactly one create request/record in Board subtask, College sub-assignment and main inline task; Escape generated no create. Actual pointer drag nested a parent, restored it via theme empty area, then moved it back to its original theme via header. IDs/notes/deadline/Pool/creation/completion and child relationship survived; reload persisted root state.
- bun run build passed. Temporary test records 661–671 cleaned; /tmp/board-restored-task.png visually inspected. No existing user duplicate or task data changed.

## Request 56 — Add Subtask only for standalone tasks
- Board now shows inline Add Subtask/form and supplies its menu callback only when parentId=null. Stale add drafts are cleared when their parent is nested; submit guards against non-root tasks. Existing descendants remain visible and preserved.
- Build passed. Actual browser drag verified inline/menu actions hidden immediately after nesting and after reload, absent for child rows, retained on destination root, and restored after dragging the task back to standalone. Existing child parentId remained unchanged. Temporary IDs 672–674 removed.

## Request 57 — HTML Code and Bubble Chat six-dot ordering
- Added shared College Links six-dot grip and floating-row feedback to every HTML Code and Bubble Chat row. Dedicated reorder APIs and optimistic hooks reuse sort-order slots within the visible group, preserving hidden rows, other groups, names and verbatim contents. Errors are surfaced with rollback; singleton grips remain inactive.
- bun run build passed. Separate frontend tsc reports only the previously recorded create-board-task, side-rail, task-editor and star errors, none in this feature.
- Actual browser pointer drag moved A below C in both tabs; API order and reload matched B/C/A. Filtered subset tests confirmed every existing row and other-group record unchanged, source/template content intact, singleton behavior and duplicate-ID rejection. Temporary HTML IDs 10–13 and Bubble IDs 20–23 deleted; complete lists restored to original snapshots. Screenshots /tmp/html-grip57.png and /tmp/bubble-grip57.png inspected.

## Request 58 — No Deadline starts closed
- Set the existing No Deadline section in Week to start collapsed. User called it Board; the matching dropdown exists only in Week. No other collapsible sections or task data changed.
- bun run build passed. Browser verified initial aria-expanded=false and absent contents, manual expand/collapse, and collapsed state after reloading from expanded. No data writes.

## Request 59 — College nesting and Week subtask deadlines
- College now shares Board's plain title/row drag, including nesting onto tasks/subtasks and restoration via subject header/whitespace. Transactional reparent and optimistic cache support subject inheritance for entire subtrees, reject cycles/mixed Board-College nesting and validate destination subjects. Root-only Add Subtask/Sub-assignment actions and stale-draft guards match Board. Subject rendering, progress counts and filtered ancestor paths are recursive.
- Week task editor now shows actual descendant tasks separately from Steps, with per-subtask date/time controls and immediate optimistic saving/error rollback. Works for Board and College parents, including deeper descendants; modal gains dialog accessibility labels. Narrowed editor patch type also resolves its previously recorded type error.
- bun run build passed. Separate full frontend tsc has only preexisting create-board-task, side-rail and star errors, none in this feature.
- Browser tests passed actual cross-subject nesting, subtask reparenting, restoration, task-onto-subtask nesting, root-only inline/menu actions, reload, deepest-descendant search, preserved IDs/contents/child relationships, invalid cycle/mixed-tab/subject requests, Week Board/College subtask date edits/clearing and College time edits/clearing, persistence and mobile detail rendering. Board root-only drag regression passed. Temporary IDs 692–708 removed; original task snapshots unchanged. Screenshots /tmp/college-nesting59.png, /tmp/week-subtasks59.png and /tmp/week-subtasks59-mobile.png inspected.

## Request 60 — subtask detail CRUD and hierarchical Pool
- Implemented root-only subtask creation in details, inline rename/status/deadline edits, full child editor navigation/back, confirmed subtree removal.
- Added Pool membership/forest shaping and recursive cards with individual grips. Include open descendants, preserve ancestor context and exclude implicit members from duplicate loose lists. No changes to parent relationships or existing Flow semantics.
- Build and browser tests passed CRUD, root-only Board/College creation, reload, recursive Pool/implicit members, independent child/grandchild/parent Flow drag, ancestor context and mobile details. Latest regression after Request 61 passed again; temporary IDs 755–764 removed and original task/Flow/star snapshots unchanged. Previous test IDs 709–742 were cleaned. Prior separate frontend tsc reported only existing create-board-task, side-rail and star errors.

## Request 61 — deadline-sorted Pool with highlighted dates
- Pool cards and sibling branches sort by earliest remaining actionable task/descendant deadline, with dated branches first and time/title/ID ties. Parent-before-child hierarchy is preserved; context-only ancestors do not alter priority. Display-only, no API/schema or persistent ordering changes.
- Calendar badges show deadline and optional HH:mm: red overdue, amber today, pink upcoming. Context dates also visible; undated labels stay muted.
- bun run build passed (existing large-chunk warning only). Browser response-fixture tests passed branch/sibling/date/time ordering, hierarchy, independent grips, badge colors/weight/time, reload and mobile width; zero database writes and task/Flow/star snapshots unchanged. Desktop/mobile screenshots inspected. Request 60 CRUD and actual Flow-drag regression passed with test-only records cleaned.

## Request 62 — subject/theme highlights in Pool and My Day
- Shared TaskGroupBadge uses live group names and existing pastel colors with dark ink, border and dot. Pool includes subject/theme badges on tasks, subtasks and context ancestors. Plain/tag/star My Day tasks show subject badges; Flow highlights its existing subject/theme labels with wrap-friendly layout. No API/schema/data or deadline-order changes.
- bun run build passed (existing large-chunk warning). Read-only browser fixtures passed correct subject/theme fill/ink, parent/subtask coverage, plain/tag/star/Flow placement, long-name wrapping inside My Day, reload and mobile badge bounds. Desktop/mobile screenshots inspected; actual task/Flow/star/group snapshots unchanged. A whole-page overflow assertion under deliberately long fixture names failed outside the tested Pool/Flow content; scoped My Day badge bounds passed. No unrelated layout changes made.
- Deadline-order regression passed. CRUD/actual independent parent/child/grandchild Flow-drag regression also passed; temporary IDs 766–775 cleaned with original task/Flow/star snapshots restored exactly.

## Request 63 — My Day hide completed tasks
- Added a theme-style Eye/EyeOff pill in My Day header, showing completed hidden/unhidden count. Default visible; independent localStorage preference persists across reload. Filters only completed task/subtask rows from the existing My Day plain list, including today's completions leaving tags. Open tasks, routines, Pool context, weekly calendar and Flow/star semantics are unchanged.
- bun run build passed (existing large-chunk warning only). Actual browser tests passed task/subtask and tagged-completion hide/show, no record changes caused by toggling, independent theme preference, persisted reload, completing while hidden, showing/reopening, and mobile controls. Desktop/mobile screenshots inspected. Temporary IDs 789–792 removed; original task/Flow/star snapshots unchanged.

## Request 64 — quick task/subtask links on Week
- User selected icons in existing lists only, no new link list. Shared TaskLinkAction covers Pool/context, plain/tag/star My Day, Flow, No Deadline, Overdue and day cards. ExternalLink directly opens saved HTTP(S) URL with noopener/noreferrer; empty Link icon opens a small URL/optional-label popover. Explicit duplicate-guarded save uses existing fileUrl/fileLabel, normalizes bare domain URLs and rejects unsafe schemes, surfaces errors. Links remain per-record, never inherited from parent. No backend/schema/queue changes.
- bun run build passed (existing chunk warning). Browser passed surface coverage, direct new-tab opening without detail modal/opener, cancel/invalid input with no writes, save/label/HTTPS normalization, synced calendar occurrence, Flow add, reload, mobile form bounds. Desktop/mobile screenshots inspected. Actual CRUD and independent Flow drag regression passed; deadline sorting, group badges and hide-done regressions passed sequentially. One parallel read-only snapshot check conflicted with the CRUD test's temporary writes; rerun after cleanup passed.
- Test IDs 801–838 cleaned (link, CRUD and hide regression runs); final scripts verified original tasks/Flow/star snapshots exactly preserved after cleanup. Initial link test locator excluded the anchor itself and was corrected; no app issue.

## Request 65 — Flow/star tag handoff and active steps
- Inspect existing moveToTag lifecycle, enable starred drag, route by actual queue/star identity, share active-step labels. Verify build and browser transitions without touching the live queue.
- Implemented starred task grip, queue/star-aware tag routing (including standalone stars), preserved existing running-head handoff, and Flow/ghost active-step labels. No task/step identity or hierarchy changes.
- Build passed. Browser pointer tests with isolated network lifecycle fixtures passed head and starred-card moves, next-slot handoff, empty stop, and step-2 display; live tasks/steps/Flow/star snapshots unchanged. Backend handoff was inspected, not exercised against the live user queue. Quick-link browser regression passed; temporary IDs 846–853 cleaned and original snapshots preserved. Screenshot inspected.

## Request 66 — Monthly College editing and URL-only links
- Wire Monthly College cards to TaskEditor using live ID, remove label UI from row, detail and quick-link controls. Verify real temporary-record edits and regression without changing existing user records.
- Implemented Monthly College task/subtask content buttons opening shared TaskEditor with live ID and parent/child navigation; completion remains separate. Removed optional link labels from Board/College row popovers, shared details and Week quick-link forms/tooltips. Saving a URL writes null fileLabel; no bulk deletion or schema changes, existing URLs intact.
- Build passed (existing chunk-size warning only). Actual browser tests passed Monthly subtask rename, parent navigation, URL edit/normalization, reload persistence; College/Board URL-only link saves and Week quick-link URL-only save. Screenshot inspected. Initial row selector targeted the inner text wrapper and was corrected to full row. Temporary IDs 859–864 cleaned, original tasks/Flow/star snapshots preserved.

## Request 67 — cross-button Flow handoff
- Fix backend Flow removal and star dismissal to advance a running queue; preserve records and paused behavior. Verify real route logic against an isolated local test database plus browser controls.
- Flow remove now releases matching star then reuses queue-completion removal/handoff without touching task completion. Star clear dismisses its queued entry during a running Flow; paused clearing leaves queue intact. Star mutations invalidate Flow alongside star and clearing no longer optimistically flashes an empty slot. Existing tag handoff remains intact.
- Build passed. Real API handlers tested on an isolated SQLite database (test-flow67.ts): head/star crosses, next routine, empty stop, non-head removal, tag moves, paused behavior, preserved task status/identity/hierarchy. Browser fixture tests passed both cross controls with Flow/star refetch, empty state, plus pointer-tag regression and active step labels. Live task/step/Flow/star snapshots unchanged.

## Request 68 — first-step context
- Derive and display step 1 above later steps on Board/College and Week task surfaces, without changing completion, order, or task titles.
- Shared firstStepContext and StepContext show completed first-step text above a later displayed step in Board/College, Week calendar, Pool, Overdue, My Day/star/tags and Flow. No duplicate context before completion, for one-step or plain tasks. Existing data only; Monthly remains title-based.
- Build and browser regression passed: real step 1→2→3, reload, College subtask, and Week calendar/star/Flow (browser fixtures for queue/star only). Screenshot inspected. Temporary IDs 882–897 removed; original task/step/Flow/star snapshots preserved.

## Request 69 — cleaner first-step text
- Removed the “Context:” prefix from the shared renderer. Step 1 is shown verbatim with 12px type, softer foreground, consistent alignment, and natural wrapping; the active step is bolder. Overdue retains truncation and full-text tooltip. No logic, API, or data changes.
- Build passed (existing chunk-size warning). Browser test passed Board progression/reload, College, Week calendar/star/Flow, literal text, and mobile Flow wrap and visual hierarchy. Mobile screenshot inspected; temporary IDs 898–901 cleaned and original snapshots preserved.
- Delivery blocked by the app skill's security check: existing tasks/list returns HTTP 200 without a session. Auth changes were not made as part of this UI request.

## Request 70 — visible first-step highlight
- Styled the shared StepContext with a compact rounded blush background, rose outline and berry text; retained verbatim text, wrapping/truncation, and stronger active-step weight.
- Build and browser regression passed; verified highlight styles, mobile wrapping, and cleanup with an unchanged final task/step/Flow/star snapshot. One intermediate screenshot run had a snapshot mismatch after fixture deletion; final rerun passed. Cropped fixture-only screenshot inspected. Live preview still blocked by existing unauthenticated tasks/list response (200).

## Request 71 — Week tag order
- Reorder existing tag boxes by dragging the tag name, without any added symbols or buttons. A temporary outline previews the destination. Click still opens settings; Alt + arrow keys reorder; saved order is per browser. No API/schema modifications.
- Build passed. Fixture browser test passed desktop pointer and mobile touch, cancel, keyboard, unchanged collapse and settings controls, no extra icon, reload persistence and appending new tags; recorded no writes. Existing Flow/star-to-tag regression passed after updating the old assertion to expect displayed step 1. Live app delivery still blocked by the existing no-session API response (200).
