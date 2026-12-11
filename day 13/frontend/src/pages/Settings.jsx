import { LogOut, ShieldCheck, UserRound } from "lucide-react";
import { useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";

export default function Settings() {
  const { user, logout } = useAuth();
  const [error, setError] = useState("");

  async function signOut() {
    try {
      await logout();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <div className="page-wrap">
      <div className="page-heading-row">
        <div><p className="eyebrow">MAKE THIS SPACE YOURS</p><h2>Settings</h2><p className="page-subtitle">Your account and workspace access.</p></div>
      </div>
      {error && <div className="form-alert page-alert" role="alert">{error}</div>}
      <section className="settings-card">
        <div className="settings-card-title"><span className="settings-icon"><UserRound size={18} /></span><div><h3>Your profile</h3><p>Personal details for this workspace.</p></div></div>
        <div className="settings-profile">
          <span className="avatar avatar-large">{user?.name?.slice(0, 1).toUpperCase()}</span>
          <div><strong>{user?.name}</strong><p>{user?.email}</p></div>
        </div>
        <div className="settings-detail-row"><span>Workspace role</span><strong className={`role-badge role-${user?.role}`}><ShieldCheck size={14} /> {user?.role}</strong></div>
        <div className="settings-detail-row"><span>Account status</span><strong className="account-state account-active"><i /> Active</strong></div>
      </section>
      <section className="settings-card signout-card">
        <div><h3>Sign out</h3><p>End your current session on this device.</p></div>
        <button className="button button-outline" onClick={signOut}><LogOut size={15} /> Log out</button>
      </section>
    </div>
  );
}
