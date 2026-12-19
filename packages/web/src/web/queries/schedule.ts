import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { orpc } from "../lib/api";
import type { ClassSlot, CollegeMark, WeekTopic } from "../../api/database/schema";

export type ClassSlotRecord = ClassSlot;
export type WeekTopicRecord = WeekTopic;
export type CollegeMarkRecord = CollegeMark;

/* ── class timetable ─────────────────────────────────────────────── */

export function useClassSlots() {
  return useQuery(orpc.classSlots.list.queryOptions());
}

function useInvalidateSlots() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: orpc.classSlots.key() });
}

export function useCreateClassSlot() {
  const invalidate = useInvalidateSlots();
  return useMutation(orpc.classSlots.create.mutationOptions({ onSuccess: invalidate }));
}

export function useUpdateClassSlot() {
  const invalidate = useInvalidateSlots();
  return useMutation(orpc.classSlots.update.mutationOptions({ onSuccess: invalidate }));
}

export function useDeleteClassSlot() {
  const invalidate = useInvalidateSlots();
  return useMutation(orpc.classSlots.remove.mutationOptions({ onSuccess: invalidate }));
}

/* ── weekly material notes ───────────────────────────────────────── */

export function useWeekTopics() {
  return useQuery(orpc.weekTopics.list.queryOptions());
}

export function useSetWeekTopic() {
  const queryClient = useQueryClient();
  return useMutation(
    orpc.weekTopics.set.mutationOptions({
      onSuccess: () =>
        queryClient.invalidateQueries({ queryKey: orpc.weekTopics.key() }),
    }),
  );
}

/* ── college day markers ─────────────────────────────────────────── */

export function useCollegeMarks() {
  return useQuery(orpc.collegeMarks.list.queryOptions());
}

function useInvalidateMarks() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: orpc.collegeMarks.key() });
}

export function useCreateCollegeMark() {
  const invalidate = useInvalidateMarks();
  return useMutation(orpc.collegeMarks.create.mutationOptions({ onSuccess: invalidate }));
}

export function useUpdateCollegeMark() {
  const invalidate = useInvalidateMarks();
  return useMutation(orpc.collegeMarks.update.mutationOptions({ onSuccess: invalidate }));
}

export function useDeleteCollegeMark() {
  const invalidate = useInvalidateMarks();
  return useMutation(orpc.collegeMarks.remove.mutationOptions({ onSuccess: invalidate }));
}
