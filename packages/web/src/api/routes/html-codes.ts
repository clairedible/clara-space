import { z } from "zod";
import { asc, eq, inArray, sql } from "drizzle-orm";
import { ORPCError } from "@orpc/server";
import { base } from "../__core/app";
import { db } from "../database";
import * as schema from "../database/schema";

async function validateSubject(id: number | null | undefined) {
  if (id == null) return;
  const [subject] = await db.select().from(schema.subjects).where(eq(schema.subjects.id, id));
  if (!subject) throw new ORPCError("NOT_FOUND", { message: "Subject not found" });
}

/** HTML is stored as source text, never executed by the application. */
export const htmlCodes = {
  list: base.handler(() =>
    db
      .select()
      .from(schema.htmlCodes)
      .orderBy(asc(schema.htmlCodes.sortOrder), asc(schema.htmlCodes.id)),
  ),

  create: base
    .input(
      z.object({
        name: z.string().trim().min(1).max(200),
        html: z.string().min(1).max(2000000),
        subjectId: z.number().nullable().optional(),
      }),
    )
    .handler(async ({ input }) => {
      await validateSubject(input.subjectId);
      const [{ next } = { next: 0 }] = await db
        .select({ next: sql<number>`coalesce(max(${schema.htmlCodes.sortOrder}), 0) + 1` })
        .from(schema.htmlCodes);

      const [created] = await db
        .insert(schema.htmlCodes)
        .values({
          name: input.name.trim(),
          html: input.html,
          subjectId: input.subjectId ?? null,
          sortOrder: next,
        })
        .returning();
      return created;
    }),

  update: base
    .input(
      z.object({
        id: z.number(),
        name: z.string().trim().min(1).max(200).optional(),
        html: z.string().min(1).max(2000000).optional(),
        subjectId: z.number().nullable().optional(),
      }),
    )
    .handler(async ({ input }) => {
      const { id, ...patch } = input;
      if (patch.subjectId !== undefined) await validateSubject(patch.subjectId);
      const [current] = await db
        .select()
        .from(schema.htmlCodes)
        .where(eq(schema.htmlCodes.id, id));
      if (!current)
        throw new ORPCError("NOT_FOUND", { message: "HTML code not found" });

      const values: Partial<typeof schema.htmlCodes.$inferInsert> = {};
      if (patch.name !== undefined) values.name = patch.name.trim();
      if (patch.html !== undefined) values.html = patch.html;
      if (patch.subjectId !== undefined) values.subjectId = patch.subjectId;

      const [updated] = await db
        .update(schema.htmlCodes)
        .set(values)
        .where(eq(schema.htmlCodes.id, id))
        .returning();
      return updated;
    }),

  reorder: base
    .input(z.object({ ids: z.array(z.number()).min(1) }))
    .handler(async ({ input }) => {
      const rows = await db
        .select({ id: schema.htmlCodes.id, sortOrder: schema.htmlCodes.sortOrder })
        .from(schema.htmlCodes)
        .where(inArray(schema.htmlCodes.id, input.ids));
      if (rows.length !== input.ids.length)
        throw new ORPCError("NOT_FOUND", { message: "Some rows were not found" });

      const slots = rows.map((r) => r.sortOrder).sort((a, b) => a - b);
      await Promise.all(
        input.ids.map((id, i) =>
          rows.find((r) => r.id === id)?.sortOrder === slots[i]
            ? Promise.resolve()
            : db
                .update(schema.htmlCodes)
                .set({ sortOrder: slots[i] })
                .where(eq(schema.htmlCodes.id, id)),
        ),
      );
      return { ids: input.ids };
    }),

  remove: base.input(z.object({ id: z.number() })).handler(async ({ input }) => {
    await db.delete(schema.htmlCodes).where(eq(schema.htmlCodes.id, input.id));
    return { id: input.id };
  }),
};
