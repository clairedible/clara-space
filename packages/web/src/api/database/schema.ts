import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

/** Themes / categories a task belongs to (HMDTIF, EC, DS, Lomba, ...). */
export const categories = sqliteTable("categories", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  color: text("color").notNull().default("pink"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

/** College subjects (mata kuliah) — the College tab's own grouping. */
export const subjects = sqliteTable("subjects", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  /** Optional lecturer / class code shown under the subject name. */
  lecturer: text("lecturer"),
  /** Pastel key — College's own colours, independent from Board themes. */
  color: text("color").notNull().default("sky"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export type Subject = typeof subjects.$inferSelect;

/**
 * Weekly class timetable — one row per class meeting. It repeats every week,
 * so only the weekday (0 = Monday) and the clock times are stored.
 */
export const classSlots = sqliteTable("class_slots", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  subjectId: integer("subject_id").notNull(),
  /** 0 = Monday … 6 = Sunday. */
  dayOfWeek: integer("day_of_week").notNull(),
  /** HH:MM (24h). */
  startTime: text("start_time").notNull(),
  endTime: text("end_time"),
  room: text("room"),
  notes: text("notes"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export type ClassSlot = typeof classSlots.$inferSelect;

/** What a subject covered in a given week — one note per subject per week. */
export const weekTopics = sqliteTable("week_topics", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  subjectId: integer("subject_id").notNull(),
  /** Monday of that week, YYYY-MM-DD. */
  weekStart: text("week_start").notNull(),
  topic: text("topic").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export type WeekTopic = typeof weekTopics.$inferSelect;

/**
 * College day markers — "kuis hari ini", "praktikum diganti", ... They live
 * apart from the main `marks` table so the College tab stays self-contained.
 */
export const collegeMarks = sqliteTable("college_marks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  label: text("label").notNull(),
  /** YYYY-MM-DD. */
  date: text("date").notNull(),
  /** quiz | exam | assignment | note */
  kind: text("kind").notNull().default("note"),
  subjectId: integer("subject_id"),
  /** What the quiz / exam covers — chapters, topics, pages. Free text. */
  material: text("material"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export type CollegeMark = typeof collegeMarks.$inferSelect;

/**
 * Tags — a free cross-cutting label for tasks and subtasks ("Whatsapp",
 * "Home", ...). Independent from Board themes and College subjects: a tag can
 * sit on any task in either tab, and clicking it filters the cards in place.
 */
export const tags = sqliteTable("tags", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  /** Pastel key from lib/palette. */
  color: text("color").notNull().default("lilac"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export type Tag = typeof tags.$inferSelect;

/** Tasks and subtasks. A subtask is a task with `parentId` set. */
export const tasks = sqliteTable("tasks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  parentId: integer("parent_id"),
  categoryId: integer("category_id"),
  /** Set when the task belongs to the College tab instead of the Board. */
  subjectId: integer("subject_id"),
  /** Optional single tag — set per task and per subtask, used for sorting. */
  tagId: integer("tag_id"),
  /** Stored as YYYY-MM-DD to stay timezone-proof. */
  deadline: text("deadline"),
  /** Optional local wall-clock time, HH:mm (no timezone conversion). */
  deadlineTime: text("deadline_time"),
  /** not_yet | in_progress | done */
  status: text("status").notNull().default("not_yet"),
  done: integer("done", { mode: "boolean" }).notNull().default(false),
  /** When the task was checked off — drives the 1-week auto-cleanup. */
  doneAt: integer("done_at", { mode: "timestamp" }),
  /** Keep this task out of the Week tab until its deadline day arrives. */
  hideUntilDue: integer("hide_until_due", { mode: "boolean" })
    .notNull()
    .default(false),
  /**
   * "Pool": work that can be chipped away at a bit at a time, so it shows up
   * in My Day every day instead of waiting for its deadline. Set on College
   * assignments and Board tasks alike.
   */
  pool: integer("pool", { mode: "boolean" }).notNull().default(false),
  notes: text("notes"),
  fileUrl: text("file_url"),
  fileLabel: text("file_label"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export type Category = typeof categories.$inferSelect;
export type Task = typeof tasks.$inferSelect;

/** Calendar events. A row with no `startTime` is an all-day event. */
export const events = sqliteTable("events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  /** Stored as YYYY-MM-DD to stay timezone-proof. */
  date: text("date").notNull(),
  /** HH:MM (24h) or null for a full-day event. */
  startTime: text("start_time"),
  /** HH:MM (24h), optional even when startTime is set. */
  endTime: text("end_time"),
  categoryId: integer("category_id"),
  location: text("location"),
  notes: text("notes"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export type Event = typeof events.$inferSelect;

/** Saved links, grouped by theme. */
export const links = sqliteTable("links", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  url: text("url").notNull(),
  categoryId: integer("category_id"),
  /** Set when the link belongs to a College subject instead of a Board theme. */
  subjectId: integer("subject_id"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export type LinkItem = typeof links.$inferSelect;

/**
 * Day marks — a plain "this happened today" stamp (changed the sheets,
 * did laundry, ...). No time, no duration, unlike an event.
 */
export const marks = sqliteTable("marks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  label: text("label").notNull(),
  /** Stored as YYYY-MM-DD to stay timezone-proof. */
  date: text("date").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export type Mark = typeof marks.$inferSelect;

/**
 * Bubble Chat — reusable WhatsApp broadcast templates ("jarkoman"),
 * grouped by theme. The body is stored verbatim: line breaks and emoji
 * are never touched so it can be copy-pasted straight into WhatsApp.
 */
export const bubbles = sqliteTable("bubbles", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  body: text("body").notNull(),
  categoryId: integer("category_id"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export type Bubble = typeof bubbles.$inferSelect;

/** HTML source saved verbatim, independently of Bubble Chat. */
export const htmlCodes = sqliteTable("html_codes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  html: text("html").notNull(),
  subjectId: integer("subject_id"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});
export type HtmlCode = typeof htmlCodes.$inferSelect;

/**
 * Routines — recurring chores that stay hidden until their due date.
 * `nextDue` is the only date the UI cares about; completing a routine rolls
 * it forward by `interval` × `unit`.
 */
export const routines = sqliteTable("routines", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  categoryId: integer("category_id"),
  /** Optional single My Day tag, shared with tasks. */
  tagId: integer("tag_id"),
  /** "day" | "week" | "month" */
  unit: text("unit").notNull().default("week"),
  /** Repeat every N units. */
  interval: integer("interval").notNull().default(1),
  /** Next occurrence, YYYY-MM-DD. */
  nextDue: text("next_due").notNull(),
  lastDoneAt: text("last_done_at"),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export type Routine = typeof routines.$inferSelect;

/**
 * Optional steps inside a task or subtask ("return paket" → "membungkus
 * paket" → "mengirim paket"). A task with zero steps behaves like a plain
 * checkbox; with steps, the first unfinished one is the current step and the
 * task only completes once every step is done.
 */
export const taskSteps = sqliteTable("task_steps", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  taskId: integer("task_id").notNull(),
  label: text("label").notNull(),
  done: integer("done", { mode: "boolean" }).notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export type TaskStep = typeof taskSteps.$inferSelect;

/**
 * Optional steps inside a routine, exactly like task steps ("nyapu" → "ngepel"
 * → "buang sampah"). A routine with zero steps stays a plain tick; with steps,
 * ticking it advances one step at a time and the routine only completes — and
 * reschedules — once the last step is ticked. Completing resets every step so
 * the next occurrence starts fresh.
 */
export const routineSteps = sqliteTable("routine_steps", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  routineId: integer("routine_id").notNull(),
  label: text("label").notNull(),
  done: integer("done", { mode: "boolean" }).notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export type RoutineStep = typeof routineSteps.$inferSelect;

/**
 * The single starred item of My Day — one task or routine, no more. The table
 * holds at most one row (id is always 1); starring something new overwrites it,
 * so "only one star" is enforced by the storage itself.
 */
export const dayStar = sqliteTable("day_star", {
  id: integer("id").primaryKey(),
  /** "task" | "routine" */
  kind: text("kind").notNull(),
  refId: integer("ref_id").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export type DayStar = typeof dayStar.$inferSelect;

/**
 * The Flow queue — an ordered line of tasks and routines to work through one
 * at a time. Drop them in, press Run, and the head of the queue wears the day
 * star; finishing it pops the queue and stars whatever is next.
 */
export const flowItems = sqliteTable("flow_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  /** "task" | "routine" */
  kind: text("kind").notNull().default("task"),
  /** Task or routine id, depending on `kind` (column kept as task_id). */
  refId: integer("task_id").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export type FlowItem = typeof flowItems.$inferSelect;

/**
 * Whether the Flow queue is running. One row (id is always 1): running means
 * every completed head hands the star to the next task automatically, and the
 * queue stops on its own once it runs dry.
 */
export const flowState = sqliteTable("flow_state", {
  id: integer("id").primaryKey(),
  running: integer("running", { mode: "boolean" }).notNull().default(false),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export type FlowState = typeof flowState.$inferSelect;

/**
 * Which header tabs are switched on. One row per tab; a missing row means the
 * tab is enabled, so a fresh space starts with everything visible.
 */
export const tabSettings = sqliteTable("tab_settings", {
  /** The tab's URL path, e.g. "/board". */
  tabKey: text("tab_key").primaryKey(),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export type TabSetting = typeof tabSettings.$inferSelect;
