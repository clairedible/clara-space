import { z } from "zod";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { ORPCError } from "@orpc/server";
import { base } from "../__core/app";
import { db } from "../database";
import * as schema from "../database/schema";
import { clearStarIfMatches } from "./star";
import { flowTaskFinished } from "./flow";

async function getStep(id: number) {
  const [step] = await db
    .select()
    .from(schema.taskSteps)
    .where(eq(schema.taskSteps.id, id));
  if (!step) throw new ORPCError("NOT_FOUND", { message: "Step not found" });
  return step;
}

async function nextSortOrder(taskId: number) {
  const [max] = await db
    .select({ value: sql<number>`coalesce(max(sort_order), -1)` })
    .from(schema.taskSteps)
    .where(eq(schema.taskSteps.taskId, taskId));
  return Number(max?.value ?? -1) + 1;
}

/**
 * A task with steps is done only when every step is done. Keeps the task's
 * `done` + `status` in sync after any step change.
 */
async function syncTask(taskId: number) {
  const steps = await db
    .select()
    .from(schema.taskSteps)
    .where(eq(schema.taskSteps.taskId, taskId));
  if (steps.length === 0) return;

  const [task] = await db
    .select()
    .from(schema.tasks)
    .where(eq(schema.tasks.id, taskId));
  if (!task) return;

  const allDone = steps.every((s) => s.done);
  const anyDone = steps.some((s) => s.done);

  if (allDone && !task.done) {
    await db
      .update(schema.tasks)
      .set({ done: true, status: "done", doneAt: new Date() })
      .where(eq(schema.tasks.id, taskId));
    // Working through the last step finishes the task, so the star is free —
    // and Flow, if running, moves on to the next task in the queue.
    await clearStarIfMatches("task", [taskId]);
    await flowTaskFinished([taskId]);
    return;
  }
  if (!allDone && task.done) {
    await db
      .update(schema.tasks)
      .set({
        done: false,
        status: anyDone ? "in_progress" : "not_yet",
        doneAt: null,
      })
      .where(eq(schema.tasks.id, taskId));
    return;
  }
  // Started working through the steps — reflect that in the status pill.
  if (!allDone && anyDone && task.status === "not_yet") {
    await db
      .update(schema.tasks)
      .set({ status: "in_progress" })
      .where(eq(schema.tasks.id, taskId));
  }
}

export const steps = {
  list: base.handler(() =>
    db
      .select()
      .from(schema.taskSteps)
      .orderBy(asc(schema.taskSteps.sortOrder), asc(schema.taskSteps.id)),
  ),

  create: base
    .input(
      z.object({
        taskId: z.number(),
        label: z.string().min(1).max(300),
      }),
    )
    .handler(async ({ input }) => {
      const [task] = await db
        .select()
        .from(schema.tasks)
        .where(eq(schema.tasks.id, input.taskId));
      if (!task)
        throw new ORPCError("NOT_FOUND", { message: "Task not found" });

      // The task itself is step 1, so the first step someone writes is step 2:
      // seed a step carrying the task's own title before adding theirs.
      const existing = await db
        .select({ id: schema.taskSteps.id })
        .from(schema.taskSteps)
        .where(eq(schema.taskSteps.taskId, input.taskId));
      if (existing.length === 0) {
        await db.insert(schema.taskSteps).values({
          taskId: input.taskId,
          label: task.title,
          done: task.done,
          sortOrder: 0,
        });
      }

      const [created] = await db
        .insert(schema.taskSteps)
        .values({
          taskId: input.taskId,
          label: input.label.trim(),
          sortOrder: await nextSortOrder(input.taskId),
        })
        .returning();

      // A fresh unfinished step means the task can no longer be complete.
      await syncTask(input.taskId);
      return created;
    }),

  update: base
    .input(
      z.object({
        id: z.number(),
        label: z.string().min(1).max(300).optional(),
        done: z.boolean().optional(),
      }),
    )
    .handler(async ({ input }) => {
      const { id, ...patch } = input;
      const current = await getStep(id);

      const values: Partial<typeof schema.taskSteps.$inferInsert> = {
        ...patch,
      };
      if (values.label !== undefined) values.label = values.label.trim();

      const [updated] = await db
        .update(schema.taskSteps)
        .set(values)
        .where(eq(schema.taskSteps.id, id))
        .returning();

      if (patch.done !== undefined) await syncTask(current.taskId);
      return updated;
    }),

  remove: base
    .input(z.object({ id: z.number() }))
    .handler(async ({ input }) => {
      const current = await getStep(input.id);
      await db
        .delete(schema.taskSteps)
        .where(eq(schema.taskSteps.id, input.id));
      await syncTask(current.taskId);
      return { id: input.id, taskId: current.taskId };
    }),

  reorder: base
    .input(z.object({ taskId: z.number(), ids: z.array(z.number()) }))
    .handler(async ({ input }) => {
      await Promise.all(
        input.ids.map((id, index) =>
          db
            .update(schema.taskSteps)
            .set({ sortOrder: index })
            .where(
              and(
                eq(schema.taskSteps.id, id),
                eq(schema.taskSteps.taskId, input.taskId),
              ),
            ),
        ),
      );
      return { ok: true };
    }),

  /** Tick the current (first unfinished) step; the next one becomes current. */
  advance: base
    .input(z.object({ taskId: z.number() }))
    .handler(async ({ input }) => {
      const all = await db
        .select()
        .from(schema.taskSteps)
        .where(eq(schema.taskSteps.taskId, input.taskId))
        .orderBy(asc(schema.taskSteps.sortOrder), asc(schema.taskSteps.id));
      const current = all.find((s) => !s.done);
      if (!current) return { stepId: null };

      await db
        .update(schema.taskSteps)
        .set({ done: true })
        .where(eq(schema.taskSteps.id, current.id));
      await syncTask(input.taskId);
      return { stepId: current.id };
    }),

  /** Untick every step of a task — used when a completed task is reopened. */
  resetForTasks: base
    .input(z.object({ taskIds: z.array(z.number()) }))
    .handler(async ({ input }) => {
      if (input.taskIds.length === 0) return { ok: true };
      await db
        .update(schema.taskSteps)
        .set({ done: false })
        .where(inArray(schema.taskSteps.taskId, input.taskIds));
      return { ok: true };
    }),
};
