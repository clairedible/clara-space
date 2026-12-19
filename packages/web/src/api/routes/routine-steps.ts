import { z } from "zod";
import { and, asc, eq, sql } from "drizzle-orm";
import { ORPCError } from "@orpc/server";
import { base } from "../__core/app";
import { db } from "../database";
import * as schema from "../database/schema";

async function getStep(id: number) {
  const [step] = await db
    .select()
    .from(schema.routineSteps)
    .where(eq(schema.routineSteps.id, id));
  if (!step) throw new ORPCError("NOT_FOUND", { message: "Routine step not found" });
  return step;
}

async function nextSortOrder(routineId: number) {
  const [max] = await db
    .select({ value: sql<number>`coalesce(max(sort_order), -1)` })
    .from(schema.routineSteps)
    .where(eq(schema.routineSteps.routineId, routineId));
  return Number(max?.value ?? -1) + 1;
}

/** Steps of one routine, in order. */
export async function stepsOfRoutine(routineId: number) {
  return db
    .select()
    .from(schema.routineSteps)
    .where(eq(schema.routineSteps.routineId, routineId))
    .orderBy(asc(schema.routineSteps.sortOrder), asc(schema.routineSteps.id));
}

/** Wipe the ticks so the next occurrence of the routine starts from step 1. */
export async function resetRoutineSteps(routineId: number) {
  await db
    .update(schema.routineSteps)
    .set({ done: false })
    .where(eq(schema.routineSteps.routineId, routineId));
}

export const routineSteps = {
  list: base.handler(() =>
    db
      .select()
      .from(schema.routineSteps)
      .orderBy(asc(schema.routineSteps.sortOrder), asc(schema.routineSteps.id)),
  ),

  create: base
    .input(
      z.object({
        routineId: z.number(),
        label: z.string().min(1).max(300),
      }),
    )
    .handler(async ({ input }) => {
      const [routine] = await db
        .select()
        .from(schema.routines)
        .where(eq(schema.routines.id, input.routineId));
      if (!routine) throw new ORPCError("NOT_FOUND", { message: "Routine not found" });

      // Like tasks: the routine itself is step 1, so seed a step carrying its
      // own name before the first step someone writes.
      const existing = await db
        .select({ id: schema.routineSteps.id })
        .from(schema.routineSteps)
        .where(eq(schema.routineSteps.routineId, input.routineId));
      if (existing.length === 0) {
        await db.insert(schema.routineSteps).values({
          routineId: input.routineId,
          label: routine.title,
          sortOrder: 0,
        });
      }

      const [created] = await db
        .insert(schema.routineSteps)
        .values({
          routineId: input.routineId,
          label: input.label.trim(),
          sortOrder: await nextSortOrder(input.routineId),
        })
        .returning();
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
      await getStep(id);

      const values: Partial<typeof schema.routineSteps.$inferInsert> = { ...patch };
      if (values.label !== undefined) values.label = values.label.trim();

      const [updated] = await db
        .update(schema.routineSteps)
        .set(values)
        .where(eq(schema.routineSteps.id, id))
        .returning();
      return updated;
    }),

  remove: base.input(z.object({ id: z.number() })).handler(async ({ input }) => {
    const current = await getStep(input.id);
    await db.delete(schema.routineSteps).where(eq(schema.routineSteps.id, input.id));
    return { id: input.id, routineId: current.routineId };
  }),

  reorder: base
    .input(z.object({ routineId: z.number(), ids: z.array(z.number()) }))
    .handler(async ({ input }) => {
      await Promise.all(
        input.ids.map((id, index) =>
          db
            .update(schema.routineSteps)
            .set({ sortOrder: index })
            .where(
              and(
                eq(schema.routineSteps.id, id),
                eq(schema.routineSteps.routineId, input.routineId),
              ),
            ),
        ),
      );
      return { ok: true };
    }),

  /** Untick every step — the routine starts over from step 1. */
  reset: base.input(z.object({ routineId: z.number() })).handler(async ({ input }) => {
    await resetRoutineSteps(input.routineId);
    return { ok: true };
  }),
};
