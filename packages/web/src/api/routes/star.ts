import { z } from "zod";
import { eq } from "drizzle-orm";
import { base } from "../__core/app";
import { db } from "../database";
import * as schema from "../database/schema";

/** Only one thing can wear the star, so the row id is pinned to 1. */
const ROW_ID = 1;

const kindSchema = z.enum(["task", "routine"]);

async function current() {
  const [row] = await db
    .select()
    .from(schema.dayStar)
    .where(eq(schema.dayStar.id, ROW_ID));
  return row ?? null;
}

/**
 * Free the star slot when the starred thing is finished or deleted, so the
 * next item can take its place. Silent no-op when something else is starred.
 */
export async function clearStarIfMatches(
  kind: "task" | "routine",
  refIds: number[],
) {
  if (refIds.length === 0) return;
  const row = await current();
  if (!row || row.kind !== kind || !refIds.includes(row.refId)) return;
  await db.delete(schema.dayStar).where(eq(schema.dayStar.id, ROW_ID));
}

/**
 * Put something in the star slot from server code (the Flow queue does this
 * when it hands the star to the next task in line).
 */
export async function setStarTo(kind: "task" | "routine", refId: number) {
  const row = { id: ROW_ID, kind, refId, updatedAt: new Date() };
  await db
    .insert(schema.dayStar)
    .values(row)
    .onConflictDoUpdate({
      target: schema.dayStar.id,
      set: { kind: row.kind, refId: row.refId, updatedAt: row.updatedAt },
    });
  return row;
}

/**
 * The single starred item of My Day. Starring something new replaces whatever
 * was starred before — there is never more than one.
 */
export const star = {
  get: base.handler(() => current()),

  set: base
    .input(z.object({ kind: kindSchema, refId: z.number() }))
    .handler(async ({ input }) => {
      const row = {
        id: ROW_ID,
        kind: input.kind,
        refId: input.refId,
        updatedAt: new Date(),
      };
      await db
        .insert(schema.dayStar)
        .values(row)
        .onConflictDoUpdate({
          target: schema.dayStar.id,
          set: { kind: row.kind, refId: row.refId, updatedAt: row.updatedAt },
        });
      return row;
    }),

  clear: base.handler(async () => {
    const previous = await current();
    await db.delete(schema.dayStar).where(eq(schema.dayStar.id, ROW_ID));
    if (previous) {
      // Lazy import avoids a module cycle: Flow also uses the star helpers.
      const { dismissRunningFlowStar } = await import("./flow");
      await dismissRunningFlowStar(previous.kind as "task" | "routine", previous.refId);
    }
    return { ok: true };
  }),
};
