import { useEffect, useState } from 'react';
import axios from 'axios';
import { io } from 'socket.io-client';
import {
  LayoutDashboard, CheckSquare, Users, Bell, MessageCircle, Settings,
  Search, Plus, LogOut, Clock3, CircleAlert, CheckCircle2, Upload, Sparkles, X
} from 'lucide-react';

axios.defaults.baseURL = 'http://localhost:5000/api';
axios.defaults.withCredentials = true;

const API = {
  me: () => axios.get('/auth/me'),
  login: data => axios.post('/auth/login', data),
  register: data => axios.post('/auth/register', data),
  logout: () => axios.post('/auth/logout'),
  tasks: params => axios.get('/tasks', { params }),
  createTask: data => axios.post('/tasks', data),
  updateTask: (id, data) => axios.patch(`/tasks/${id}`, data),
  deleteTask: id => axios.delete(`/tasks/${id}`),
  users: () => axios.get('/users'),
  updateUser: (id, data) => axios.patch(`/users/${id}`, data),
  notifications: () => axios.get('/notifications'),
  summarize: data => axios.post('/ai/summarize', data),
  upload: (id, file) => {
    const form = new FormData();
    form.append('attachment', file);
    return axios.post(`/uploads/task/${id}`, form);
  },
  chat: id => axios.get(`/chat/${id}`)
};

function AuthScreen({ onAuthed }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const submit = async e => {
    e.preventDefault();
    setError('');
    try {
      const { data } = await (mode === 'login' ? API.login(form) : API.register(form));
      onAuthed(data.user);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to continue');
    }
  };
  return (
    <div className="auth-page">
      <div className="auth-brand">
        <div className="brand-mark">P</div><div><b>PulseWorks</b><span>AI Workspace</span></div>
      </div>
      <form className="auth-card" onSubmit={submit}>
        <div className="auth-icon"><Sparkles size={22}/></div>
        <h1>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
        <p>{mode === 'login' ? 'Sign in to continue to your workspace.' : 'Join your team and start collaborating.'}</p>
        {mode === 'register' && <label>Full name<input value={form.name} onChange={e => setForm({...form, name:e.target.value})} placeholder="Alex Morgan" required /></label>}
        <label>Email address<input type="email" value={form.email} onChange={e => setForm({...form, email:e.target.value})} placeholder="you@company.com" required /></label>
        <label>Password<input type="password" value={form.password} onChange={e => setForm({...form, password:e.target.value})} placeholder="At least 6 characters" required /></label>
        {error && <div className="error">{error}</div>}
        <button className="primary" type="submit">{mode === 'login' ? 'Sign in' : 'Create account'}</button>
        <button className="text-button" type="button" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
          {mode === 'login' ? 'New here? Create an account' : 'Already have an account? Sign in'}
        </button>
      </form>
    </div>
  );
}

function Sidebar({ page, setPage, user, logout }) {
  const items = [
    ['dashboard', LayoutDashboard, 'Dashboard'], ['tasks', CheckSquare, 'Tasks'],
    ...(user.role === 'admin' ? [['users', Users, 'Team']] : []),
    ['notifications', Bell, 'Notifications'], ['chat', MessageCircle, 'Chat']
  ];
  return (
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">P</div><div><b>PulseWorks</b><span>AI Workspace</span></div></div>
      <nav>{items.map(([key, Icon, label]) => <button key={key} className={page === key ? 'active' : ''} onClick={() => setPage(key)}><Icon size={19}/>{label}</button>)}</nav>
      <button className="nav-bottom" onClick={() => setPage('settings')}><Settings size={19}/>Settings</button>
      <div className="profile-mini"><div className="avatar">{user.name?.[0]?.toUpper?user.name[0].toUpperCase():'U'}</div><div><b>{user.name}</b><span>{user.role}</span></div><button onClick={logout} title="Log out"><LogOut size={17}/></button></div>
    </aside>
  );
}

function StatCard({ label, value, icon: Icon, tone }) {
  return <div className="stat-card"><div><span>{label}</span><strong>{value}</strong></div><div className={`stat-icon ${tone}`}><Icon size={21}/></div></div>;
}

function StatusBadge({ status }) {
  return <span className={`badge ${status.toLowerCase().replaceAll(' ', '-')}`}><i/> {status}</span>;
}

function TaskModal({ task, users, onClose, onSave }) {
  const [form, setForm] = useState(task || { title:'', description:'', priority:'Medium', status:'Pending', dueDate:'', assignedTo:'' });
  const submit = async e => { e.preventDefault(); onSave({...form, dueDate: form.dueDate || null, assignedTo: form.assignedTo || null}); };
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <form className="modal" onSubmit={submit} onMouseDown={e => e.stopPropagation()}>
        <div className="modal-head"><div><span className="eyebrow">{task ? 'TASK DETAILS' : 'NEW TASK'}</span><h2>{task ? 'Edit task' : 'Create task'}</h2></div><button type="button" onClick={onClose}><X size={20}/></button></div>
        <label>Title<input value={form.title} onChange={e => setForm({...form,title:e.target.value})} required /></label>
        <label>Description<textarea value={form.description} onChange={e => setForm({...form,description:e.target.value})} rows="4" /></label>
        <div className="form-grid">
          <label>Priority<select value={form.priority} onChange={e => setForm({...form,priority:e.target.value})}><option>Low</option><option>Medium</option><option>High</option></select></label>
          <label>Status<select value={form.status} onChange={e => setForm({...form,status:e.target.value})}><option>Pending</option><option>In Progress</option><option>Completed</option></select></label>
          <label>Due date<input type="date" value={form.dueDate ? form.dueDate.slice(0,10) : ''} onChange={e => setForm({...form,dueDate:e.target.value})}/></label>
          <label>Assigned to<select value={form.assignedTo?._id || form.assignedTo || ''} onChange={e => setForm({...form,assignedTo:e.target.value})}><option value="">Unassigned</option>{users.map(u => <option key={u._id} value={u._id}>{u.name}</option>)}</select></label>
        </div>
        <button className="primary" type="submit">{task ? 'Save changes' : 'Create task'}</button>
      </form>
    </div>
  );
}

function Dashboard({ tasks, setPage }) {
  const counts = { Pending:0,'In Progress':0,Completed:0 };
  tasks.forEach(t => counts[t.status]++);
  return (
    <div className="page">
      <header className="page-head"><div><span className="eyebrow">WORKSPACE OVERVIEW</span><h1>Dashboard</h1></div><button className="primary compact" onClick={() => setPage('tasks')}><Plus size={17}/>View tasks</button></header>
      <div className="stats">
        <StatCard label="Total tasks" value={tasks.length} icon={CheckSquare} tone="purple"/>
        <StatCard label="Pending" value={counts.Pending} icon={Clock3} tone="yellow"/>
        <StatCard label="In progress" value={counts['In Progress']} icon={CircleAlert} tone="blue"/>
        <StatCard label="Completed" value={counts.Completed} icon={CheckCircle2} tone="green"/>
      </div>
      <section className="panel"><div className="panel-head"><h2>Recent tasks</h2><button onClick={() => setPage('tasks')}>View all</button></div>
        <div className="task-table">{tasks.slice(0,6).map(task => <div className="task-row" key={task._id}><div className="task-name"><b>{task.title}</b><span>{task.description || 'No description'}</span></div><span className={`priority ${task.priority.toLowerCase()}`}>{task.priority}</span><StatusBadge status={task.status}/><span className="due">{task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'No due date'}</span></div>)}</div>
      </section>
    </div>
  );
}

function Tasks({ tasks, users, reload, user }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [modal, setModal] = useState(null);
  const [summary, setSummary] = useState({});
  const filtered = tasks.filter(t => t.title.toLowerCase().includes(search.toLowerCase()) && (!status || t.status === status));
  const save = async data => {
    if (modal?._id) await API.updateTask(modal._id, data); else await API.createTask(data);
    setModal(null); reload();
  };
  const summarize = async task => {
    const { data } = await API.summarize({ description: task.description, taskId: task._id });
    setSummary({...summary,[task._id]:data.summary});
  };
  const upload = async (task, file) => { await API.upload(task._id,file); reload(); };
  return (
    <div className="page">
      <header className="page-head"><div><span className="eyebrow">TASK MANAGEMENT</span><h1>Tasks</h1></div><button className="primary compact" onClick={() => setModal({})}><Plus size={17}/>New task</button></header>
      <div className="toolbar"><div className="search"><Search size={17}/><input placeholder="Search tasks..." value={search} onChange={e => setSearch(e.target.value)}/></div><select value={status} onChange={e => setStatus(e.target.value)}><option value="">All statuses</option><option>Pending</option><option>In Progress</option><option>Completed</option></select></div>
      <div className="task-grid">{filtered.map(task => <article className="task-card" key={task._id}>
        <div className="task-card-head"><span className={`priority ${task.priority.toLowerCase()}`}>{task.priority}</span><StatusBadge status={task.status}/></div>
        <h3 onClick={() => setModal(task)}>{task.title}</h3><p>{task.description || 'No description provided.'}</p>
        <div className="task-meta"><span><UsersIcon/> {task.assignedTo?.name || 'Unassigned'}</span><span><Clock3 size={15}/> {task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'No due date'}</span></div>
        {task.attachment?.url && <a className="attachment" href={task.attachment.url} target="_blank" rel="noreferrer"><Upload size={15}/>{task.attachment.name}</a>}
        {(summary[task._id] || task.aiSummary) && <div className="ai-summary"><Sparkles size={15}/><span>{summary[task._id] || task.aiSummary}</span></div>}
        <div className="task-actions"><button onClick={() => summarize(task)}><Sparkles size={15}/>Summarize</button><label><Upload size={15}/>Attach<input type="file" onChange={e => e.target.files[0] && upload(task,e.target.files[0])}/></label>{user.role === 'admin' && <button className="danger" onClick={async()=>{await API.deleteTask(task._id);reload();}}>Delete</button>}</div>
      </article>)}</div>
      {modal && <TaskModal task={modal._id ? modal : null} users={users} onClose={() => setModal(null)} onSave={save}/>}
    </div>
  );
}
function UsersIcon(){return <span className="tiny-avatar"><Users size={13}/></span>}

function UsersPage({ users, reload }) {
  const update = async (id,data) => { await API.updateUser(id,data); reload(); };
  return <div className="page"><header className="page-head"><div><span className="eyebrow">ADMINISTRATION</span><h1>Team members</h1></div></header><section className="panel"><div className="members">{users.map(u => <div className="member" key={u._id}><div className="avatar">{u.name[0].toUpperCase()}</div><div className="member-name"><b>{u.name}</b><span>{u.email}</span></div><span className={`member-status ${u.active?'active':''}`}>{u.active?'Active':'Inactive'}</span><select value={u.role} onChange={e=>update(u._id,{role:e.target.value})}><option value="member">Member</option><option value="admin">Admin</option></select><button onClick={()=>update(u._id,{active:!u.active})}>{u.active?'Deactivate':'Activate'}</button></div>)}</div></section></div>;
}

function Notifications({ items, reload }) {
  return <div className="page"><header className="page-head"><div><span className="eyebrow">UPDATES</span><h1>Notifications</h1></div></header><section className="panel notifications">{items.map(n => <div className={`notification ${n.read?'':'unread'}`} key={n._id}><div className="notification-icon"><Bell size={18}/></div><div><b>{n.message}</b><span>{new Date(n.createdAt).toLocaleString()}</span></div></div>)}{items.length===0&&<div className="empty">You're all caught up.</div>}</section></div>;
}

function Chat({ users, user }) {
  const [selected,setSelected]=useState(users.find(u=>u._id!==user.id));
  const [messages,setMessages]=useState([]);
  const [text,setText]=useState('');
  useEffect(()=>{if(selected) API.chat(selected._id).then(r=>setMessages(r.data)).catch(()=>{});},[selected]);
  useEffect(()=>{const socket=io('http://localhost:5000',{withCredentials:true});socket.on('chat:message',m=>setMessages(v=>[...v,m]));return()=>socket.disconnect();},[]);
  const send=async e=>{e.preventDefault();if(!text.trim()||!selected)return;const socket=io('http://localhost:5000',{withCredentials:true});socket.emit('chat:send',{recipient:selected._id,text});setText('');setTimeout(()=>socket.disconnect(),500);};
  return <div className="page chat-page"><header className="page-head"><div><span className="eyebrow">MESSAGES</span><h1>Chat</h1></div></header><div className="chat-shell"><aside>{users.filter(u=>u._id!==user.id).map(u=><button className={selected?._id===u._id?'active':''} onClick={()=>setSelected(u)} key={u._id}><div className="avatar">{u.name[0]}</div><div><b>{u.name}</b><span>{u.role}</span></div></button>)}</aside><section><div className="chat-head"><div className="avatar">{selected?.name?.[0]||'?'}</div><div><b>{selected?.name||'Select a teammate'}</b><span>Team member</span></div></div><div className="messages">{messages.map(m=><div key={m._id} className={String(m.sender._id||m.sender)===String(user.id)?'mine':'theirs'}>{m.text}</div>)}</div><form onSubmit={send}><input value={text} onChange={e=>setText(e.target.value)} placeholder="Write a message..." /><button>Send</button></form></section></div></div>;
}

function SettingsPage({ user }) {
  return <div className="page"><header className="page-head"><div><span className="eyebrow">ACCOUNT</span><h1>Settings</h1></div></header><section className="panel settings-card"><div className="avatar large">{user.name?.[0]}</div><div><h2>{user.name}</h2><p>{user.email}</p><span className="badge active">Role: {user.role}</span></div></section></div>;
}

export default function App() {
  const [user,setUser]=useState(null);
  const [page,setPage]=useState('dashboard');
  const [tasks,setTasks]=useState([]);
  const [users,setUsers]=useState([]);
  const [notifications,setNotifications]=useState([]);
  const [loading,setLoading]=useState(true);
  const reload=async()=>{try{const [tr,ur,nr]=await Promise.all([API.tasks(),API.users().catch(()=>({data:[]})),API.notifications().catch(()=>({data:[]}))]);setTasks(tr.data);setUsers(ur.data);setNotifications(nr.data);}catch(e){if(e.response?.status===401)setUser(null);}};
  useEffect(()=>{API.me().then(r=>{setUser(r.data.user);}).catch(()=>setUser(null)).finally(()=>setLoading(false));},[]);
  useEffect(()=>{if(user)reload();},[user]);
  const logout=async()=>{await API.logout().catch(()=>{});setUser(null);};
  if(loading)return <div className="loading">Loading workspace...</div>;
  if(!user)return <AuthScreen onAuthed={setUser}/>;
  return <div className="app-shell"><Sidebar page={page} setPage={setPage} user={user} logout={logout}/><main>
    {page==='dashboard'&&<Dashboard tasks={tasks} setPage={setPage}/>}
    {page==='tasks'&&<Tasks tasks={tasks} users={users} reload={reload} user={user}/>}
    {page==='users'&&user.role==='admin'&&<UsersPage users={users} reload={reload}/>}
    {page==='notifications'&&<Notifications items={notifications} reload={reload}/>}
    {page==='chat'&&<Chat users={users.length?users:[user]} user={user}/>}
    {page==='settings'&&<SettingsPage user={user}/>}
  </main></div>;
}
