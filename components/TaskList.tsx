import React from "react";
import { LeadPriority, Task, TaskStatus, UserRole } from "../types";

interface Props {
  tasks: Task[];
  role: UserRole;
  userName: string;
  onCreateTask: () => void;
  onCompleteTask: (id: string) => void;
}

const TaskList: React.FC<Props> = ({
  tasks,
  role,
  userName,
  onCreateTask,
  onCompleteTask
}) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const getAssignedName = (task: Task) =>
    typeof task.assignedTo === "object"
      ? task.assignedTo?.name || "Unknown"
      : task.assignedTo || "Unknown";

  const getTaskId = (task: Task) => task._id || task.id;
  const getLeadName = (task: Task) => task.leadName || "Not linked";

  const normalizeDate = (value: string) => {
    const date = new Date(value);
    date.setHours(0, 0, 0, 0);
    return date;
  };

  const activeTasks = tasks.filter(task => task.status !== TaskStatus.COMPLETED);

  const overdueTasks = activeTasks.filter(task => normalizeDate(task.dueDate) < today);
  const todayTasks = activeTasks.filter(
    task => normalizeDate(task.dueDate).getTime() === today.getTime()
  );
  const upcomingTasks = activeTasks.filter(task => normalizeDate(task.dueDate) > today);

  const groupedTasks = [
    { title: "Overdue", tasks: overdueTasks, overdue: true },
    { title: "Today", tasks: todayTasks, overdue: false },
    { title: "Upcoming", tasks: upcomingTasks, overdue: false }
  ];

  const priorityBadge = (priority: LeadPriority) => {
    switch (priority) {
      case LeadPriority.URGENT:
        return "bg-red-500/15 text-red-300 border border-red-500/30";
      case LeadPriority.HIGH:
        return "bg-yellow-500/15 text-yellow-300 border border-yellow-500/30";
      case LeadPriority.MEDIUM:
        return "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30";
      default:
        return "bg-slate-500/15 text-slate-300 border border-slate-500/30";
    }
  };

  const cardBorder = (task: Task, isOverdue: boolean) => {
    if (isOverdue) {
      return "border-red-500/40";
    }

    return task.priority === LeadPriority.URGENT
      ? "border-red-500/30"
      : "border-[#06D001]/20";
  };

  return (
    <div className="space-y-8">
      <div className="rounded-[2rem] border border-white/10 bg-white/5 p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-slate-500">
              Task Queue
            </p>
            <h3 className="mt-2 text-3xl font-black text-white">
              Welcome back, {userName}
            </h3>
            <p className="mt-2 text-sm text-slate-400">
              {role === UserRole.ADMIN
                ? "Assign work across your team and keep every follow-up on schedule."
                : "Stay on top of your assigned follow-ups, demos, and proposal tasks."}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onCreateTask}
              className="rounded-xl bg-[#06D001] px-5 py-3 text-sm font-bold text-black"
            >
              Assign New Task
            </button>
          </div>
        </div>
      </div>

      {activeTasks.length === 0 ? (
        <div className="rounded-[2rem] border border-white/10 bg-white/5 p-12 text-center">
          <p className="text-lg font-semibold text-white">No active tasks right now.</p>
          <p className="mt-2 text-sm text-slate-400">
            New assignments will appear here once they are created.
          </p>
        </div>
      ) : (
        groupedTasks.map(group => (
          <section key={group.title} className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-bold text-white">{group.title}</h3>
              <span className="text-xs uppercase tracking-[0.25em] text-slate-500">
                {group.tasks.length} tasks
              </span>
            </div>

            {group.tasks.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-white/5 p-6 text-sm text-slate-500">
                No tasks in this group.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                {group.tasks.map(task => (
                  <article
                    key={getTaskId(task)}
                    className={`rounded-[1.75rem] border bg-[#0d1016] p-6 ${cardBorder(
                      task,
                      group.overdue
                    )}`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h4 className="text-xl font-bold text-white">{task.title}</h4>
                        <p className="mt-3 text-sm leading-6 text-slate-400">
                          {task.description || "No description provided."}
                        </p>
                      </div>

                      <span
                        className={`rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] ${priorityBadge(
                          task.priority
                        )}`}
                      >
                        {task.priority}
                      </span>
                    </div>

                    <div className="mt-6 space-y-2 text-xs uppercase tracking-[0.2em] text-slate-500">
                      <p>
                        Assigned To:{" "}
                        <span className="text-slate-200">{getAssignedName(task)}</span>
                      </p>
                      <p>
                        Lead: <span className="text-slate-200">{getLeadName(task)}</span>
                      </p>
                      <p className={group.overdue ? "text-red-300" : "text-slate-500"}>
                        Due:{" "}
                        <span className="text-slate-200">
                          {new Date(task.dueDate).toLocaleDateString()}
                        </span>
                      </p>
                    </div>

                    <div className="mt-6">
                      <button
                        type="button"
                        onClick={() => onCompleteTask(getTaskId(task))}
                        className="rounded-xl border border-[#06D001]/30 bg-[#06D001]/10 px-4 py-2 text-sm font-bold text-[#b8f58b] transition hover:bg-[#06D001] hover:text-black"
                      >
                        Complete
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        ))
      )}
    </div>
  );
};

export default TaskList;
