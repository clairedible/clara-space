import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { orpc } from "../lib/api";
import type { FlowItem } from "../../api/database/schema";

export type FlowItemRecord = FlowItem;

/** The Flow queue (tasks and routines) and whether it is running. */
export function useFlow() {
  return useQuery(orpc.flow.list.queryOptions());
}

/**
 * Flow touches the star (the head of a running queue wears it) and the task
 * list (a task can leave the queue when it is finished), so all three refresh
 * together after any change.
 */
function useInvalidateFlow() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: orpc.flow.key() });
    queryClient.invalidateQueries({ queryKey: orpc.star.key() });
    queryClient.invalidateQueries({ queryKey: orpc.tasks.key() });
  };
}

export function useAddToFlow() {
  const invalidate = useInvalidateFlow();
  return useMutation(orpc.flow.add.mutationOptions({ onSettled: invalidate }));
}

export function useRemoveFromFlow() {
  const invalidate = useInvalidateFlow();
  return useMutation(
    orpc.flow.remove.mutationOptions({ onSettled: invalidate }),
  );
}

export function useMoveFlowTaskToTag() {
  const invalidate = useInvalidateFlow();
  return useMutation(orpc.flow.moveToTag.mutationOptions({ onSettled: invalidate }));
}

export function useReorderFlow() {
  const invalidate = useInvalidateFlow();
  return useMutation(
    orpc.flow.reorder.mutationOptions({ onSettled: invalidate }),
  );
}

export function useRunFlow() {
  const invalidate = useInvalidateFlow();
  return useMutation(orpc.flow.run.mutationOptions({ onSettled: invalidate }));
}

export function useStopFlow() {
  const invalidate = useInvalidateFlow();
  return useMutation(orpc.flow.stop.mutationOptions({ onSettled: invalidate }));
}

export function useClearFlow() {
  const invalidate = useInvalidateFlow();
  return useMutation(
    orpc.flow.clear.mutationOptions({ onSettled: invalidate }),
  );
}
