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

/** Tasks and subtasks. A subtask is a task with `parentId` set. */
export const tasks = sqliteTable("tasks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  parentId: integer("parent_id"),
  categoryId: integer("category_id"),
  /** Stored as YYYY-MM-DD to stay timezone-proof. */
  deadline: text("deadline"),
  /** not_yet | in_progress | done */
  status: text("status").notNull().default("not_yet"),
  done: integer("done", { mode: "boolean" }).notNull().default(false),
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
