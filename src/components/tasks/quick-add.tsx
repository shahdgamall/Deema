"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import type { Task } from "@/domain/types";
import { TaskDialog } from "@/components/tasks/task-dialog";

const QuickAddCtx = createContext<{ openAdd: () => void; openEdit: (t: Task) => void }>({
  openAdd: () => {},
  openEdit: () => {},
});

export const useQuickAdd = () => useContext(QuickAddCtx);

export function QuickAddProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  return (
    <QuickAddCtx.Provider
      value={{
        openAdd: () => {
          setEditing(null);
          setOpen(true);
        },
        openEdit: (t) => {
          setEditing(t);
          setOpen(true);
        },
      }}
    >
      {children}
      {open && <TaskDialog open onClose={() => setOpen(false)} editing={editing} />}
    </QuickAddCtx.Provider>
  );
}
