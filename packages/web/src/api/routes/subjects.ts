import { z } from "zod";
import { asc, eq, inArray, sql } from "drizzle-orm";
import { ORPCError } from "@orpc/server";
import { base } from "../__core/app";
import { db } from "../database";
import * as schema from "../database/schema";

/** First run gets one starter subject so the College tab is never empty. */
const DEFAULT_SUBJECTS = [{ name: "ASD", sortOrder: 0, color: "sky" }];

/** College picks its own colours, cycling through the pastel set. */
const SUBJECT_COLORS = ["sky", "lilac", "mint", "peach", "butter", "blush", "sage", "sand", "pink", "stone"];

async function ensureSeed() {
  const [row] = await db.select({ count: sql<number>`count(*)` }).from(schema.subjects);
  if (!row || Number(row.count) > 0) return;
  await db.insert(schema.subjects).values(DEFAULT_SUBJECTS);
}

export const subjects = {
  list: base.handler(async () => {
    await ensureSeed();
    return db
      .select()
      .from(schema.subjects)
      .orderBy(asc(schema.subjects.sortOrder), asc(schema.subjects.id));
  }),

  create: base
    .input(
      z.object({
        name: z.string().min(1).max(80),
        lecturer: z.string().max(120).nullable().optional(),
        color: z.string().max(20).optional(),
      }),
    )
    .handler(async ({ input }) => {
      const [count] = await db
        .select({ value: sql<number>`count(*)` })
        .from(schema.subjects);
      const [max] = await db
        .select({ value: sql<number>`coalesce(max(sort_order), -1)` })
        .from(schema.subjects);
      const [created] = await db
        .insert(schema.subjects)
        .values({
          name: input.name.trim(),
          lecturer: input.lecturer?.trim() || null,
          color:
            input.color ??
            SUBJECT_COLORS[Number(count?.value ?? 0) % SUBJECT_COLORS.length],
          sortOrder: Number(max?.value ?? -1) + 1,
        })
        .returning();
      return created;
    }),

  update: base
    .input(
      z.object({
        id: z.number(),
        name: z.string().min(1).max(80).optional(),
        lecturer: z.string().max(120).nullable().optional(),
        color: z.string().max(20).optional(),
        sortOrder: z.number().optional(),
      }),
    )
    .handler(async ({ input }) => {
      const { id, ...patch } = input;
      const values: Partial<typeof schema.subjects.$inferInsert> = { ...patch };
      if (values.name !== undefined) values.name = values.name.trim();
      if (patch.lecturer !== undefined) values.lecturer = patch.lecturer?.trim() || null;
      const [updated] = await db
        .update(schema.subjects)
        .set(values)
        .where(eq(schema.subjects.id, id))
        .returning();
      if (!updated) throw new ORPCError("NOT_FOUND", { message: "Subject not found" });
      return updated;
    }),

  reorder: base
    .input(z.object({ ids: z.array(z.number()) }))
    .handler(async ({ input }) => {
      await Promise.all(
        input.ids.map((id, index) =>
          db
            .update(schema.subjects)
            .set({ sortOrder: index })
            .where(eq(schema.subjects.id, id)),
        ),
      );
      return { ids: input.ids };
    }),

  /** Move one subject one slot up or down. */
  move: base
    .input(z.object({ id: z.number(), direction: z.enum(["up", "down"]) }))
    .handler(async ({ input }) => {
      const all = await db
        .select()
        .from(schema.subjects)
        .orderBy(asc(schema.subjects.sortOrder), asc(schema.subjects.id));
      const index = all.findIndex((s) => s.id === input.id);
      if (index === -1) throw new ORPCError("NOT_FOUND", { message: "Subject not found" });
      const target = input.direction === "up" ? index - 1 : index + 1;
      if (target < 0 || target >= all.length) return { ids: all.map((s) => s.id) };
      const ordered = [...all];
      const [moved] = ordered.splice(index, 1);
      ordered.splice(target, 0, moved);
      await Promise.all(
        ordered.map((s, i) =>
          db
            .update(schema.subjects)
            .set({ sortOrder: i })
            .where(eq(schema.subjects.id, s.id)),
        ),
      );
      return { ids: ordered.map((s) => s.id) };
    }),

  /**
   * Deleting a subject keeps its assignments — they fall back to the
   * "No subject" group inside the College tab, never to the Board.
   */
  remove: base.input(z.object({ id: z.number() })).handler(async ({ input }) => {
    await db
      .update(schema.tasks)
      .set({ subjectId: 0 })
      .where(eq(schema.tasks.subjectId, input.id));
    await db.update(schema.htmlCodes).set({ subjectId: null }).where(eq(schema.htmlCodes.subjectId, input.id));
    await db.delete(schema.subjects).where(eq(schema.subjects.id, input.id));
    return { id: input.id };
  }),

  /** Delete a subject together with every assignment (and step) inside it. */
  removeWithTasks: base
    .input(z.object({ id: z.number() }))
    .handler(async ({ input }) => {
      const owned = await db
        .select({ id: schema.tasks.id })
        .from(schema.tasks)
        .where(eq(schema.tasks.subjectId, input.id));
      const ids = owned.map((t) => t.id);
      if (ids.length > 0) {
        const children = await db
          .select({ id: schema.tasks.id })
          .from(schema.tasks)
          .where(inArray(schema.tasks.parentId, ids));
        const all = [...new Set([...ids, ...children.map((c) => c.id)])];
        await db.delete(schema.taskSteps).where(inArray(schema.taskSteps.taskId, all));
        await db.delete(schema.tasks).where(inArray(schema.tasks.id, all));
      }
      await db.update(schema.htmlCodes).set({ subjectId: null }).where(eq(schema.htmlCodes.subjectId, input.id));
    await db.delete(schema.subjects).where(eq(schema.subjects.id, input.id));
      return { id: input.id, taskIds: ids };
    }),
};
