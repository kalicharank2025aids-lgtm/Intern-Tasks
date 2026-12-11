import { X } from "lucide-react";
import { useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import { api } from "../services/api.js";

function dateValue(value) {
  return value ? new Date(value).toISOString().slice(0, 10) : "";
}

export default function TaskFormModal({ task, users = [], onClose, onSaved }) {
  const { user } = useAuth();
  const isEditing = Boolean(task);
  const [values, setValues] = useState({
    title: task?.title || "",
    description: task?.description || "",
    priority: task?.priority || "medium",
    status: task?.status || "pending",
    dueDate: dateValue(task?.dueDate),
    assignedTo: task?.assignedTo?._id || task?.assignedTo || "",
  });
  const [attachment, setAttachment] = useState(null);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  function update(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    setIsSaving(true);
    try {
      const payload = {
        ...values,
        dueDate: values.dueDate || "",
      };
      if (user.role !== "admin") delete payload.assignedTo;
      const response = await api(isEditing ? `/tasks/${task._id}` : "/tasks", {
        method: isEditing ? "PUT" : "POST",
        body: JSON.stringify(payload),
      });
      if (attachment) {
        const fileData = new FormData();
        fileData.append("attachment", attachment);
        await api(`/tasks/${response.task._id}/attachment`, { method: "POST", body: fileData });
      }
      onSaved();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !isSaving) onClose();
    }}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="task-form-title">
        <div className="modal-heading">
          <div><p className="eyebrow">{isEditing ? "TASK DETAILS" : "WORKSPACE TASK"}</p><h2 id="task-form-title">{isEditing ? "Edit task" : "Create a task"}</h2></div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close dialog"><X size={19} /></button>
        </div>
        {error && <div className="form-alert" role="alert">{error}</div>}
        <form className="task-form" onSubmit={submit}>
          <label className="field-full">
            Task title
            <input autoFocus required minLength={3} maxLength={120} value={values.title}
              onChange={(event) => update("title", event.target.value)} placeholder="e.g. Prepare the Q4 report" />
          </label>
          <label className="field-full">
            Description
            <textarea maxLength={5000} rows={4} value={values.description}
              onChange={(event) => update("description", event.target.value)} placeholder="Add context and a few details…" />
          </label>
          <label>
            Status
            <select value={values.status} onChange={(event) => update("status", event.target.value)}>
              <option value="pending">To do</option>
              <option value="in-progress">In progress</option>
              <option value="completed">Done</option>
            </select>
          </label>
          <label>
            Priority
            <select value={values.priority} onChange={(event) => update("priority", event.target.value)}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </label>
          <label>
            Due date
            <input type="date" value={values.dueDate} onChange={(event) => update("dueDate", event.target.value)} />
          </label>
          {user.role === "admin" && (
            <label>
              Assign to
              <select value={values.assignedTo} onChange={(event) => update("assignedTo", event.target.value)}>
                <option value="">Unassigned</option>
                {users.filter((member) => member.active !== false).map((member) => (
                  <option value={member._id || member.id} key={member._id || member.id}>{member.name}</option>
                ))}
              </select>
            </label>
          )}
          <label className="field-full file-field">
            Attachment <span className="field-note">PDF, JPG, PNG, or WebP · max 5 MB</span>
            <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
              onChange={(event) => setAttachment(event.target.files?.[0] || null)} />
          </label>
          <div className="modal-actions field-full">
            <button type="button" className="button button-quiet" onClick={onClose} disabled={isSaving}>Cancel</button>
            <button className="button button-primary" disabled={isSaving}>
              {isSaving ? "Saving…" : isEditing ? "Save changes" : "Create task"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
