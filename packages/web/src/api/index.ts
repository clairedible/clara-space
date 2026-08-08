import type { RouterClient } from "@orpc/server";
import { createApp } from "./__core/app";
import { ping } from "./routes/ping";
import { categories } from "./routes/categories";
import { tasks } from "./routes/tasks";
import { events } from "./routes/events";

export const router = {
  ping,
  categories,
  tasks,
  events,
};

export type AppRouter = typeof router;
/** Typed client for the router — used by the web and mobile api clients. */
export type AppRouterClient = RouterClient<AppRouter>;

const app = createApp(router);

export default app;
