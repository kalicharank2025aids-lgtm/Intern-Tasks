import { Check, Shield, UserRound, Users as UsersIcon, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { api } from "../services/api.js";

export default function Users() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      const data = await api("/users");
      setUsers(data.users);
      setError("");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  async function updateUser(user, change) {
    try {
      const result = await api(`/users/${user._id}`, { method: "PATCH", body: JSON.stringify(change) });
      setUsers((current) => current.map((item) => item._id === user._id ? { ...item, ...result.user } : item));
      setError("");
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <div className="page-wrap">
      <div className="page-heading-row">
        <div><p className="eyebrow">WORK BETTER, TOGETHER</p><h2>People</h2><p className="page-subtitle">Manage the teammates who have access to this workspace.</p></div>
        <div className="people-count"><UsersIcon size={16} /> {users.length} members</div>
      </div>
      {error && <div className="form-alert page-alert" role="alert">{error}</div>}
      <section className="people-panel">
        <div className="people-table-heading"><div><h3>Workspace members</h3><p>Administrators can update roles and account access.</p></div><span className="eyebrow">ADMIN CONTROLS</span></div>
        {loading ? <div className="task-empty"><span className="loading-spinner" /> Loading members…</div> : (
          <div className="people-list">
            {users.map((person) => (
              <article className={`person-table-row${person.active ? "" : " person-inactive"}`} key={person._id}>
                <span className="avatar">{person.name.slice(0, 1).toUpperCase()}</span>
                <div className="person-table-name"><strong>{person.name}</strong><small>{person.email}</small></div>
                <span className={`role-badge role-${person.role}`}><Shield size={13} /> {person.role}</span>
                <span className={`account-state${person.active ? " account-active" : " account-disabled"}`}><i /> {person.active ? "Active" : "Inactive"}</span>
                <div className="people-controls">
                  <select value={person.role} aria-label={`Role for ${person.name}`} onChange={(event) => updateUser(person, { role: event.target.value })}>
                    <option value="member">Member</option><option value="admin">Admin</option>
                  </select>
                  <button className={`icon-button ${person.active ? "danger-icon" : "success-icon"}`} type="button"
                    title={person.active ? "Deactivate account" : "Activate account"}
                    aria-label={`${person.active ? "Deactivate" : "Activate"} ${person.name}`}
                    onClick={() => updateUser(person, { active: !person.active })}>
                    {person.active ? <X size={15} /> : <Check size={15} />}
                  </button>
                </div>
              </article>
            ))}
            {!users.length && <div className="task-empty"><UserRound size={22} /><p>No workspace members found.</p></div>}
          </div>
        )}
      </section>
    </div>
  );
}
