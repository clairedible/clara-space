import { z } from "zod";
import { ORPCError } from "@orpc/server";
import { base } from "../__core/app";

const PIN = process.env.APP_PIN ?? "5489";

/** Opaque token handed to the client after a correct PIN. */
function token() {
  return `ok.${Buffer.from(PIN).toString("base64url")}`;
}

export const auth = {
  /** Exchange the PIN for a session token kept in the browser. */
  unlock: base
    .input(z.object({ pin: z.string().min(1).max(12) }))
    .handler(async ({ input }) => {
      if (input.pin.trim() !== PIN) {
        throw new ORPCError("UNAUTHORIZED", { message: "Wrong PIN" });
      }
      return { token: token() };
    }),

  /** Validate a stored token so a stale one forces the lock screen again. */
  verify: base
    .input(z.object({ token: z.string() }))
    .handler(async ({ input }) => ({ valid: input.token === token() })),
};
