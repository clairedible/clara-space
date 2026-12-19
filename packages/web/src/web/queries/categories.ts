import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { orpc } from "../lib/api";
import type { Category } from "../../api/database/schema";

export function useCategories() {
  return useQuery(orpc.categories.list.queryOptions());
}

function useInvalidateAll() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: orpc.categories.key() });
    queryClient.invalidateQueries({ queryKey: orpc.tasks.key() });
  };
}

export function useCreateCategory() {
  const invalidate = useInvalidateAll();
  return useMutation(orpc.categories.create.mutationOptions({ onSuccess: invalidate }));
}

export function useUpdateCategory() {
  const invalidate = useInvalidateAll();
  return useMutation(orpc.categories.update.mutationOptions({ onSuccess: invalidate }));
}

export function useDeleteCategory() {
  const invalidate = useInvalidateAll();
  return useMutation(orpc.categories.remove.mutationOptions({ onSuccess: invalidate }));
}

export function useMoveCategory() {
  const queryClient = useQueryClient();
  const key = orpc.categories.list.queryOptions().queryKey;
  return useMutation(
    orpc.categories.move.mutationOptions({
      onMutate: async (input) => {
        await queryClient.cancelQueries({ queryKey: key });
        const prev = queryClient.getQueryData(key) as Category[] | undefined;
        if (prev) {
          const index = prev.findIndex((c) => c.id === input.id);
          const target = input.direction === "up" ? index - 1 : index + 1;
          if (index !== -1 && target >= 0 && target < prev.length) {
            const next = [...prev];
            const [moved] = next.splice(index, 1);
            next.splice(target, 0, moved);
            queryClient.setQueryData(
              key,
              next.map((c, i) => ({ ...c, sortOrder: i })),
            );
          }
        }
        return { prev };
      },
      onError: (_err, _input, ctx) => queryClient.setQueryData(key, ctx?.prev),
      onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
    }),
  );
}

export function useReorderCategories() {
  const queryClient = useQueryClient();
  const key = orpc.categories.list.queryOptions().queryKey;
  return useMutation(
    orpc.categories.reorder.mutationOptions({
      onMutate: async (input) => {
        await queryClient.cancelQueries({ queryKey: key });
        const prev = queryClient.getQueryData(key) as Category[] | undefined;
        if (prev) {
          const byId = new Map(prev.map((c) => [c.id, c]));
          const next = input.ids
            .map((id) => byId.get(id))
            .filter((c): c is Category => Boolean(c))
            .map((c, i) => ({ ...c, sortOrder: i }));
          if (next.length === prev.length) queryClient.setQueryData(key, next);
        }
        return { prev };
      },
      onError: (_err, _input, ctx) => queryClient.setQueryData(key, ctx?.prev),
      onSettled: () => {
        queryClient.invalidateQueries({ queryKey: key });
        queryClient.invalidateQueries({ queryKey: orpc.tasks.key() });
      },
    }),
  );
}
