import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { orpc } from "../lib/api";
import type { Subject } from "../../api/database/schema";

export type SubjectRecord = Subject;

export function useSubjects() {
  return useQuery(orpc.subjects.list.queryOptions());
}

function useInvalidateAll() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: orpc.subjects.key() });
    queryClient.invalidateQueries({ queryKey: orpc.tasks.key() });
  };
}

export function useCreateSubject() {
  const invalidate = useInvalidateAll();
  return useMutation(orpc.subjects.create.mutationOptions({ onSuccess: invalidate }));
}

export function useUpdateSubject() {
  const invalidate = useInvalidateAll();
  return useMutation(orpc.subjects.update.mutationOptions({ onSuccess: invalidate }));
}

export function useDeleteSubject() {
  const invalidate = useInvalidateAll();
  return useMutation(orpc.subjects.remove.mutationOptions({ onSuccess: invalidate }));
}

export function useDeleteSubjectWithTasks() {
  const invalidate = useInvalidateAll();
  return useMutation(
    orpc.subjects.removeWithTasks.mutationOptions({ onSuccess: invalidate }),
  );
}

export function useMoveSubject() {
  const queryClient = useQueryClient();
  const key = orpc.subjects.list.queryOptions().queryKey;
  return useMutation(
    orpc.subjects.move.mutationOptions({
      onMutate: async (input) => {
        await queryClient.cancelQueries({ queryKey: key });
        const prev = queryClient.getQueryData(key) as Subject[] | undefined;
        if (prev) {
          const index = prev.findIndex((s) => s.id === input.id);
          const target = input.direction === "up" ? index - 1 : index + 1;
          if (index !== -1 && target >= 0 && target < prev.length) {
            const next = [...prev];
            const [moved] = next.splice(index, 1);
            next.splice(target, 0, moved);
            queryClient.setQueryData(
              key,
              next.map((s, i) => ({ ...s, sortOrder: i })),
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
