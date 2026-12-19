import {
  CalendarDays,
  CalendarRange,
  GraduationCap,
  LayoutList,
  Link2,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { COLLEGE_SUBTABS } from "../pages/college";
import { LINKS_SUBTABS } from "../pages/links";

export interface NavSubTab {
  to: string;
  label: string;
  icon?: LucideIcon;
  /** Colour dot shown instead of an icon — used by the Board themes. */
  dot?: string;
  /** Element id to scroll to once `to` has rendered. */
  anchor?: string;
  /**
   * A second level that flies out beside this row on hover — the mata kuliah
   * of a College subtab, the themes of a Links subtab. Filled at runtime.
   */
  groups?: NavSubTab[];
  /** Opt this subtab out of the group flyout — Schedule has no group cards. */
  groupless?: boolean;
}

export interface NavTab {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Sections inside the tab, each with its own URL. */
  subtabs?: NavSubTab[];
  /**
   * Subtabs that only exist at runtime. "themes" fills the header dropdown
   * with the Board themes; "subjects" and "subtab-themes" hang the mata
   * kuliah / theme names off each subtab as a second level. The side rail
   * deliberately ignores all of this so the rail stays a short list of tabs.
   */
  dynamic?: "themes" | "subjects" | "subtab-themes";
}

/** The one nav definition shared by the header and the side rail. */
export const TABS: NavTab[] = [
  {
    to: "/college",
    label: "College",
    icon: GraduationCap,
    dynamic: "subjects",
    subtabs: COLLEGE_SUBTABS.map((s) => ({
      to: s.to,
      label: s.label,
      icon: s.icon,
      groupless: s.key === "schedule",
    })),
  },
  { to: "/board", label: "Board", icon: LayoutList, dynamic: "themes" },
  { to: "/week", label: "Week", icon: CalendarRange },
  { to: "/month", label: "Monthly", icon: CalendarDays },
  {
    to: "/links",
    label: "Links",
    icon: Link2,
    dynamic: "subtab-themes",
    subtabs: LINKS_SUBTABS.map((s) => ({
      to: s.to,
      label: s.label,
      icon: s.icon,
    })),
  },
];

/** True while the given tab — or any of its subtabs — is the open page. */
export function tabIsActive(location: string, to: string) {
  return location === to || location.startsWith(`${to}/`);
}
