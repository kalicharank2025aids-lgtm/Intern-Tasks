import { Activity, ArrowUpRight, CheckCircle2, Paperclip, UserPlus } from "lucide-react";

function timeAgo(value) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(new Date(value));
}

function iconFor(activity) {
  if (activity.type === "assignment") return UserPlus;
  if (/attached/i.test(activity.action || "")) return Paperclip;
  if (activity.type === "task") return CheckCircle2;
  return Activity;
}

export default function ActivityFeed({ activities = [], loading = false, compact = false }) {
  return (
    <section className={`activity-panel${compact ? " activity-panel-compact" : ""}`}>
      <div className="section-heading activity-heading">
        <div><p className="eyebrow">KEEPING UP</p><h2>Activity</h2></div>
        <span className="live-indicator"><i /> Live</span>
      </div>
      {loading ? <p className="muted-copy">Loading activity…</p> : !activities.length ? (
        <div className="activity-empty"><Activity size={20} /><p>Workspace updates will show up here.</p></div>
      ) : (
        <div className="activity-list">
          {activities.map((item) => {
            const Icon = iconFor(item);
            return (
              <article className="activity-item" key={item._id}>
                <span className={`activity-icon activity-${item.type}`}><Icon size={15} /></span>
                <div className="activity-copy">
                  <p>{item.action}</p>
                  {item.task?.title && <span className="activity-task"><ArrowUpRight size={12} /> {item.task.title}</span>}
                  <time>{timeAgo(item.createdAt)}</time>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
