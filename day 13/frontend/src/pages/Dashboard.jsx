import { ArrowRight, CheckCircle2, CircleDashed, Clock3, Plus, TrendingUp } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import ActivityFeed from "../components/ActivityFeed.jsx";
import TaskList from "../components/TaskList.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useRealtime } from "../context/RealtimeContext.jsx";
import { api } from "../services/api.js";

const filters = [
  { id: "all", label: "All tasks" },
  { id: "pending", label: "To do" },
  { id: "in-progress", label: "In progress" },
  { id: "completed", label: "Done" },
];

export default function Dashboard() {
  const { user } = useAuth();
  const { socket } = useRealtime();
  const navigate = useNavigate();
  const [tasks, setTasks] = useState([]);
  const [activities, setActivities] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      const [taskData, activityData, analyticsData] = await Promise.all([
        api("/tasks"),
        api("/activity"),
        api("/analytics"),
      ]);
      setTasks(taskData.tasks);
      setActivities(activityData.activities);
      setAnalytics(analyticsData.analytics);
      setError("");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => {
    if (!socket) return undefined;
    socket.on("activity:new", refresh);
    socket.on("notification:new", refresh);
    return () => {
      socket.off("activity:new", refresh);
      socket.off("notification:new", refresh);
    };
  }, [socket, refresh]);

  const counts = useMemo(() => analytics || ({
    total: tasks.length,
    pending: tasks.filter((task) => task.status === "pending").length,
    progress: tasks.filter((task) => task.status === "in-progress").length,
    completed: tasks.filter((task) => task.status === "completed").length,
  }), [analytics, tasks]);
  const visibleTasks = filter === "all" ? tasks : tasks.filter((task) => task.status === filter);
  const displayName = user?.name?.split(/\s+/)[0] || "there";
  const greeting = new Date().getHours() < 12 ? "Good morning" : new Date().getHours() < 18 ? "Good afternoon" : "Good evening";
  const today = new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric" })
    .format(new Date()).toUpperCase();

  return (
    <div className="page-wrap">
      <section className="welcome-strip">
        <div>
          <p className="eyebrow">{today}</p>
          <h2>{greeting}, {displayName}<span className="greeting-dot">.</span></h2>
          <p className="welcome-subcopy">Here's what your workspace is working on today.</p>
        </div>
        <button className="button button-primary" type="button" onClick={() => navigate("/tasks?new=1")}>
          <Plus size={16} /> Create a task
        </button>
      </section>

      {error && <div className="form-alert page-alert" role="alert">{error}</div>}

      <section className="stats-grid" aria-label="Task statistics">
        <article className="stat-card">
          <span className="stat-icon stat-violet"><CheckCircle2 size={18} /></span>
          <p>Total tasks</p><strong>{loading ? "—" : counts.total}</strong><span className="stat-caption">Across your workspace</span>
        </article>
        <article className="stat-card">
          <span className="stat-icon stat-amber"><CircleDashed size={18} /></span>
          <p>To do</p><strong>{loading ? "—" : counts.pending}</strong><span className="stat-caption">Ready to get started</span>
        </article>
        <article className="stat-card">
          <span className="stat-icon stat-blue"><Clock3 size={18} /></span>
          <p>In progress</p><strong>{loading ? "—" : counts.progress}</strong><span className="stat-caption">Moving forward</span>
        </article>
        <article className="stat-card">
          <span className="stat-icon stat-green"><TrendingUp size={18} /></span>
          <p>Completed</p><strong>{loading ? "—" : counts.completed}</strong><span className="stat-caption">Nice work, team</span>
        </article>
      </section>

      <div className="dashboard-columns">
        <section className="board-panel">
          <div className="section-heading board-heading">
            <div><p className="eyebrow">YOUR WORK, AT A GLANCE</p><h2>Tasks <span className="heading-count">{counts.total}</span></h2></div>
            <Link to="/tasks" className="text-link">View all <ArrowRight size={14} /></Link>
          </div>
          <div className="filter-tabs" role="tablist" aria-label="Filter tasks by status">
            {filters.map((item) => (
              <button type="button" role="tab" aria-selected={filter === item.id}
                className={`filter-tab${filter === item.id ? " selected" : ""}`}
                onClick={() => setFilter(item.id)} key={item.id}>
                {item.label}{item.id === "all" ? "" : <span>{tasks.filter((task) => task.status === item.id).length}</span>}
              </button>
            ))}
          </div>
          <TaskList tasks={visibleTasks.slice(0, 6)} loading={loading} emptyMessage="No tasks in this view. Create one to get started." />
          {visibleTasks.length > 6 && <Link className="board-more" to="/tasks">See {visibleTasks.length - 6} more tasks <ArrowRight size={14} /></Link>}
        </section>
        <ActivityFeed activities={activities} loading={loading} />
      </div>
    </div>
  );
}
