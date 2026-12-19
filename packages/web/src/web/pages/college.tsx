import { useEffect } from "react";
import { useLocation, useRoute } from "wouter";
import { Code2, CalendarClock, GraduationCap, Link2, ListChecks } from "lucide-react";
import { CollegeTasks } from "./college-tasks";
import { CollegeSchedule } from "./college-schedule";
import { CollegeHtmlCodes } from "./college-html-codes";
import { CollegeLinks } from "./college-links";
import { SubTabPill } from "../components/subtab-pill";
import { scrollToAnchor } from "../lib/scroll";
import { useSubjects } from "../queries/subjects";

export type CollegeSubTab = "task" | "schedule" | "links" | "html-code";

export const COLLEGE_SUBTABS: {
  key: CollegeSubTab;
  to: string;
  label: string;
  icon: typeof ListChecks;
}[] = [
  { key: "task", to: "/college/task", label: "Task", icon: ListChecks },
  {
    key: "schedule",
    to: "/college/schedule",
    label: "Schedule",
    icon: CalendarClock,
  },
  { key: "links", to: "/college/links", label: "Links", icon: Link2 },
  { key: "html-code", to: "/college/html-code", label: "HTML Code", icon: Code2 },
];

const STORAGE_KEY = "claras-space.college-subtab";

function isSubTab(value: string | undefined): value is CollegeSubTab {
  return value === "task" || value === "schedule" || value === "links" || value === "html-code";
}

/** The subtab to fall back to when the URL is just `/college`. */
function savedSubTab(): CollegeSubTab {
  const saved = localStorage.getItem(STORAGE_KEY);
  return isSubTab(saved ?? undefined) ? (saved as CollegeSubTab) : "task";
}

/**
 * College lives entirely on its own: its groups are subjects (mata kuliah)
 * with their own colours, never the main Board themes. Four subtabs — Task
 * (assignments), Schedule (weekly timetable, markers, material notes) and
 * Links and HTML Code. Each one has its own URL so it can be linked to directly from the
 * header nav and the side rail.
 */
function CollegePage() {
  const [, navigate] = useLocation();
  const [, params] = useRoute("/college/:sub");
  const urlTab = params?.sub;
  const tab: CollegeSubTab = isSubTab(urlTab) ? urlTab : savedSubTab();
  const subjects = useSubjects().data ?? [];

  // A bare or unknown `/college` URL settles on the last subtab that was open.
  useEffect(() => {
    if (!isSubTab(urlTab)) navigate(`/college/${tab}`, { replace: true });
  }, [urlTab, tab, navigate]);

  // Remember the choice so the tab reopens where it was left.
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, tab);
  }, [tab]);

  return (
    <div className="pt-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mb-1 flex items-center gap-1.5 text-xs font-bold tracking-[0.18em] text-primary uppercase">
            <GraduationCap className="size-3.5" /> College
          </p>
          <h1 className="max-w-xl text-3xl leading-[1.05] font-extrabold sm:text-[2.6rem]">
            {tab === "task"
              ? "Every assignment, per subject."
              : tab === "schedule"
                ? "Your week on campus."
                : tab === "links" ? "Every link, per subject." : "Every HTML code, per subject."}
          </h1>
        </div>

        {/*
          Task and Links drop the subject list down on hover, so a mata kuliah
          can be reached from either without opening it first. Schedule has no
          per-subject cards to land on, so it stays a plain pill.
        */}
        <div className="flex flex-wrap items-center gap-1 rounded-full border border-border bg-white p-1">
          {COLLEGE_SUBTABS.map((s) => (
            <SubTabPill
              key={s.key}
              active={tab === s.key}
              label={s.label}
              icon={s.icon}
              groups={s.key === "schedule" ? [] : subjects}
              anchorPrefix="subject-"
              onOpen={(anchor) => {
                if (tab !== s.key) navigate(s.to);
                if (anchor) scrollToAnchor(anchor);
              }}
            />
          ))}
        </div>
      </div>

      {tab === "task" ? (
        <CollegeTasks />
      ) : tab === "schedule" ? (
        <CollegeSchedule />
      ) : tab === "links" ? (
        <CollegeLinks />
      ) : (
        <CollegeHtmlCodes />
      )}
    </div>
  );
}

export default CollegePage;
