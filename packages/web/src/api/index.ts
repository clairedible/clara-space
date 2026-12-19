import type { RouterClient } from "@orpc/server";
import { createApp } from "./__core/app";
import { ping } from "./routes/ping";
import { categories } from "./routes/categories";
import { subjects } from "./routes/subjects";
import { classSlots, collegeMarks, weekTopics } from "./routes/schedule";
import { tags } from "./routes/tags";
import { tasks } from "./routes/tasks";
import { steps } from "./routes/steps";
import { events } from "./routes/events";
import { links } from "./routes/links";
import { marks } from "./routes/marks";
import { htmlCodes } from "./routes/html-codes";
import { bubbles } from "./routes/bubbles";
import { routines } from "./routes/routines";
import { routineSteps } from "./routes/routine-steps";
import { star } from "./routes/star";
import { flow } from "./routes/flow";
import { auth } from "./routes/auth";
import { settings } from "./routes/settings";

export const router = {
  ping,
  categories,
  subjects,
  classSlots,
  weekTopics,
  collegeMarks,
  tags,
  tasks,
  steps,
  events,
  links,
  marks,
  bubbles,
  htmlCodes,
  routines,
  routineSteps,
  star,
  flow,
  auth,
  settings,
};

export type AppRouter = typeof router;
/** Typed client for the router — used by the web and mobile api clients. */
export type AppRouterClient = RouterClient<AppRouter>;

const app = createApp(router);

export default app;
