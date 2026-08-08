import { z } from "zod";
import { asc, eq, sql } from "drizzle-orm";
import { ORPCError } from "@orpc/server";
import { base } from "../__core/app";
import { db } from "../database";
import * as schema from "../database/schema";

const DEFAULT_CATEGORIES = [
  { name: "HMDTIF", color: "pink", sortOrder: 0 },
  { name: "EC", color: "sky", sortOrder: 1 },
  { name: "DS", color: "mint", sortOrder: 2 },
  { name: "Lomba", color: "butter", sortOrder: 3 },
];

async function ensureSeed() {
  const [row] = await db
    .select({ count: sql<number>`count(*)` })
    .from(schema.categories);
  if (!row || Number(row.count) > 0) return;
  await db.insert(schema.categories).values(DEFAULT_CATEGORIES);
}

export const categories = {
  list: base.handler(async () => {
    await ensureSeed();
    return db
      .select()
      .from(schema.categories)
      .orderBy(asc(schema.categories.sortOrder), asc(schema.categories.id));
  }),

  create: base
    .input(z.object({ name: z.string().min(1).max(60), color: z.string().min(1) }))
    .handler(async ({ input }) => {
      const [max] = await db
        .select({ value: sql<number>`coalesce(max(sort_order), -1)` })
        .from(schema.categories);
      const [created] = await db
        .insert(schema.categories)
        .values({
          name: input.name.trim(),
          color: input.color,
          sortOrder: Number(max?.value ?? -1) + 1,
        })
        .returning();
      return created;
    }),

  update: base
    .input(
      z.object({
        id: z.number(),
        name: z.string().min(1).max(60).optional(),
        color: z.string().min(1).optional(),
        sortOrder: z.number().optional(),
      }),
    )
    .handler(async ({ input }) => {
      const { id, ...patch } = input;
      if (patch.name !== undefined) patch.name = patch.name.trim();
      const [updated] = await db
        .update(schema.categories)
        .set(patch)
        .where(eq(schema.categories.id, id))
        .returning();
      if (!updated) throw new ORPCError("NOT_FOUND", { message: "Theme not found" });
      return updated;
    }),

  /** Persist an explicit theme order (top → bottom). */
  reorder: base
    .input(z.object({ ids: z.array(z.number()) }))
    .handler(async ({ input }) => {
      await Promise.all(
        input.ids.map((id, index) =>
          db
            .update(schema.categories)
            .set({ sortOrder: index })
            .where(eq(schema.categories.id, id)),
        ),
      );
      return { ids: input.ids };
    }),

  /** Move one theme one slot up or down. */
  move: base
    .input(z.object({ id: z.number(), direction: z.enum(["up", "down"]) }))
    .handler(async ({ input }) => {
      const all = await db
        .select()
        .from(schema.categories)
        .orderBy(asc(schema.categories.sortOrder), asc(schema.categories.id));
      const index = all.findIndex((c) => c.id === input.id);
      if (index === -1) throw new ORPCError("NOT_FOUND", { message: "Theme not found" });
      const target = input.direction === "up" ? index - 1 : index + 1;
      if (target < 0 || target >= all.length) return { ids: all.map((c) => c.id) };
      const ordered = [...all];
      const [moved] = ordered.splice(index, 1);
      ordered.splice(target, 0, moved);
      await Promise.all(
        ordered.map((c, i) =>
          db
            .update(schema.categories)
            .set({ sortOrder: i })
            .where(eq(schema.categories.id, c.id)),
        ),
      );
      return { ids: ordered.map((c) => c.id) };
    }),

  /** Deleting a theme keeps its tasks — they move to "No theme". */
  remove: base.input(z.object({ id: z.number() })).handler(async ({ input }) => {
    await db
      .update(schema.tasks)
      .set({ categoryId: null })
      .where(eq(schema.tasks.categoryId, input.id));
    await db.delete(schema.categories).where(eq(schema.categories.id, input.id));
    return { id: input.id };
  }),
};
