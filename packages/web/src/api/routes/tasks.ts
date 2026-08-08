import { z } from "zod";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { ORPCError } from "@orpc/server";
import { base } from "../__core/app";
import { db } from "../database";
import * as schema from "../database/schema";

const statusSchema = z.enum(["not_yet", "in_progress", "done"]);

const nullableText = z.string().nullable().optional();

async function getTask(id: number) {
  const [task] = await db.select().from(schema.tasks).where(eq(schema.tasks.id, id));
  if (!task) throw new ORPCError("NOT_FOUND", { message: "Task not found" });
  return task;
}

async function nextSortOrder(parentId: number | null, categoryId: number | null) {
  const [max] = await db
    .select({ value: sql<number>`coalesce(max(sort_order), -1)` })
    .from(schema.tasks)
    .where(
      and(
        parentId === null
          ? sql`parent_id is null`
          : eq(schema.tasks.parentId, parentId),
        parentId === null
          ? categoryId === null
            ? sql`category_id is null`
            : eq(schema.tasks.categoryId, categoryId)
          : sql`1 = 1`,
      ),
    );
  return Number(max?.value ?? -1) + 1;
}

export const tasks = {
  list: base.handler(() =>
    db
      .select()
      .from(schema.tasks)
      .orderBy(asc(schema.tasks.sortOrder), asc(schema.tasks.id)),
  ),

  create: base
    .input(
      z.object({
        title: z.string().min(1).max(300),
        parentId: z.number().nullable().optional(),
        categoryId: z.number().nullable().optional(),
        deadline: nullableText,
        status: statusSchema.optional(),
        notes: nullableText,
        fileUrl: nullableText,
        fileLabel: nullableText,
      }),
    )
    .handler(async ({ input }) => {
      const parentId = input.parentId ?? null;
      let categoryId = input.categoryId ?? null;

      // Subtasks always live in their parent's theme.
      if (parentId !== null) {
        const parent = await getTask(parentId);
        categoryId = parent.categoryId;
      }

      const [created] = await db
        .insert(schema.tasks)
        .values({
          title: input.title.trim(),
          parentId,
          categoryId,
          deadline: input.deadline ?? null,
          status: input.status ?? "not_yet",
          done: input.status === "done",
          notes: input.notes ?? null,
          fileUrl: input.fileUrl ?? null,
          fileLabel: input.fileLabel ?? null,
          sortOrder: await nextSortOrder(parentId, categoryId),
        })
        .returning();
      return created;
    }),

  update: base
    .input(
      z.object({
        id: z.number(),
        title: z.string().min(1).max(300).optional(),
        categoryId: z.number().nullable().optional(),
        deadline: nullableText,
        status: statusSchema.optional(),
        done: z.boolean().optional(),
        notes: nullableText,
        fileUrl: nullableText,
        fileLabel: nullableText,
      }),
    )
    .handler(async ({ input }) => {
      const { id, ...patch } = input;
      const current = await getTask(id);

      const values: Partial<typeof schema.tasks.$inferInsert> = { ...patch };
      if (values.title !== undefined) values.title = values.title.trim();

      // Keep checkbox and status in sync, in both directions.
      if (patch.done !== undefined && patch.status === undefined) {
        values.status = patch.done
          ? "done"
          : current.status === "done"
            ? "not_yet"
            : current.status;
      }
      if (patch.status !== undefined && patch.done === undefined) {
        values.done = patch.status === "done";
      }

      const [updated] = await db
        .update(schema.tasks)
        .set(values)
        .where(eq(schema.tasks.id, id))
        .returning();

      // Moving a parent to another theme moves its subtasks too.
      if (patch.categoryId !== undefined && current.parentId === null) {
        await db
          .update(schema.tasks)
          .set({ categoryId: patch.categoryId ?? null })
          .where(eq(schema.tasks.parentId, id));
      }

      // Ticking a parent ticks its subtasks.
      if (patch.done === true && current.parentId === null) {
        await db
          .update(schema.tasks)
          .set({ done: true, status: "done" })
          .where(eq(schema.tasks.parentId, id));
      }

      return updated;
    }),

  remove: base.input(z.object({ id: z.number() })).handler(async ({ input }) => {
    const children = await db
      .select({ id: schema.tasks.id })
      .from(schema.tasks)
      .where(eq(schema.tasks.parentId, input.id));
    const ids = [input.id, ...children.map((c) => c.id)];
    await db.delete(schema.tasks).where(inArray(schema.tasks.id, ids));
    return { ids };
  }),

  reorder: base
    .input(z.object({ ids: z.array(z.number()) }))
    .handler(async ({ input }) => {
      await Promise.all(
        input.ids.map((id, index) =>
          db.update(schema.tasks).set({ sortOrder: index }).where(eq(schema.tasks.id, id)),
        ),
      );
      return { ok: true };
    }),

  clearDone: base.handler(async () => {
    const done = await db
      .select({ id: schema.tasks.id })
      .from(schema.tasks)
      .where(eq(schema.tasks.done, true));
    const ids = done.map((d) => d.id);
    if (ids.length === 0) return { ids: [] };
    await db.delete(schema.tasks).where(inArray(schema.tasks.id, ids));
    return { ids };
  }),
};
