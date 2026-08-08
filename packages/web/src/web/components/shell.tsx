import { useState, type ReactNode } from "react";
import { Layout } from "./layout";
import { ManageCategories } from "./manage-categories";
import { useCategories } from "../queries/categories";
import { useTasks } from "../queries/tasks";
import { countByCategory } from "../lib/group";

/** App chrome: header nav plus the themes modal, shared by every page. */
export function Shell({ children }: { children: ReactNode }) {
  const [managing, setManaging] = useState(false);
  const categories = useCategories();
  const tasks = useTasks();

  return (
    <Layout onManageThemes={() => setManaging(true)}>
      {children}
      <ManageCategories
        open={managing}
        onClose={() => setManaging(false)}
        categories={categories.data ?? []}
        counts={countByCategory(tasks.data ?? [])}
      />
    </Layout>
  );
}
