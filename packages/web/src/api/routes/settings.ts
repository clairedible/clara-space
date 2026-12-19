import { z } from "zod";
import { base } from "../__core/app";
import { db } from "../database";
import * as schema from "../database/schema";

/** Tabs that can be hidden — the five header tabs. */
export const TAB_KEYS = ["/college", "/board", "/week", "/month", "/links"];

export const settings = {
  /** Tab key → enabled. Tabs with no row are enabled. */
  list: base.handler(async () => {
    const rows = await db.select().from(schema.tabSettings);
    const map: Record<string, boolean> = {};
    for (const key of TAB_KEYS) map[key] = true;
    for (const row of rows) map[row.tabKey] = row.enabled;
    return map;
  }),

  set: base
    .input(z.object({ key: z.string(), enabled: z.boolean() }))
    .handler(async ({ input }) => {
      await db
        .insert(schema.tabSettings)
        .values({ tabKey: input.key, enabled: input.enabled })
        .onConflictDoUpdate({
          target: schema.tabSettings.tabKey,
          set: { enabled: input.enabled, updatedAt: new Date() },
        });
      return { key: input.key, enabled: input.enabled };
    }),
};
