import { z } from "zod";
import { asc, eq } from "drizzle-orm";
import { ORPCError } from "@orpc/server";
import { base } from "../__core/app";
import { db } from "../database";
import * as schema from "../database/schema";

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");
/** HH:MM in 24h form, or null for an all-day event. */
const timeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM")
  .nullable()
  .optional();
const nullableText = z.string().nullable().optional();

function clean(value: string | null | undefined) {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

export const events = {
  list: base.handler(() =>
    db
      .select()
      .from(schema.events)
      .orderBy(
        asc(schema.events.date),
        // All-day events (null time) sort first within a day.
        asc(schema.events.startTime),
        asc(schema.events.id),
      ),
  ),

  create: base
    .input(
      z.object({
        title: z.string().min(1).max(300),
        date: dateSchema,
        startTime: timeSchema,
        endTime: timeSchema,
        categoryId: z.number().nullable().optional(),
        location: nullableText,
        notes: nullableText,
      }),
    )
    .handler(async ({ input }) => {
      const startTime = clean(input.startTime) ?? null;
      // An end time without a start time makes no sense — drop it.
      const endTime = startTime ? (clean(input.endTime) ?? null) : null;
      const [created] = await db
        .insert(schema.events)
        .values({
          title: input.title.trim(),
          date: input.date,
          startTime,
          endTime,
          categoryId: input.categoryId ?? null,
          location: clean(input.location) ?? null,
          notes: clean(input.notes) ?? null,
        })
        .returning();
      return created;
    }),

  update: base
    .input(
      z.object({
        id: z.number(),
        title: z.string().min(1).max(300).optional(),
        date: dateSchema.optional(),
        startTime: timeSchema,
        endTime: timeSchema,
        categoryId: z.number().nullable().optional(),
        location: nullableText,
        notes: nullableText,
      }),
    )
    .handler(async ({ input }) => {
      const { id, ...patch } = input;
      const [current] = await db
        .select()
        .from(schema.events)
        .where(eq(schema.events.id, id));
      if (!current) throw new ORPCError("NOT_FOUND", { message: "Event not found" });

      const values: Partial<typeof schema.events.$inferInsert> = {};
      if (patch.title !== undefined) values.title = patch.title.trim();
      if (patch.date !== undefined) values.date = patch.date;
      if (patch.startTime !== undefined) values.startTime = clean(patch.startTime) ?? null;
      if (patch.endTime !== undefined) values.endTime = clean(patch.endTime) ?? null;
      if (patch.categoryId !== undefined) values.categoryId = patch.categoryId ?? null;
      if (patch.location !== undefined) values.location = clean(patch.location) ?? null;
      if (patch.notes !== undefined) values.notes = clean(patch.notes) ?? null;

      // Clearing the start time turns it back into an all-day event.
      const nextStart =
        values.startTime !== undefined ? values.startTime : current.startTime;
      if (!nextStart) values.endTime = null;

      const [updated] = await db
        .update(schema.events)
        .set(values)
        .where(eq(schema.events.id, id))
        .returning();
      return updated;
    }),

  remove: base.input(z.object({ id: z.number() })).handler(async ({ input }) => {
    await db.delete(schema.events).where(eq(schema.events.id, input.id));
    return { id: input.id };
  }),
};
