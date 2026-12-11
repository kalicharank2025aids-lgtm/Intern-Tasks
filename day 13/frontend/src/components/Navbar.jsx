import { Bell, Plus, Search } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

const pageTitles = {
  "/": "Workspace overview",
  "/tasks": "Tasks",
  "/users": "People",
  "/chat": "Messages",
  "/settings": "Settings",
};

export default function Navbar({ onCreateTask }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const title = pathname.startsWith("/tasks/") ? "Task details" : pageTitles[pathname] || "PulseWorks";

  function search(event) {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get("search")?.toString().trim();
    navigate(value ? `/tasks?search=${encodeURIComponent(value)}` : "/tasks");
  }

  return (
    <header className="topbar">
      <div className="topbar-title">
        <span className="mobile-brand">P</span>
        <div>
          <span className="eyebrow">WORKSPACE / {user?.role === "admin" ? "ADMIN" : "MEMBER"}</span>
          <h1>{title}</h1>
        </div>
      </div>
      <div className="topbar-actions">
        <form className="top-search" onSubmit={search}>
          <Search size={16} aria-hidden="true" />
          <input name="search" placeholder="Search tasks…" aria-label="Search tasks" />
          <kbd>⌘ K</kbd>
        </form>
        <button className="icon-button notification-button" type="button" aria-label="View notifications" onClick={() => navigate("/")}>
          <Bell size={18} />
          <span className="notification-dot" />
        </button>
        <button className="button button-primary top-create" onClick={onCreateTask} type="button">
          <Plus size={16} /> <span>New task</span>
        </button>
        <button className="avatar avatar-small" title={user?.name} onClick={() => navigate("/settings")} type="button">
          {user?.name?.slice(0, 1).toUpperCase()}
        </button>
      </div>
    </header>
  );
}
