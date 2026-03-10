import React from "react";
import { Task } from "../types";

interface Props {
  notifications: Task[];
  onDismiss: (id: string) => void;
}

const TaskNotifications: React.FC<Props> = ({ notifications, onDismiss }) => {
  const getTaskId = (task: Task) => task._id || task.id;

  if (notifications.length === 0) {
    return null;
  }

  return (
    <div className="pointer-events-none fixed right-6 top-6 z-[70] flex w-full max-w-sm flex-col gap-3">
      {notifications.map(task => (
        <div
          key={getTaskId(task)}
          className="pointer-events-auto rounded-2xl border border-[#06D001]/30 bg-[#0f1115] p-4 shadow-2xl"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#9BEC00]">
                Task Assigned
              </p>
              <p className="mt-2 text-sm font-semibold text-white">{task.title}</p>
              <div className="mt-2 space-y-1 text-xs text-slate-400">
                <p>{task.description || "No description provided."}</p>
                <p>Lead: {task.leadName || "Not linked"}</p>
                <p>Due: {new Date(task.dueDate).toLocaleDateString()}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onDismiss(getTaskId(task))}
              className="text-sm font-bold text-slate-500 transition hover:text-white"
              aria-label={`Dismiss notification for ${task.title}`}
            >
              X
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};

export default TaskNotifications;
