import { CalendarDays, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";

const statusNames = { pending: "To do", "in-progress": "In progress", completed: "Done" };

function dueLabel(date) {
  if (!date) return "No due date";
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(new Date(date));
}

export default function TaskList({ tasks = [], loading = false, emptyMessage = "No tasks found." }) {
  if (loading) return <div className="task-empty"><span className="loading-spinner" /> Loading tasks…</div>;
  if (!tasks.length) {
    return <div className="task-empty"><span className="empty-mark">✓</span><strong>All clear</strong><p>{emptyMessage}</p></div>;
  }
  return (
    <div className="task-grid">
      {tasks.map((task) => (
        <Link className="task-card" to={`/tasks/${task._id}`} key={task._id}>
          <div className="task-card-top">
            <span className={`status-pill status-${task.status}`}>{statusNames[task.status] || task.status}</span>
            <span className={`priority-pill priority-${task.priority}`}>{task.priority}</span>
          </div>
          <h3>{task.title}</h3>
          <p className="task-card-description">{task.description || "No description added yet."}</p>
          <div className="task-card-footer">
            <span><CalendarDays size={14} /> {dueLabel(task.dueDate)}</span>
            <span className="task-assignee">
              <span className="avatar avatar-tiny">{(task.assignedTo?.name || task.createdBy?.name || "U").slice(0, 1)}</span>
              {task.assignedTo?.name || "Unassigned"}
            </span>
            <ChevronRight className="task-chevron" size={16} />
          </div>
        </Link>
      ))}
    </div>
  );
}
