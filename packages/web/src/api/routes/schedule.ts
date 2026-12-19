import { z } from "zod";
import { and, asc, eq } from "drizzle-orm";
import { ORPCError } from "@orpc/server";
import { base } from "../__core/app";
import { db } from "../database";
import * as schema from "../database/schema";

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Weekly class timetable — repeats every week by weekday + clock time. */
export const classSlots = {
  list: base.handler(() =>
    db
      .select()
      .from(schema.classSlots)
      .orderBy(
        asc(schema.classSlots.dayOfWeek),
        asc(schema.classSlots.startTime),
      ),
  ),

  create: base
    .input(
      z.object({
        subjectId: z.number(),
        dayOfWeek: z.number().min(0).max(6),
        startTime: z.string().regex(TIME),
        endTime: z.string().regex(TIME).nullable().optional(),
        room: z.string().max(80).nullable().optional(),
        notes: z.string().max(500).nullable().optional(),
      }),
    )
    .handler(async ({ input }) => {
      const [created] = await db
        .insert(schema.classSlots)
        .values({
          subjectId: input.subjectId,
          dayOfWeek: input.dayOfWeek,
          startTime: input.startTime,
          endTime: input.endTime || null,
          room: input.room?.trim() || null,
          notes: input.notes?.trim() || null,
        })
        .returning();
      return created;
    }),

  update: base
    .input(
      z.object({
        id: z.number(),
        subjectId: z.number().optional(),
        dayOfWeek: z.number().min(0).max(6).optional(),
        startTime: z.string().regex(TIME).optional(),
        endTime: z.string().regex(TIME).nullable().optional(),
        room: z.string().max(80).nullable().optional(),
        notes: z.string().max(500).nullable().optional(),
      }),
    )
    .handler(async ({ input }) => {
      const { id, ...patch } = input;
      const values: Partial<typeof schema.classSlots.$inferInsert> = {
        ...patch,
      };
      if (patch.endTime !== undefined) values.endTime = patch.endTime || null;
      if (patch.room !== undefined) values.room = patch.room?.trim() || null;
      if (patch.notes !== undefined) values.notes = patch.notes?.trim() || null;
      const [updated] = await db
        .update(schema.classSlots)
        .set(values)
        .where(eq(schema.classSlots.id, id))
        .returning();
      if (!updated)
        throw new ORPCError("NOT_FOUND", { message: "Class not found" });
      return updated;
    }),

  remove: base
    .input(z.object({ id: z.number() }))
    .handler(async ({ input }) => {
      await db
        .delete(schema.classSlots)
        .where(eq(schema.classSlots.id, input.id));
      return { id: input.id };
    }),
};

/** One material note per subject per week ("apa yang dipelajari minggu ini"). */
export const weekTopics = {
  list: base.handler(() =>
    db
      .select()
      .from(schema.weekTopics)
      .orderBy(
        asc(schema.weekTopics.weekStart),
        asc(schema.weekTopics.subjectId),
      ),
  ),

  /** Upsert by (subjectId, weekStart); an empty topic deletes the row. */
  set: base
    .input(
      z.object({
        subjectId: z.number(),
        weekStart: z.string().regex(DATE),
        topic: z.string().max(4000),
      }),
    )
    .handler(async ({ input }) => {
      const topic = input.topic.trim();
      const [existing] = await db
        .select()
        .from(schema.weekTopics)
        .where(
          and(
            eq(schema.weekTopics.subjectId, input.subjectId),
            eq(schema.weekTopics.weekStart, input.weekStart),
          ),
        );

      if (!topic) {
        if (existing) {
          await db
            .delete(schema.weekTopics)
            .where(eq(schema.weekTopics.id, existing.id));
        }
        return null;
      }

      if (existing) {
        const [updated] = await db
          .update(schema.weekTopics)
          .set({ topic })
          .where(eq(schema.weekTopics.id, existing.id))
          .returning();
        return updated;
      }

      const [created] = await db
        .insert(schema.weekTopics)
        .values({
          subjectId: input.subjectId,
          weekStart: input.weekStart,
          topic,
        })
        .returning();
      return created;
    }),

  remove: base
    .input(z.object({ id: z.number() }))
    .handler(async ({ input }) => {
      await db
        .delete(schema.weekTopics)
        .where(eq(schema.weekTopics.id, input.id));
      return { id: input.id };
    }),
};

/** College-only day markers (quiz, exam, reminder) shown on the Schedule tab. */
export const collegeMarks = {
  list: base.handler(() =>
    db
      .select()
      .from(schema.collegeMarks)
      .orderBy(asc(schema.collegeMarks.date)),
  ),

  create: base
    .input(
      z.object({
        label: z.string().min(1).max(160),
        date: z.string().regex(DATE),
        kind: z.enum(["quiz", "exam", "assignment", "note"]).default("note"),
        subjectId: z.number().nullable().optional(),
        material: z.string().max(4000).nullable().optional(),
      }),
    )
    .handler(async ({ input }) => {
      const [created] = await db
        .insert(schema.collegeMarks)
        .values({
          label: input.label.trim(),
          date: input.date,
          kind: input.kind,
          subjectId: input.subjectId ?? null,
          material: input.material?.trim() || null,
        })
        .returning();
      return created;
    }),

  update: base
    .input(
      z.object({
        id: z.number(),
        label: z.string().min(1).max(160).optional(),
        date: z.string().regex(DATE).optional(),
        kind: z.enum(["quiz", "exam", "assignment", "note"]).optional(),
        subjectId: z.number().nullable().optional(),
        material: z.string().max(4000).nullable().optional(),
      }),
    )
    .handler(async ({ input }) => {
      const { id, ...patch } = input;
      const values: Partial<typeof schema.collegeMarks.$inferInsert> = {
        ...patch,
      };
      if (values.label !== undefined) values.label = values.label.trim();
      if (values.material !== undefined)
        values.material = values.material?.trim() || null;
      const [updated] = await db
        .update(schema.collegeMarks)
        .set(values)
        .where(eq(schema.collegeMarks.id, id))
        .returning();
      if (!updated)
        throw new ORPCError("NOT_FOUND", { message: "Marker not found" });
      return updated;
    }),

  remove: base
    .input(z.object({ id: z.number() }))
    .handler(async ({ input }) => {
      await db
        .delete(schema.collegeMarks)
        .where(eq(schema.collegeMarks.id, input.id));
      return { id: input.id };
    }),
};
