import {
  Activity, CheckSquare, ChevronDown, CircleHelp, LayoutDashboard, LogOut,
  MessageCircle, Settings, Users,
} from "lucide-react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

const primaryLinks = [
  { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/tasks", label: "Tasks", icon: CheckSquare },
  { to: "/chat", label: "Messages", icon: MessageCircle },
];

export default function Sidebar() {
  const { user, logout } = useAuth();

  return (
    <aside className="sidebar">
      <NavLink className="brand-lockup" to="/" aria-label="PulseWorks home">
        <span className="brand-mark">P</span>
        <span><strong>PulseWorks</strong><small>TEAM WORKSPACE</small></span>
      </NavLink>

      <div className="workspace-picker">
        <span className="workspace-icon">P</span>
        <span className="workspace-name"><strong>PulseWorks</strong><small>Team workspace</small></span>
        <ChevronDown size={15} />
      </div>

      <div className="sidebar-section-label">WORKSPACE</div>
      <nav className="sidebar-nav" aria-label="Main navigation">
        {primaryLinks.map(({ to, label, icon: Icon, end }) => (
          <NavLink className={({ isActive }) => `nav-link${isActive ? " active" : ""}`} to={to} end={end} key={to}>
            <Icon size={17} strokeWidth={1.8} /><span>{label}</span>
            {label === "Tasks" && <span className="nav-shortcut">⌘1</span>}
          </NavLink>
        ))}
        {user?.role === "admin" && (
          <NavLink className={({ isActive }) => `nav-link${isActive ? " active" : ""}`} to="/users">
            <Users size={17} strokeWidth={1.8} /><span>People</span>
          </NavLink>
        )}
      </nav>

      <div className="sidebar-section-label sidebar-section-spaced">PERSONAL</div>
      <nav className="sidebar-nav">
        <NavLink className={({ isActive }) => `nav-link${isActive ? " active" : ""}`} to="/settings">
          <Settings size={17} strokeWidth={1.8} /><span>Settings</span>
        </NavLink>
        <button className="nav-link" type="button" onClick={() => window.alert("Need a hand? Ask your workspace administrator.")}>
          <CircleHelp size={17} strokeWidth={1.8} /><span>Help & support</span>
        </button>
      </nav>

      <div className="sidebar-spacer" />
      <div className="sidebar-plan">
        <div className="plan-icon"><Activity size={17} /></div>
        <div><strong>Stay in sync</strong><p>Real-time updates are on.</p></div>
      </div>
      <div className="sidebar-user">
        <span className="avatar">{user?.name?.slice(0, 1).toUpperCase()}</span>
        <div className="sidebar-user-info"><strong>{user?.name}</strong><small>{user?.role === "admin" ? "Administrator" : "Member"}</small></div>
        <button className="icon-button user-logout" type="button" title="Log out" aria-label="Log out" onClick={() => logout()}>
          <LogOut size={16} />
        </button>
      </div>
    </aside>
  );
}
