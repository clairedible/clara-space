import { z } from "zod";
import { asc, eq, sql } from "drizzle-orm";
import { ORPCError } from "@orpc/server";
import { base } from "../__core/app";
import { db } from "../database";
import * as schema from "../database/schema";

/** First tags Clara asked for — created once, on an empty table. */
const DEFAULT_TAGS = [
  { name: "Whatsapp", color: "mint", sortOrder: 0 },
  { name: "Home", color: "peach", sortOrder: 1 },
];

async function ensureSeed() {
  const [row] = await db
    .select({ count: sql<number>`count(*)` })
    .from(schema.tags);
  if (!row || Number(row.count) > 0) return;
  await db.insert(schema.tags).values(DEFAULT_TAGS);
}

export const tags = {
  list: base.handler(async () => {
    await ensureSeed();
    return db
      .select()
      .from(schema.tags)
      .orderBy(asc(schema.tags.sortOrder), asc(schema.tags.id));
  }),

  create: base
    .input(
      z.object({
        name: z.string().min(1).max(40),
        color: z.string().min(1).optional(),
      }),
    )
    .handler(async ({ input }) => {
      const [max] = await db
        .select({ value: sql<number>`coalesce(max(sort_order), -1)` })
        .from(schema.tags);
      const [created] = await db
        .insert(schema.tags)
        .values({
          name: input.name.trim(),
          color: input.color ?? "lilac",
          sortOrder: Number(max?.value ?? -1) + 1,
        })
        .returning();
      return created;
    }),

  update: base
    .input(
      z.object({
        id: z.number(),
        name: z.string().min(1).max(40).optional(),
        color: z.string().min(1).optional(),
      }),
    )
    .handler(async ({ input }) => {
      const { id, ...patch } = input;
      if (patch.name !== undefined) patch.name = patch.name.trim();
      const [updated] = await db
        .update(schema.tags)
        .set(patch)
        .where(eq(schema.tags.id, id))
        .returning();
      if (!updated)
        throw new ORPCError("NOT_FOUND", { message: "Tag not found" });
      return updated;
    }),

  /** Deleting a tag never deletes tasks — they simply lose the label. */
  remove: base
    .input(z.object({ id: z.number() }))
    .handler(async ({ input }) => {
      await db
        .update(schema.tasks)
        .set({ tagId: null })
        .where(eq(schema.tasks.tagId, input.id));
      await db
        .update(schema.routines)
        .set({ tagId: null })
        .where(eq(schema.routines.tagId, input.id));
      await db.delete(schema.tags).where(eq(schema.tags.id, input.id));
      return { id: input.id };
    }),
};
