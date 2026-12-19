import { z } from "zod";
import { asc, eq } from "drizzle-orm";
import { ORPCError } from "@orpc/server";
import { base } from "../__core/app";
import { db } from "../database";
import * as schema from "../database/schema";

const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");

export const marks = {
  list: base.handler(() =>
    db
      .select()
      .from(schema.marks)
      .orderBy(asc(schema.marks.date), asc(schema.marks.id)),
  ),

  create: base
    .input(
      z.object({
        label: z.string().min(1).max(300),
        date: dateString,
      }),
    )
    .handler(async ({ input }) => {
      const [created] = await db
        .insert(schema.marks)
        .values({ label: input.label.trim(), date: input.date })
        .returning();
      return created;
    }),

  update: base
    .input(
      z.object({
        id: z.number(),
        label: z.string().min(1).max(300).optional(),
        date: dateString.optional(),
      }),
    )
    .handler(async ({ input }) => {
      const { id, ...patch } = input;
      const [current] = await db
        .select()
        .from(schema.marks)
        .where(eq(schema.marks.id, id));
      if (!current) throw new ORPCError("NOT_FOUND", { message: "Mark not found" });

      const values: Partial<typeof schema.marks.$inferInsert> = {};
      if (patch.label !== undefined) values.label = patch.label.trim();
      if (patch.date !== undefined) values.date = patch.date;

      const [updated] = await db
        .update(schema.marks)
        .set(values)
        .where(eq(schema.marks.id, id))
        .returning();
      return updated;
    }),

  remove: base.input(z.object({ id: z.number() })).handler(async ({ input }) => {
    await db.delete(schema.marks).where(eq(schema.marks.id, input.id));
    return { id: input.id };
  }),
};
