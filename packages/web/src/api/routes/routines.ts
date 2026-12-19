import { z } from "zod";
import { asc, eq } from "drizzle-orm";
import { ORPCError } from "@orpc/server";
import { base } from "../__core/app";
import { db } from "../database";
import * as schema from "../database/schema";
import { resetRoutineSteps } from "./routine-steps";
import { clearStarIfMatches } from "./star";
import { flowItemFinished } from "./flow";

const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");
const unitSchema = z.enum(["day", "week", "month"]);

function toKey(d: Date) {
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function fromKey(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

/** Add one step of the routine's cadence to a date key. */
function advance(
  key: string,
  unit: "day" | "week" | "month",
  interval: number,
) {
  const d = fromKey(key);
  const step = Math.max(1, interval);
  if (unit === "day") d.setDate(d.getDate() + step);
  else if (unit === "week") d.setDate(d.getDate() + step * 7);
  else {
    const day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + step);
    // Clamp for short months: the 31st becomes the 30th / 28th.
    const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, lastDay));
  }
  return toKey(d);
}

/** Roll forward until the routine lands strictly after `from`. */
function nextAfter(
  key: string,
  unit: "day" | "week" | "month",
  interval: number,
  from: string,
) {
  let next = advance(key, unit, interval);
  let guard = 0;
  while (next <= from && guard < 500) {
    next = advance(next, unit, interval);
    guard += 1;
  }
  return next;
}

export const routines = {
  list: base.handler(() =>
    db
      .select()
      .from(schema.routines)
      .orderBy(asc(schema.routines.nextDue), asc(schema.routines.id)),
  ),

  create: base
    .input(
      z.object({
        title: z.string().min(1).max(300),
        categoryId: z.number().nullable().optional(),
        unit: unitSchema,
        interval: z.number().int().min(1).max(365),
        nextDue: dateString,
      }),
    )
    .handler(async ({ input }) => {
      const [created] = await db
        .insert(schema.routines)
        .values({
          title: input.title.trim(),
          categoryId: input.categoryId ?? null,
          unit: input.unit,
          interval: input.interval,
          nextDue: input.nextDue,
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
        tagId: z.number().nullable().optional(),
        unit: unitSchema.optional(),
        interval: z.number().int().min(1).max(365).optional(),
        nextDue: dateString.optional(),
        active: z.boolean().optional(),
      }),
    )
    .handler(async ({ input }) => {
      const { id, ...patch } = input;
      const [current] = await db
        .select()
        .from(schema.routines)
        .where(eq(schema.routines.id, id));
      if (!current)
        throw new ORPCError("NOT_FOUND", { message: "Routine not found" });

      const values: Partial<typeof schema.routines.$inferInsert> = {};
      if (patch.title !== undefined) values.title = patch.title.trim();
      if (patch.categoryId !== undefined) values.categoryId = patch.categoryId;
      if (patch.tagId !== undefined) values.tagId = patch.tagId;
      if (patch.unit !== undefined) values.unit = patch.unit;
      if (patch.interval !== undefined) values.interval = patch.interval;
      if (patch.nextDue !== undefined) values.nextDue = patch.nextDue;
      if (patch.active !== undefined) values.active = patch.active;

      const [updated] = await db
        .update(schema.routines)
        .set(values)
        .where(eq(schema.routines.id, id))
        .returning();
      return updated;
    }),

  /** Tick a routine off: stamp today and schedule the next occurrence. */
  complete: base
    .input(z.object({ id: z.number(), on: dateString.optional() }))
    .handler(async ({ input }) => {
      const [current] = await db
        .select()
        .from(schema.routines)
        .where(eq(schema.routines.id, input.id));
      if (!current)
        throw new ORPCError("NOT_FOUND", { message: "Routine not found" });

      const doneOn = input.on ?? toKey(new Date());
      const unit = current.unit as "day" | "week" | "month";
      // Count from the scheduled date so the cadence never drifts, but never
      // schedule something that is already due again.
      const base = current.nextDue > doneOn ? current.nextDue : doneOn;
      const next = nextAfter(current.nextDue, unit, current.interval, base);

      const [updated] = await db
        .update(schema.routines)
        .set({ nextDue: next, lastDoneAt: doneOn })
        .where(eq(schema.routines.id, input.id))
        .returning();

      // The next occurrence starts from step 1 again.
      await resetRoutineSteps(input.id);
      // Done for this round — in a running Flow the next item takes the star.
      await flowItemFinished("routine", [input.id]);
      return updated;
    }),

  /** Push to the next occurrence without marking it done. */
  skip: base.input(z.object({ id: z.number() })).handler(async ({ input }) => {
    const [current] = await db
      .select()
      .from(schema.routines)
      .where(eq(schema.routines.id, input.id));
    if (!current)
      throw new ORPCError("NOT_FOUND", { message: "Routine not found" });

    const today = toKey(new Date());
    const unit = current.unit as "day" | "week" | "month";
    const next = nextAfter(current.nextDue, unit, current.interval, today);

    const [updated] = await db
      .update(schema.routines)
      .set({ nextDue: next })
      .where(eq(schema.routines.id, input.id))
      .returning();

    // Skipping abandons this round's progress — start over next time.
    await resetRoutineSteps(input.id);
    // A skipped routine is out of the way too, so Flow moves on.
    await flowItemFinished("routine", [input.id]);
    return updated;
  }),

  remove: base
    .input(z.object({ id: z.number() }))
    .handler(async ({ input }) => {
      await db.delete(schema.routines).where(eq(schema.routines.id, input.id));
      await db
        .delete(schema.routineSteps)
        .where(eq(schema.routineSteps.routineId, input.id));
      await clearStarIfMatches("routine", [input.id]);
      await flowItemFinished("routine", [input.id]);
      return { id: input.id };
    }),
};
