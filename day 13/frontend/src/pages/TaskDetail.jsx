import { ArrowLeft, CalendarDays, FileText, Pencil, Sparkles, Trash2, UploadCloud, UserRound } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import TaskFormModal from "../components/TaskFormModal.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { api, apiUrl } from "../services/api.js";

const statusNames = { pending: "To do", "in-progress": "In progress", completed: "Done" };

export default function TaskDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [task, setTask] = useState(null);
  const [users, setUsers] = useState([]);
  const [summary, setSummary] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const { task: currentTask } = await api(`/tasks/${id}`);
      setTask(currentTask);
      setError("");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    refresh();
    if (user.role === "admin") api("/users").then((data) => setUsers(data.users)).catch(() => {});
  }, [refresh, user.role]);

  async function changeStatus(status) {
    try {
      const data = await api(`/tasks/${id}`, { method: "PUT", body: JSON.stringify({ status }) });
      setTask(data.task);
      setError("");
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function summarize() {
    setIsSummarizing(true);
    setError("");
    try {
      const data = await api(`/ai/tasks/${id}/summary`, { method: "POST", body: JSON.stringify({}) });
      setSummary(data.summary);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSummarizing(false);
    }
  }

  async function uploadAttachment(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const data = new FormData();
    data.append("attachment", file);
    try {
      const response = await api(`/tasks/${id}/attachment`, { method: "POST", body: data });
      setTask(response.task);
      setError("");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      event.target.value = "";
    }
  }

  async function deleteTask() {
    if (!window.confirm("Delete this task? This cannot be undone.")) return;
    try {
      await api(`/tasks/${id}`, { method: "DELETE" });
      navigate("/tasks");
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  if (loading) return <div className="page-wrap"><div className="task-empty"><span className="loading-spinner" /> Loading task…</div></div>;
  if (!task) return <div className="page-wrap"><Link className="back-link" to="/tasks"><ArrowLeft size={15} /> Back to tasks</Link><div className="form-alert page-alert">{error || "Task not found."}</div></div>;

  const assignedUserId = task.assignedTo?._id?.toString();
  const canEdit = user.role === "admin" || assignedUserId === user.id;
  const dueDate = task.dueDate
    ? new Intl.DateTimeFormat("en", { month: "long", day: "numeric", year: "numeric" }).format(new Date(task.dueDate))
    : "No due date";

  return (
    <div className="page-wrap task-detail-page">
      <Link className="back-link" to="/tasks"><ArrowLeft size={15} /> All tasks</Link>
      {error && <div className="form-alert page-alert" role="alert">{error}</div>}
      <div className="detail-layout">
        <main className="detail-main">
          <div className="detail-title-row">
            <div>
              <span className={`status-pill status-${task.status}`}>{statusNames[task.status]}</span>
              <h2>{task.title}</h2>
              <div className="detail-meta">
                <span className={`priority-pill priority-${task.priority}`}>{task.priority} priority</span>
                <span><CalendarDays size={14} /> {dueDate}</span>
              </div>
            </div>
            <div className="detail-actions">
              {canEdit && <button className="button button-outline" onClick={() => setIsEditing(true)}><Pencil size={15} /> Edit</button>}
              {user.role === "admin" && <button className="icon-button danger-icon" onClick={deleteTask} aria-label="Delete task"><Trash2 size={17} /></button>}
            </div>
          </div>
          <section className="detail-section">
            <div className="detail-section-title"><h3>Description</h3></div>
            <p className="detail-description">{task.description || "No description has been added for this task."}</p>
          </section>
          <section className="detail-section">
            <div className="detail-section-title">
              <h3>Attachments</h3>
              {canEdit && (
                <label className="button button-quiet upload-trigger">
                  <UploadCloud size={15} /> Add file
                  <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" onChange={uploadAttachment} />
                </label>
              )}
            </div>
            {task.attachment ? (
              <a className="attachment-row" href={apiUrl(`/tasks/${id}/attachment`)} target="_blank" rel="noreferrer">
                <span className="file-icon"><FileText size={17} /></span>
                <span className="attachment-name"><strong>{task.attachment.originalName}</strong><small>{(task.attachment.size / 1024 / 1024).toFixed(2)} MB</small></span>
                <span className="text-link">Open file</span>
              </a>
            ) : <p className="muted-copy">No attachments yet. PDF and image files up to 5 MB are supported.</p>}
          </section>
          <section className="detail-section ai-summary-box">
            <div className="detail-section-title">
              <div><span className="ai-icon"><Sparkles size={16} /></span><h3>AI summary</h3></div>
              <button className="button button-outline" onClick={summarize} disabled={isSummarizing}>
                <Sparkles size={14} /> {isSummarizing ? "Summarizing…" : summary ? "Refresh summary" : "Summarize"}
              </button>
            </div>
            {summary ? <p className="summary-text">{summary}</p> : <p className="muted-copy">Get a short overview of this task with Gemini.</p>}
          </section>
        </main>
        <aside className="detail-sidebar">
          <section className="detail-side-card">
            <p className="eyebrow">TASK STATUS</p>
            <h3>Move this forward</h3>
            <select className="detail-status-select" value={task.status} onChange={(event) => changeStatus(event.target.value)} aria-label="Change task status">
              <option value="pending">To do</option>
              <option value="in-progress">In progress</option>
              <option value="completed">Done</option>
            </select>
            <div className="status-progress"><i className={`progress-${task.status}`} /></div>
          </section>
          <section className="detail-side-card">
            <p className="eyebrow">PEOPLE</p>
            <h3>Task owners</h3>
            <div className="person-row"><span className="avatar">{task.createdBy?.name?.slice(0, 1) || "U"}</span><div><strong>{task.createdBy?.name || "Workspace member"}</strong><small>Created by</small></div></div>
            <div className="person-row"><span className="avatar avatar-alt"><UserRound size={15} /></span><div><strong>{task.assignedTo?.name || "Not assigned"}</strong><small>Assigned to</small></div></div>
          </section>
          <section className="detail-side-card detail-date-card">
            <p className="eyebrow">DUE DATE</p><div className="person-row"><CalendarDays size={17} /><strong>{dueDate}</strong></div>
            <p className="muted-copy">Last updated {new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(new Date(task.updatedAt))}</p>
          </section>
        </aside>
      </div>
      {isEditing && <TaskFormModal task={task} users={users} onClose={() => setIsEditing(false)} onSaved={() => { setIsEditing(false); refresh(); }} />}
    </div>
  );
}
