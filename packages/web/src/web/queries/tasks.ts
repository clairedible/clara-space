import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { orpc } from "../lib/api";
import type { Task } from "../../api/database/schema";
import { taskTreeIds } from "../../api/routes/task-tree";

export type TaskRecord = Task;
export type TaskStatus = "not_yet" | "in_progress" | "done";

const listOptions = () => orpc.tasks.list.queryOptions();

export function useTasks() {
  return useQuery(listOptions());
}

function useTaskCache() {
  const queryClient = useQueryClient();
  const key = listOptions().queryKey;
  // Finishing or deleting a task can clear the day star server-side.
  const starKey = orpc.star.get.queryOptions().queryKey;
  // It can also pop the Flow queue and hand the star to the next task.
  const flowKey = orpc.flow.key();
  return {
    queryClient,
    key,
    async snapshot() {
      await queryClient.cancelQueries({ queryKey: key });
      return queryClient.getQueryData(key) as TaskRecord[] | undefined;
    },
    patch(updater: (tasks: TaskRecord[]) => TaskRecord[]) {
      queryClient.setQueryData(key, (old: TaskRecord[] | undefined) =>
        old ? updater(old) : old,
      );
    },
    restore(prev: TaskRecord[] | undefined) {
      queryClient.setQueryData(key, prev);
    },
    invalidate() {
      queryClient.invalidateQueries({ queryKey: key });
      queryClient.invalidateQueries({ queryKey: starKey });
      queryClient.invalidateQueries({ queryKey: flowKey });
    },
  };
}

export function useCreateTask() {
  const cache = useTaskCache();
  return useMutation(
    orpc.tasks.create.mutationOptions({
      onSettled: () => cache.invalidate(),
    }),
  );
}

export function useUpdateTask() {
  const cache = useTaskCache();
  return useMutation(
    orpc.tasks.update.mutationOptions({
      onMutate: async (input) => {
        const prev = await cache.snapshot();
        cache.patch((tasks) => {
          const descendants = new Set(taskTreeIds(tasks, [input.id]));
          return tasks.map((t) => {
            if (t.id === input.id) {
              const next: TaskRecord = {
                ...t,
                ...(input as Partial<TaskRecord>),
              };
              if (input.done !== undefined && input.status === undefined) {
                next.status = input.done
                  ? "done"
                  : t.status === "done"
                    ? "not_yet"
                    : t.status;
              }
              if (input.status !== undefined && input.done === undefined) {
                next.done = input.status === "done";
              }
              return next;
            }
            // Ticking a parent ticks its subtasks.
            if ((input.done === true || (input.status === "done" && input.done !== false)) && descendants.has(t.id)) {
              return { ...t, done: true, status: "done" };
            }
            if (input.categoryId !== undefined && descendants.has(t.id)) {
              return { ...t, categoryId: input.categoryId ?? null };
            }
            if (input.subjectId !== undefined && descendants.has(t.id)) {
              return { ...t, subjectId: input.subjectId ?? null };
            }
            return t;
          });
        });
        return { prev };
      },
      onError: (_err, _input, ctx) => cache.restore(ctx?.prev),
      onSettled: () => cache.invalidate(),
    }),
  );
}

export function useDeleteTask() {
  const cache = useTaskCache();
  return useMutation(
    orpc.tasks.remove.mutationOptions({
      onMutate: async (input) => {
        const prev = await cache.snapshot();
        cache.patch((tasks) => {
          const ids = new Set(taskTreeIds(tasks, [input.id]));
          return tasks.filter((t) => !ids.has(t.id));
        });
        return { prev };
      },
      onError: (_err, _input, ctx) => cache.restore(ctx?.prev),
      onSettled: () => cache.invalidate(),
    }),
  );
}

export function useClearDone() {
  const cache = useTaskCache();
  return useMutation(
    orpc.tasks.clearDone.mutationOptions({
      onSettled: () => cache.invalidate(),
    }),
  );
}

export function useReparentTask() {
  const cache = useTaskCache();
  return useMutation(orpc.tasks.reparent.mutationOptions({
    onMutate: async (input) => {
      const prev = await cache.snapshot();
      cache.patch((tasks) => {
        const parent = tasks.find((t) => t.id === input.parentId);
        const ids = new Set(taskTreeIds(tasks, [input.id]));
        if (input.parentId !== null && (!parent || ids.has(parent.id))) return tasks;
        const categoryId = parent ? parent.categoryId : input.categoryId;
        const subjectId = parent ? parent.subjectId : input.subjectId;
        return tasks.map((t) => ids.has(t.id) ? {
          ...t, ...(categoryId !== undefined ? { categoryId } : {}),
          ...(subjectId !== undefined ? { subjectId } : {}),
          ...(t.id === input.id ? { parentId: input.parentId } : {}),
        } : t);
      });
      return { prev };
    },
    onError: (_error, _input, ctx) => cache.restore(ctx?.prev),
    onSettled: () => cache.invalidate(),
  }));
}
