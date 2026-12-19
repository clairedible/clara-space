import { createContext, useContext, type ReactNode } from "react";
import { useTabSettings } from "../queries/settings";
import { TABS } from "../lib/nav";

interface TabsContextValue {
  /** True while the tab list has never loaded. */
  loading: boolean;
  /** True when the tab is switched on (default) — hidden tabs are false. */
  isEnabled: (tabKey: string) => boolean;
  /** The first enabled tab, used to redirect away from a hidden page. */
  firstEnabled: string;
}

const TabsContext = createContext<TabsContextValue>({
  loading: false,
  isEnabled: () => true,
  firstEnabled: TABS[0].to,
});

export function TabsProvider({ children }: { children: ReactNode }) {
  const settings = useTabSettings();
  const map = settings.data;
  const enabled = TABS.filter((tab) => map?.[tab.to] !== false);

  const value: TabsContextValue = {
    loading: settings.isLoading,
    isEnabled: (tabKey) => map?.[tabKey] !== false,
    firstEnabled: enabled[0]?.to ?? TABS[0].to,
  };

  return <TabsContext.Provider value={value}>{children}</TabsContext.Provider>;
}

export function useEnabledTabs() {
  return useContext(TabsContext);
}
