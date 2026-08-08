import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { orpc } from "../lib/api";
import type { Task } from "../../api/database/schema";

export type TaskRecord = Task;
export type TaskStatus = "not_yet" | "in_progress" | "done";

const listOptions = () => orpc.tasks.list.queryOptions();

export function useTasks() {
  return useQuery(listOptions());
}

function useTaskCache() {
  const queryClient = useQueryClient();
  const key = listOptions().queryKey;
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
        cache.patch((tasks) =>
          tasks.map((t) => {
            if (t.id === input.id) {
              const next: TaskRecord = { ...t, ...(input as Partial<TaskRecord>) };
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
            if (input.done === true && t.parentId === input.id) {
              return { ...t, done: true, status: "done" };
            }
            if (input.categoryId !== undefined && t.parentId === input.id) {
              return { ...t, categoryId: input.categoryId ?? null };
            }
            return t;
          }),
        );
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
        cache.patch((tasks) =>
          tasks.filter((t) => t.id !== input.id && t.parentId !== input.id),
        );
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
    orpc.tasks.clearDone.mutationOptions({ onSettled: () => cache.invalidate() }),
  );
}
