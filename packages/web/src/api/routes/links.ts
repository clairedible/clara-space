import { z } from "zod";
import { asc, eq, inArray, sql } from "drizzle-orm";
import { ORPCError } from "@orpc/server";
import { base } from "../__core/app";
import { db } from "../database";
import * as schema from "../database/schema";

/** Accept "figma.com/x" and store it as a clickable absolute URL. */
function normalizeUrl(raw: string) {
  const value = raw.trim();
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  if (/^mailto:|^tel:/i.test(value)) return value;
  return `https://${value.replace(/^\/+/, "")}`;
}

export const links = {
  list: base.handler(() =>
    db
      .select()
      .from(schema.links)
      .orderBy(asc(schema.links.sortOrder), asc(schema.links.id)),
  ),

  create: base
    .input(
      z.object({
        name: z.string().min(1).max(200),
        url: z.string().min(1).max(2000),
        categoryId: z.number().nullable().optional(),
        subjectId: z.number().nullable().optional(),
      }),
    )
    .handler(async ({ input }) => {
      const [row] = await db
        .select({ max: sql<number>`coalesce(max(${schema.links.sortOrder}), 0)` })
        .from(schema.links);
      const [created] = await db
        .insert(schema.links)
        .values({
          name: input.name.trim(),
          url: normalizeUrl(input.url),
          categoryId: input.categoryId ?? null,
          subjectId: input.subjectId ?? null,
          sortOrder: (row?.max ?? 0) + 1,
        })
        .returning();
      return created;
    }),

  update: base
    .input(
      z.object({
        id: z.number(),
        name: z.string().min(1).max(200).optional(),
        url: z.string().min(1).max(2000).optional(),
        categoryId: z.number().nullable().optional(),
        subjectId: z.number().nullable().optional(),
      }),
    )
    .handler(async ({ input }) => {
      const { id, ...patch } = input;
      const [current] = await db
        .select()
        .from(schema.links)
        .where(eq(schema.links.id, id));
      if (!current) throw new ORPCError("NOT_FOUND", { message: "Link not found" });

      const values: Partial<typeof schema.links.$inferInsert> = {};
      if (patch.name !== undefined) values.name = patch.name.trim();
      if (patch.url !== undefined) values.url = normalizeUrl(patch.url);
      if (patch.categoryId !== undefined) values.categoryId = patch.categoryId ?? null;
      if (patch.subjectId !== undefined) values.subjectId = patch.subjectId ?? null;

      const [updated] = await db
        .update(schema.links)
        .set(values)
        .where(eq(schema.links.id, id))
        .returning();
      return updated;
    }),

  /**
   * Reorder a group of links (Board links, or one subject's links).
   * `ids` is the group's ids in their new order. The sortOrder values already
   * used by those links are reused so links outside the group keep their place.
   */
  reorder: base
    .input(z.object({ ids: z.array(z.number()).min(1) }))
    .handler(async ({ input }) => {
      const rows = await db
        .select({ id: schema.links.id, sortOrder: schema.links.sortOrder })
        .from(schema.links)
        .where(inArray(schema.links.id, input.ids));
      if (rows.length !== input.ids.length)
        throw new ORPCError("NOT_FOUND", { message: "Some links were not found" });

      const slots = rows.map((r) => r.sortOrder).sort((a, b) => a - b);
      await Promise.all(
        input.ids.map((id, i) =>
          rows.find((r) => r.id === id)?.sortOrder === slots[i]
            ? Promise.resolve()
            : db
                .update(schema.links)
                .set({ sortOrder: slots[i] })
                .where(eq(schema.links.id, id)),
        ),
      );
      return { ids: input.ids };
    }),

  remove: base.input(z.object({ id: z.number() })).handler(async ({ input }) => {
    await db.delete(schema.links).where(eq(schema.links.id, input.id));
    return { id: input.id };
  }),
};
