import { useState, type ReactNode } from "react";
import { Layout } from "./layout";
import { ManageCategories } from "./manage-categories";
import { SettingsModal } from "./settings-modal";
import { useCategories } from "../queries/categories";
import { useTasks } from "../queries/tasks";
import { countByCategory } from "../lib/group";

/** App chrome: header nav plus the themes and settings modals, shared by every page. */
export function Shell({ children }: { children: ReactNode }) {
  const [managing, setManaging] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const categories = useCategories();
  const tasks = useTasks();

  return (
    <Layout onManageThemes={() => setManaging(true)} onOpenSettings={() => setSettingsOpen(true)}>
      {children}
      <ManageCategories
        open={managing}
        onClose={() => setManaging(false)}
        categories={categories.data ?? []}
        counts={countByCategory(tasks.data ?? [])}
      />
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </Layout>
  );
}
