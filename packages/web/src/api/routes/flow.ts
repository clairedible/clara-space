import { z } from "zod";
import { asc, eq, inArray, sql } from "drizzle-orm";
import { ORPCError } from "@orpc/server";
import { base } from "../__core/app";
import { db } from "../database";
import * as schema from "../database/schema";
import { clearStarIfMatches, setStarTo } from "./star";

/** There is one Flow queue, so its state row id is pinned to 1. */
const STATE_ID = 1;

const kindSchema = z.enum(["task", "routine"]);
type FlowKind = z.infer<typeof kindSchema>;

async function items() {
  return db
    .select()
    .from(schema.flowItems)
    .orderBy(asc(schema.flowItems.sortOrder), asc(schema.flowItems.id));
}

async function readState() {
  const [row] = await db
    .select()
    .from(schema.flowState)
    .where(eq(schema.flowState.id, STATE_ID));
  return row ?? null;
}

async function writeRunning(running: boolean) {
  const row = { id: STATE_ID, running, updatedAt: new Date() };
  await db
    .insert(schema.flowState)
    .values(row)
    .onConflictDoUpdate({
      target: schema.flowState.id,
      set: { running: row.running, updatedAt: row.updatedAt },
    });
  return row;
}

/**
 * The queue never points at something gone: a task or routine deleted
 * elsewhere is swept out on the next read.
 */
async function prune() {
  const rows = await items();
  if (rows.length === 0) return rows;
  const taskIds = rows.filter((r) => r.kind === "task").map((r) => r.refId);
  const routineIds = rows
    .filter((r) => r.kind === "routine")
    .map((r) => r.refId);
  const tasks = taskIds.length
    ? await db
        .select({ id: schema.tasks.id })
        .from(schema.tasks)
        .where(inArray(schema.tasks.id, taskIds))
    : [];
  const routines = routineIds.length
    ? await db
        .select({ id: schema.routines.id })
        .from(schema.routines)
        .where(inArray(schema.routines.id, routineIds))
    : [];
  const alive = new Set([
    ...tasks.map((t) => `task:${t.id}`),
    ...routines.map((r) => `routine:${r.id}`),
  ]);
  const stale = rows.filter((r) => !alive.has(`${r.kind}:${r.refId}`));
  if (stale.length === 0) return rows;
  await db.delete(schema.flowItems).where(
    inArray(
      schema.flowItems.id,
      stale.map((s) => s.id),
    ),
  );
  return rows.filter((r) => alive.has(`${r.kind}:${r.refId}`));
}

/**
 * Finishing (or deleting) a task, or completing / skipping a routine, takes it
 * out of the queue. While the queue is running, losing the head hands the star
 * straight to the next item — press Run once and the queue feeds itself.
 */
export async function flowItemFinished(kind: FlowKind, refIds: number[]) {
  if (refIds.length === 0) return;
  const rows = await items();
  const matches = (r: (typeof rows)[number]) =>
    r.kind === kind && refIds.includes(r.refId);
  const hit = rows.filter(matches);
  if (hit.length === 0) return;

  const wasHead = rows[0] !== undefined && matches(rows[0]);
  await db.delete(schema.flowItems).where(
    inArray(
      schema.flowItems.id,
      hit.map((h) => h.id),
    ),
  );
  const rest = rows.filter((r) => !matches(r));

  const state = await readState();
  if (!state?.running) return;
  if (rest.length === 0) {
    // The queue ran dry — Flow stops until it is filled and run again.
    await writeRunning(false);
    // A finished routine keeps the star by default (it just moves to its next
    // date); at the end of a Flow run the slot should be empty instead.
    if (wasHead && kind === "routine") {
      await clearStarIfMatches("routine", refIds);
    }
    return;
  }
  if (wasHead) await setStarTo(rest[0]!.kind as FlowKind, rest[0]!.refId);
}

/** Clearing the star dismisses its queued entry only during an active run. */
export async function dismissRunningFlowStar(kind: FlowKind, refId: number) {
  if ((await readState())?.running) await flowItemFinished(kind, [refId]);
}

/** Kept for the task routes: tasks are the common case. */
export const flowTaskFinished = (ids: number[]) =>
  flowItemFinished("task", ids);

/**
 * The Flow queue: an ordered line of tasks and routines worked through one at
 * a time. Drop them in, press Run, and the head of the line wears the day star
 * until it is done — then the next one takes over on its own.
 */
export const flow = {
  list: base.handler(async () => {
    const rows = await prune();
    const state = await readState();
    return { items: rows, running: state?.running ?? false };
  }),

  add: base
    .input(z.object({ kind: kindSchema, refId: z.number() }))
    .handler(async ({ input }) => {
      const rows = await items();
      const already = rows.find(
        (r) => r.kind === input.kind && r.refId === input.refId,
      );
      if (already) return already;
      const [max] = await db
        .select({ value: sql<number>`coalesce(max(sort_order), -1)` })
        .from(schema.flowItems);
      const [row] = await db
        .insert(schema.flowItems)
        .values({
          kind: input.kind,
          refId: input.refId,
          sortOrder: Number(max?.value ?? -1) + 1,
        })
        .returning();
      return row!;
    }),

  remove: base
    .input(z.object({ kind: kindSchema, refId: z.number() }))
    .handler(async ({ input }) => {
      // Release the old star before handing it down, including an empty queue.
      await clearStarIfMatches(input.kind, [input.refId]);
      await flowItemFinished(input.kind, [input.refId]);
      return { ok: true };
    }),

  /** Move a queued or starred task into a tag and release its Flow/star slot. */
  moveToTag: base
    .input(z.object({ refId: z.number(), tagId: z.number() }))
    .handler(async ({ input }) => {
      const [tag] = await db
        .select({ id: schema.tags.id })
        .from(schema.tags)
        .where(eq(schema.tags.id, input.tagId));
      const [task] = await db
        .select({ id: schema.tasks.id })
        .from(schema.tasks)
        .where(eq(schema.tasks.id, input.refId));
      if (!tag || !task) throw new ORPCError("NOT_FOUND", { message: "Task or tag not found" });

      const rows = await items();
      const queued = rows.find((row) => row.kind === "task" && row.refId === input.refId);
      const [star] = await db.select().from(schema.dayStar).where(eq(schema.dayStar.id, 1));
      const starred = star?.kind === "task" && star.refId === input.refId;
      if (!queued && !starred) throw new ORPCError("NOT_FOUND", { message: "Task is not in Flow or starred" });
      const wasHead = !!queued && rows[0]?.id === queued.id;
      const rest = rows.filter((row) => row.id !== queued?.id);

      await db.update(schema.tasks).set({ tagId: input.tagId }).where(eq(schema.tasks.id, input.refId));
      if (queued) await db.delete(schema.flowItems).where(eq(schema.flowItems.id, queued.id));

      const running = (await readState())?.running ?? false;
      if (rest.length === 0) await writeRunning(false);
      if (running && wasHead && rest.length > 0) {
        await setStarTo(rest[0]!.kind as FlowKind, rest[0]!.refId);
      } else {
        // A paused head or manually starred queued task must become visible in its tag.
        await clearStarIfMatches("task", [input.refId]);
      }
      return { ok: true };
    }),

  /** Re-lines the queue; ids are flow item ids, first one is the head. */
  reorder: base
    .input(z.object({ ids: z.array(z.number()) }))
    .handler(async ({ input }) => {
      for (const [index, id] of input.ids.entries()) {
        await db
          .update(schema.flowItems)
          .set({ sortOrder: index })
          .where(eq(schema.flowItems.id, id));
      }
      return { ok: true };
    }),

  /** Starts the queue: the head takes the star and keeps handing it down. */
  run: base.handler(async () => {
    const rows = await prune();
    const head = rows[0];
    if (!head) return { running: false, started: null };
    await writeRunning(true);
    await setStarTo(head.kind as FlowKind, head.refId);
    return { running: true, started: { kind: head.kind, refId: head.refId } };
  }),

  /** Pauses the hand-down without emptying the queue. */
  stop: base.handler(async () => {
    await writeRunning(false);
    return { running: false };
  }),

  clear: base.handler(async () => {
    await db.delete(schema.flowItems);
    await writeRunning(false);
    return { ok: true };
  }),
};
