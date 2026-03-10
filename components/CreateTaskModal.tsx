import React, { useEffect, useState } from "react";
import { getExecutives } from "../intelligenceService";
import { ExecutiveOption, Lead, LeadPriority, UserRole } from "../types";

interface TaskDraft {
  title: string;
  description: string;
  assignedTo?: string;
  dueDate: string;
  leadId?: string;
  priority: LeadPriority;
}

interface Props {
  leads: Lead[];
  role: UserRole;
  onClose: () => void;
  onSave: (task: TaskDraft) => Promise<void>;
}

const TASK_TEMPLATES = [
  "Call Lead",
  "Send Proposal",
  "Follow Up",
  "Schedule Demo",
  "Send Contract",
  "Payment Reminder"
];

const CreateTaskModal: React.FC<Props> = ({ leads, role, onClose, onSave }) => {
  const storedName = localStorage.getItem("name") || "Myself";
  const [template, setTemplate] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [leadId, setLeadId] = useState("");
  const [priority, setPriority] = useState<LeadPriority>(LeadPriority.MEDIUM);
  const [executives, setExecutives] = useState<ExecutiveOption[]>([]);
  const [loadingExecutives, setLoadingExecutives] = useState(role === UserRole.ADMIN);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const loadExecutives = async () => {
      if (role !== UserRole.ADMIN) {
        return;
      }

      try {
        const token = localStorage.getItem("token");

        if (!token) {
          throw new Error("Missing auth token");
        }

        const data = await getExecutives(token);
        setExecutives(Array.isArray(data) ? data : []);
        setAssignedTo(data?.[0]?._id || "");
      } catch (loadError) {
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Failed to load executives."
        );
      } finally {
        setLoadingExecutives(false);
      }
    };

    loadExecutives();
  }, [role]);

  const handleTemplateChange = (value: string) => {
    setTemplate(value);
    if (value) {
      setTitle(value);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    try {
      setIsSubmitting(true);
      setError("");

      await onSave({
        title,
        description,
        assignedTo: role === UserRole.ADMIN ? assignedTo : undefined,
        dueDate,
        leadId: leadId || undefined,
        priority
      });
    } catch (saveError) {
      setError(
        saveError instanceof Error ? saveError.message : "Failed to assign task."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="glass relative z-10 w-full max-w-2xl rounded-[2rem] border border-white/10 p-8">
        <h3 className="mb-6 text-2xl font-bold text-white">Assign New Task</h3>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label className="ml-1 text-[10px] font-bold uppercase tracking-[0.25em] text-slate-500">
              Common Template
            </label>
            <select
              value={template}
              onChange={event => handleTemplateChange(event.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#12141a] px-4 py-3 text-sm text-white"
            >
              <option value="">Select a template</option>
              {TASK_TEMPLATES.map(option => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label className="ml-1 text-[10px] font-bold uppercase tracking-[0.25em] text-slate-500">
              Title
            </label>
            <input
              required
              value={title}
              onChange={event => setTitle(event.target.value)}
              className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white"
              placeholder="Task title"
            />
          </div>

          <div className="space-y-2">
            <label className="ml-1 text-[10px] font-bold uppercase tracking-[0.25em] text-slate-500">
              Description
            </label>
            <textarea
              value={description}
              onChange={event => setDescription(event.target.value)}
              className="h-24 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white"
              placeholder="Task details"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <label className="ml-1 text-[10px] font-bold uppercase tracking-[0.25em] text-slate-500">
                Assign To
              </label>
              {role === UserRole.ADMIN ? (
                <select
                  required
                  value={assignedTo}
                  onChange={event => setAssignedTo(event.target.value)}
                  disabled={loadingExecutives}
                  className="w-full rounded-xl border border-white/10 bg-[#12141a] px-4 py-3 text-sm text-white"
                >
                  <option value="">
                    {loadingExecutives ? "Loading executives..." : "Select executive"}
                  </option>
                  {executives.map(executive => (
                    <option key={executive._id} value={executive._id}>
                      {executive.name}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  value={storedName}
                  disabled
                  className="w-full rounded-xl border border-white/10 bg-[#12141a] px-4 py-3 text-sm text-white opacity-70"
                >
                  <option>{storedName}</option>
                </select>
              )}
            </div>

            <div className="space-y-2">
              <label className="ml-1 text-[10px] font-bold uppercase tracking-[0.25em] text-slate-500">
                Due Date
              </label>
              <input
                required
                type="date"
                value={dueDate}
                onChange={event => setDueDate(event.target.value)}
                className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="ml-1 text-[10px] font-bold uppercase tracking-[0.25em] text-slate-500">
              Associate Lead
            </label>
            <select
              value={leadId}
              onChange={event => setLeadId(event.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#12141a] px-4 py-3 text-sm text-white"
            >
              <option value="">Select lead</option>
              {leads.map(lead => (
                <option key={lead._id || lead.id} value={lead._id || lead.id}>
                  {lead.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label className="ml-1 text-[10px] font-bold uppercase tracking-[0.25em] text-slate-500">
              Priority
            </label>
            <select
              value={priority}
              onChange={event => setPriority(event.target.value as LeadPriority)}
              className="w-full rounded-xl border border-white/10 bg-[#12141a] px-4 py-3 text-sm text-white"
            >
              <option value={LeadPriority.LOW}>Low</option>
              <option value={LeadPriority.MEDIUM}>Medium</option>
              <option value={LeadPriority.HIGH}>High</option>
              <option value={LeadPriority.URGENT}>Urgent</option>
            </select>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/10 bg-white/5 px-6 py-3 text-sm font-medium text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || (role === UserRole.ADMIN && !assignedTo)}
              className="rounded-xl bg-[#06D001] px-8 py-3 text-sm font-bold text-black disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? "Assigning..." : "Assign Task"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateTaskModal;
