import { ListFilter, Plus, Search, SlidersHorizontal } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import TaskFormModal from "../components/TaskFormModal.jsx";
import TaskList from "../components/TaskList.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { api } from "../services/api.js";

export default function Tasks() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [tasks, setTasks] = useState([]);
  const [users, setUsers] = useState([]);
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState("newest");
  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(searchParams.get("new") === "1");
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setIsLoading(true);
    try {
      const [taskData, usersData] = await Promise.all([
        api("/tasks"),
        user.role === "admin" ? api("/users") : Promise.resolve({ users: [] }),
      ]);
      setTasks(taskData.tasks);
      setUsers(usersData.users);
      setError("");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsLoading(false);
    }
  }, [user.role]);

  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => {
    setSearch(searchParams.get("search") || "");
    setIsModalOpen(searchParams.get("new") === "1");
  }, [searchParams]);

  const visibleTasks = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return tasks
      .filter((task) => status === "all" || task.status === status)
      .filter((task) => !needle || `${task.title} ${task.description}`.toLowerCase().includes(needle))
      .sort((a, b) => {
        if (sort === "priority") {
          const rank = { high: 0, medium: 1, low: 2 };
          return rank[a.priority] - rank[b.priority];
        }
        if (sort === "dueDate") return (a.dueDate || "9999").localeCompare(b.dueDate || "9999");
        return new Date(b.updatedAt) - new Date(a.updatedAt);
      });
  }, [tasks, status, search, sort]);

  function closeModal() {
    setIsModalOpen(false);
    setSearchParams((current) => {
      current.delete("new");
      return current;
    }, { replace: true });
  }

  return (
    <div className="page-wrap">
      <div className="page-heading-row">
        <div><p className="eyebrow">STAY ON TOP OF THE DETAILS</p><h2>All tasks</h2><p className="page-subtitle">Create, organize, and move work forward with your team.</p></div>
        <button className="button button-primary" type="button" onClick={() => setIsModalOpen(true)}><Plus size={16} /> New task</button>
      </div>
      {error && <div className="form-alert page-alert" role="alert">{error}</div>}

      <section className="list-toolbar">
        <label className="task-search">
          <Search size={16} />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by task title…" aria-label="Search tasks" />
        </label>
        <div className="toolbar-select">
          <ListFilter size={15} />
          <select aria-label="Filter tasks by status" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="all">All statuses</option>
            <option value="pending">To do</option>
            <option value="in-progress">In progress</option>
            <option value="completed">Done</option>
          </select>
        </div>
        <div className="toolbar-select">
          <SlidersHorizontal size={15} />
          <select aria-label="Sort tasks" value={sort} onChange={(event) => setSort(event.target.value)}>
            <option value="newest">Recently updated</option>
            <option value="priority">Priority</option>
            <option value="dueDate">Due date</option>
          </select>
        </div>
        <span className="result-count">{visibleTasks.length} {visibleTasks.length === 1 ? "task" : "tasks"}</span>
      </section>
      <TaskList tasks={visibleTasks} loading={isLoading} emptyMessage={search ? "Try a different search or clear your filters." : "Create a task to get your workspace moving."} />
      {isModalOpen && <TaskFormModal users={users} onClose={closeModal} onSaved={() => { closeModal(); refresh(); }} />}
    </div>
  );
}
