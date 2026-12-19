import { z } from "zod";
import { and, asc, eq, inArray, lt, sql } from "drizzle-orm";
import { ORPCError } from "@orpc/server";
import { base } from "../__core/app";
import { db } from "../database";
import * as schema from "../database/schema";
import { clearStarIfMatches } from "./star";
import { flowTaskFinished } from "./flow";
import { taskTreeIds } from "./task-tree";

const statusSchema = z.enum(["not_yet", "in_progress", "done"]);

const nullableText = z.string().nullable().optional();

async function getTask(id: number) {
  const [task] = await db
    .select()
    .from(schema.tasks)
    .where(eq(schema.tasks.id, id));
  if (!task) throw new ORPCError("NOT_FOUND", { message: "Task not found" });
  return task;
}

async function nextSortOrder(
  parentId: number | null,
  categoryId: number | null,
) {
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

/**
 * Reopening a completed task should leave its final step pending again, so the
 * task has a current step to work on instead of looking finished.
 */
async function reopenLastStep(taskId: number) {
  const steps = await db
    .select()
    .from(schema.taskSteps)
    .where(eq(schema.taskSteps.taskId, taskId))
    .orderBy(asc(schema.taskSteps.sortOrder), asc(schema.taskSteps.id));
  if (steps.length === 0 || steps.some((s) => !s.done)) return;
  const last = steps[steps.length - 1];
  await db
    .update(schema.taskSteps)
    .set({ done: false })
    .where(eq(schema.taskSteps.id, last.id));

  // Earlier steps are still done, so the task is mid-flight, not untouched.
  if (steps.length > 1) {
    await db
      .update(schema.tasks)
      .set({ status: "in_progress", done: false, doneAt: null })
      .where(eq(schema.tasks.id, taskId));
  }
}

/** Tasks checked off longer than this are cleaned up automatically. */
const DONE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Delete tasks that have been done for at least a week, together with their
 * subtasks and steps. Runs lazily whenever the board is read.
 */
async function purgeOldDone() {
  const cutoff = new Date(Date.now() - DONE_TTL_MS);
  const stale = await db
    .select({ id: schema.tasks.id })
    .from(schema.tasks)
    .where(
      and(
        eq(schema.tasks.done, true),
        lt(schema.tasks.doneAt, cutoff),
        // College assignments are kept as a record and never auto-deleted.
        sql`subject_id is null`,
      ),
    );
  if (stale.length === 0) return;

  const ids = stale.map((t) => t.id);
  const all = taskTreeIds(await db.select().from(schema.tasks), ids);

  await db
    .delete(schema.taskSteps)
    .where(inArray(schema.taskSteps.taskId, all));
  await db.delete(schema.tasks).where(inArray(schema.tasks.id, all));
  await clearStarIfMatches("task", all);
  await flowTaskFinished(all);
}

export const tasks = {
  list: base.handler(async () => {
    await purgeOldDone();
    return db
      .select()
      .from(schema.tasks)
      .orderBy(asc(schema.tasks.sortOrder), asc(schema.tasks.id));
  }),

  create: base
    .input(
      z.object({
        title: z.string().min(1).max(300),
        parentId: z.number().nullable().optional(),
        categoryId: z.number().nullable().optional(),
        subjectId: z.number().nullable().optional(),
        tagId: z.number().nullable().optional(),
        deadline: nullableText,
        deadlineTime: z
          .string()
          .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
          .nullable()
          .optional(),
        status: statusSchema.optional(),
        hideUntilDue: z.boolean().optional(),
        pool: z.boolean().optional(),
        notes: nullableText,
        fileUrl: nullableText,
        fileLabel: nullableText,
      }),
    )
    .handler(async ({ input }) => {
      const parentId = input.parentId ?? null;
      let categoryId = input.categoryId ?? null;
      let subjectId = input.subjectId ?? null;

      // Subtasks always live in their parent's theme / subject.
      if (parentId !== null) {
        const parent = await getTask(parentId);
        categoryId = parent.categoryId;
        subjectId = parent.subjectId;
      }

      const [created] = await db
        .insert(schema.tasks)
        .values({
          title: input.title.trim(),
          parentId,
          categoryId,
          subjectId,
          tagId: input.tagId ?? null,
          deadline: input.deadline ?? null,
          deadlineTime: input.deadline ? (input.deadlineTime ?? null) : null,
          status: input.status ?? "not_yet",
          done: input.status === "done",
          doneAt: input.status === "done" ? new Date() : null,
          hideUntilDue: input.hideUntilDue ?? false,
          pool: input.pool ?? (subjectId !== null),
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
        subjectId: z.number().nullable().optional(),
        tagId: z.number().nullable().optional(),
        deadline: nullableText,
        deadlineTime: z
          .string()
          .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
          .nullable()
          .optional(),
        status: statusSchema.optional(),
        done: z.boolean().optional(),
        hideUntilDue: z.boolean().optional(),
        pool: z.boolean().optional(),
        notes: nullableText,
        fileUrl: nullableText,
        fileLabel: nullableText,
      }),
    )
    .handler(async ({ input }) => {
      const { id, ...patch } = input;
      const current = await getTask(id);
      const subtree = taskTreeIds(await db.select().from(schema.tasks), [id]);
      const descendants = subtree.filter((taskId) => taskId !== id);

      const values: Partial<typeof schema.tasks.$inferInsert> = { ...patch };
      if (values.title !== undefined) values.title = values.title.trim();
      if (patch.deadline === null) values.deadlineTime = null;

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

      // Stamp / clear the completion time — the auto-cleanup counts from here.
      if (values.done !== undefined && values.done !== current.done) {
        values.doneAt = values.done ? new Date() : null;
      }

      const [updated] = await db
        .update(schema.tasks)
        .set(values)
        .where(eq(schema.tasks.id, id))
        .returning();

      // Moving a parent to another theme moves its subtasks too.
      if (patch.categoryId !== undefined && descendants.length > 0) {
        await db
          .update(schema.tasks)
          .set({ categoryId: patch.categoryId ?? null })
          .where(inArray(schema.tasks.id, descendants));
      }

      // Moving a parent to another subject moves its subtasks too.
      if (patch.subjectId !== undefined && descendants.length > 0) {
        await db
          .update(schema.tasks)
          .set({ subjectId: patch.subjectId ?? null })
          .where(inArray(schema.tasks.id, descendants));
      }

      // Ticking a parent ticks its subtasks.
      if (values.done === true && descendants.length > 0) {
        await db
          .update(schema.tasks)
          .set({ done: true, status: "done", doneAt: new Date() })
          .where(inArray(schema.tasks.id, descendants));
      }

      // Steps follow the task's checkbox.
      const nowDone = updated?.done ?? current.done;
      if (patch.done !== undefined || patch.status !== undefined) {
        const ids = nowDone ? subtree : [id];
        if (nowDone) {
          // Completing a task completes everything left inside it.
          await db
            .update(schema.taskSteps)
            .set({ done: true })
            .where(inArray(schema.taskSteps.taskId, ids));
        } else {
          // Reopening a task reopens its last step, so it becomes current again.
          await reopenLastStep(id);
        }
        // Finishing the starred task frees the star for the next thing —
        // and, while Flow is running, hands it to the next task in the queue.
        if (nowDone) {
          await clearStarIfMatches("task", ids);
          await flowTaskFinished(ids);
        }
      }

      return updated;
    }),

  remove: base
    .input(z.object({ id: z.number() }))
    .handler(async ({ input }) => {
      const ids = taskTreeIds(await db.select().from(schema.tasks), [input.id]);
      await db
        .delete(schema.taskSteps)
        .where(inArray(schema.taskSteps.taskId, ids));
      await db.delete(schema.tasks).where(inArray(schema.tasks.id, ids));
      await clearStarIfMatches("task", ids);
      await flowTaskFinished(ids);
      return { ids };
    }),

  reparent: base
    .input(z.object({ id: z.number().int(), parentId: z.number().int().nullable(), categoryId: z.number().int().nullable().optional(), subjectId: z.number().int().optional() }))
    .handler(async ({ input }) => db.transaction(async (tx) => {
      const all = await tx.select().from(schema.tasks);
      const task = all.find((t) => t.id === input.id);
      const parent = input.parentId === null ? null : all.find((t) => t.id === input.parentId);
      if (!task || (input.parentId !== null && !parent))
        throw new ORPCError("NOT_FOUND", { message: "Task not found" });
      const isCollege = task.subjectId !== null;
      if (parent && (parent.subjectId !== null) !== isCollege)
        throw new ORPCError("BAD_REQUEST", { message: "Board and College tasks cannot be nested together" });
      if ((!isCollege && input.subjectId !== undefined) || (isCollege && input.categoryId !== undefined))
        throw new ORPCError("BAD_REQUEST", { message: "Use the task's own theme or subject" });
      const subtree = taskTreeIds(all, [task.id]);
      if (parent && subtree.includes(parent.id))
        throw new ORPCError("BAD_REQUEST", { message: "A task cannot be placed inside itself or its descendants" });
      const categoryId = parent ? parent.categoryId : input.categoryId !== undefined ? input.categoryId : task.categoryId;
      const subjectId = parent ? parent.subjectId : input.subjectId !== undefined ? input.subjectId : task.subjectId;
      // Zero is the existing College "No subject" sentinel, not a Board task.
      if (!parent && input.subjectId !== undefined && input.subjectId !== 0) {
        const [subject] = await tx.select().from(schema.subjects).where(eq(schema.subjects.id, input.subjectId));
        if (!subject) throw new ORPCError("NOT_FOUND", { message: "Subject not found" });
      }
      if (!parent && input.categoryId != null) {
        const [category] = await tx.select().from(schema.categories).where(eq(schema.categories.id, input.categoryId));
        if (!category) throw new ORPCError("NOT_FOUND", { message: "Theme not found" });
      }
      const parentId = parent?.id ?? null;
      const siblings = all.filter((t) => t.parentId === parentId && (parentId !== null || (t.categoryId === categoryId && t.subjectId === subjectId)));
      const sortOrder = Math.max(-1, ...siblings.map((t) => t.sortOrder)) + 1;
      await tx.update(schema.tasks).set({ categoryId, subjectId }).where(inArray(schema.tasks.id, subtree));
      const [updated] = await tx.update(schema.tasks)
        .set({ parentId, sortOrder })
        .where(eq(schema.tasks.id, task.id)).returning();
      return updated;
    })),

  reorder: base
    .input(z.object({ ids: z.array(z.number()) }))
    .handler(async ({ input }) => {
      await Promise.all(
        input.ids.map((id, index) =>
          db
            .update(schema.tasks)
            .set({ sortOrder: index })
            .where(eq(schema.tasks.id, id)),
        ),
      );
      return { ok: true };
    }),

  clearDone: base.handler(async () => {
    const done = await db
      .select({ id: schema.tasks.id })
      .from(schema.tasks)
      .where(eq(schema.tasks.done, true));
    const ids = taskTreeIds(await db.select().from(schema.tasks), done.map((d) => d.id));
    if (ids.length === 0) return { ids: [] };
    await db
      .delete(schema.taskSteps)
      .where(inArray(schema.taskSteps.taskId, ids));
    await db.delete(schema.tasks).where(inArray(schema.tasks.id, ids));
    await clearStarIfMatches("task", ids);
    await flowTaskFinished(ids);
    return { ids };
  }),
};
