import type { TaskRecord } from "../queries/tasks";
import { useSubjects } from "../queries/subjects";
import { useCategories } from "../queries/categories";
import { pastel } from "../lib/palette";

/** Shared subject/theme highlight, using existing group colors and live names. */
export function TaskGroupBadge({ task }: { task: TaskRecord }) {
  const subjects = useSubjects().data ?? [];
  const categories = useCategories().data ?? [];
  const isSubject = task.subjectId !== null;
  const group = isSubject
    ? subjects.find((subject) => subject.id === task.subjectId)
    : categories.find((category) => category.id === task.categoryId);
  const label = group?.name ?? (isSubject ? "College" : "Board");
  const tone = pastel(group?.color);
  return <span
    data-task-group={isSubject ? "subject" : "theme"}
    data-group-id={isSubject ? task.subjectId : task.categoryId ?? undefined}
    title={`${isSubject ? "Subject" : "Theme"}: ${label}`}
    className="inline-flex max-w-full items-center gap-1 rounded-md border px-1.5 py-0.5 align-middle text-[0.65rem] leading-snug font-extrabold normal-case"
    style={{ backgroundColor: tone.bg, borderColor: tone.border, color: tone.ink }}
  >
    <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full" style={{ backgroundColor: tone.ink }} />
    <span className="min-w-0 whitespace-normal break-words">{label}</span>
  </span>;
}