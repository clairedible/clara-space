import { useEffect, type ReactNode } from "react";
import { useLocation } from "wouter";
import { TABS } from "../lib/nav";
import { useEnabledTabs } from "./tabs-context";

const TAB_PATHS = TABS.map((tab) => tab.to);

/** Bounces the browser off any page whose tab was switched off in Settings. */
export function HiddenTabRedirect({ children }: { children: ReactNode }) {
  const [location, navigate] = useLocation();
  const { loading, isEnabled, firstEnabled } = useEnabledTabs();

  const hidden =
    !loading &&
    TAB_PATHS.some(
      (path) =>
        (location === path || location.startsWith(`${path}/`)) &&
        !isEnabled(path),
    );

  useEffect(() => {
    if (hidden) navigate(firstEnabled, { replace: true });
  }, [hidden, firstEnabled, navigate]);

  if (loading || hidden) return null;
  return <>{children}</>;
}
