import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { orpc } from "../lib/api";
import type { Tag } from "../../api/database/schema";

export type TagRecord = Tag;

export function useTags() {
  return useQuery(orpc.tags.list.queryOptions());
}

function useInvalidateAll() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: orpc.tags.key() });
    queryClient.invalidateQueries({ queryKey: orpc.tasks.key() });
  };
}

export function useCreateTag() {
  const invalidate = useInvalidateAll();
  return useMutation(orpc.tags.create.mutationOptions({ onSuccess: invalidate }));
}

export function useUpdateTag() {
  const invalidate = useInvalidateAll();
  return useMutation(orpc.tags.update.mutationOptions({ onSuccess: invalidate }));
}

export function useDeleteTag() {
  const invalidate = useInvalidateAll();
  return useMutation(orpc.tags.remove.mutationOptions({ onSuccess: invalidate }));
}
