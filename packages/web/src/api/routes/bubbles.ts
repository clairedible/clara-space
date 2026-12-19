import { z } from "zod";
import { asc, eq, inArray, sql } from "drizzle-orm";
import { ORPCError } from "@orpc/server";
import { base } from "../__core/app";
import { db } from "../database";
import * as schema from "../database/schema";

/**
 * Bubble Chat templates. The body is stored exactly as typed — no trimming,
 * no newline collapsing, no emoji stripping — so a copy lands in WhatsApp
 * character for character.
 */
export const bubbles = {
  list: base.handler(() =>
    db
      .select()
      .from(schema.bubbles)
      .orderBy(asc(schema.bubbles.sortOrder), asc(schema.bubbles.id)),
  ),

  create: base
    .input(
      z.object({
        name: z.string().min(1).max(200),
        body: z.string().min(1).max(20000),
        categoryId: z.number().nullable().optional(),
      }),
    )
    .handler(async ({ input }) => {
      const [{ next } = { next: 0 }] = await db
        .select({ next: sql<number>`coalesce(max(${schema.bubbles.sortOrder}), 0) + 1` })
        .from(schema.bubbles);

      const [created] = await db
        .insert(schema.bubbles)
        .values({
          name: input.name.trim(),
          body: input.body,
          categoryId: input.categoryId ?? null,
          sortOrder: next,
        })
        .returning();
      return created;
    }),

  update: base
    .input(
      z.object({
        id: z.number(),
        name: z.string().min(1).max(200).optional(),
        body: z.string().min(1).max(20000).optional(),
        categoryId: z.number().nullable().optional(),
      }),
    )
    .handler(async ({ input }) => {
      const { id, ...patch } = input;
      const [current] = await db
        .select()
        .from(schema.bubbles)
        .where(eq(schema.bubbles.id, id));
      if (!current)
        throw new ORPCError("NOT_FOUND", { message: "Bubble chat not found" });

      const values: Partial<typeof schema.bubbles.$inferInsert> = {};
      if (patch.name !== undefined) values.name = patch.name.trim();
      if (patch.body !== undefined) values.body = patch.body;
      if (patch.categoryId !== undefined) values.categoryId = patch.categoryId;

      const [updated] = await db
        .update(schema.bubbles)
        .set(values)
        .where(eq(schema.bubbles.id, id))
        .returning();
      return updated;
    }),

  reorder: base
    .input(z.object({ ids: z.array(z.number()).min(1) }))
    .handler(async ({ input }) => {
      const rows = await db
        .select({ id: schema.bubbles.id, sortOrder: schema.bubbles.sortOrder })
        .from(schema.bubbles)
        .where(inArray(schema.bubbles.id, input.ids));
      if (rows.length !== input.ids.length)
        throw new ORPCError("NOT_FOUND", { message: "Some rows were not found" });

      const slots = rows.map((r) => r.sortOrder).sort((a, b) => a - b);
      await Promise.all(
        input.ids.map((id, i) =>
          rows.find((r) => r.id === id)?.sortOrder === slots[i]
            ? Promise.resolve()
            : db
                .update(schema.bubbles)
                .set({ sortOrder: slots[i] })
                .where(eq(schema.bubbles.id, id)),
        ),
      );
      return { ids: input.ids };
    }),

  remove: base.input(z.object({ id: z.number() })).handler(async ({ input }) => {
    await db.delete(schema.bubbles).where(eq(schema.bubbles.id, input.id));
    return { id: input.id };
  }),
};
