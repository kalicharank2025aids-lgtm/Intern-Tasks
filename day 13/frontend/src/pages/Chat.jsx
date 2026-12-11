import { MessageCircle, Send, UserRound } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import { useRealtime } from "../context/RealtimeContext.jsx";
import { api } from "../services/api.js";

function messageId(id) {
  return String(id?._id || id || "");
}

export default function Chat() {
  const { user } = useAuth();
  const { socket, connected } = useRealtime();
  const [teammates, setTeammates] = useState([]);
  const [activeId, setActiveId] = useState("");
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [onlineIds, setOnlineIds] = useState([]);
  const bottomRef = useRef(null);

  useEffect(() => {
    api("/users/teammates")
      .then(({ users }) => {
        setTeammates(users);
        if (users[0]) setActiveId(users[0]._id);
      })
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, []);

  const loadMessages = useCallback(async () => {
    if (!activeId) {
      setMessages([]);
      return;
    }
    try {
      const { messages: history } = await api(`/messages/${activeId}`);
      setMessages(history);
      setError("");
    } catch (requestError) {
      setError(requestError.message);
    }
  }, [activeId]);

  useEffect(() => { loadMessages(); }, [loadMessages]);
  useEffect(() => {
    if (!socket) return undefined;
    function receive(message) {
      const sender = messageId(message.sender);
      const recipient = messageId(message.recipient);
      const belongsToConversation =
        (sender === activeId && recipient === user.id) ||
        (sender === user.id && recipient === activeId);
      if (belongsToConversation) {
        setMessages((current) => current.some((item) => messageId(item._id) === messageId(message._id))
          ? current : [...current, message]);
      }
    }
    function presence(update) {
      setOnlineIds((current) => update.online
        ? [...new Set([...current, messageId(update.userId)])]
        : current.filter((id) => id !== messageId(update.userId)));
    }
    socket.on("chat:message", receive);
    socket.on("presence:update", presence);
    return () => {
      socket.off("chat:message", receive);
      socket.off("presence:update", presence);
    };
  }, [socket, activeId, user.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function send(event) {
    event.preventDefault();
    const content = draft.trim();
    if (!content || !activeId || !connected) {
      if (!connected) setError("Reconnecting to messages. Please try again in a moment.");
      return;
    }
    setError("");
    socket.emit("chat:send", { recipientId: activeId, content }, (result) => {
      if (result?.error) setError(result.error);
      else setDraft("");
    });
  }

  const activeTeammate = teammates.find((person) => person._id === activeId);

  return (
    <div className="page-wrap chat-page">
      <div className="page-heading-row chat-page-heading">
        <div><p className="eyebrow">KEEP THE CONVERSATION GOING</p><h2>Messages</h2><p className="page-subtitle">A quiet place to coordinate with your teammates.</p></div>
        <span className={`connection-state${connected ? " is-connected" : ""}`}><i /> {connected ? "Connected" : "Connecting"}</span>
      </div>
      {error && <div className="form-alert page-alert" role="alert">{error}</div>}
      <section className="chat-panel">
        <aside className="chat-people">
          <div className="chat-people-title"><strong>Teammates</strong><span>{teammates.length}</span></div>
          {loading ? <p className="muted-copy">Loading people…</p> : teammates.map((person) => (
            <button type="button" className={`chat-person${activeId === person._id ? " selected" : ""}`}
              onClick={() => setActiveId(person._id)} key={person._id}>
              <span className="avatar">{person.name.slice(0, 1).toUpperCase()}<i className={onlineIds.includes(person._id) ? "presence-online" : ""} /></span>
              <span><strong>{person.name}</strong><small>{person.role === "admin" ? "Administrator" : "Member"}</small></span>
            </button>
          ))}
          {!loading && !teammates.length && <div className="chat-no-people"><UserRound size={20} /><p>Invite a teammate by sharing your workspace link. They’ll appear here after registering.</p></div>}
        </aside>
        <div className="chat-conversation">
          {activeTeammate ? (
            <>
              <div className="chat-conversation-header">
                <span className="avatar">{activeTeammate.name.slice(0, 1).toUpperCase()}</span>
                <div><strong>{activeTeammate.name}</strong><small>{activeTeammate.role === "admin" ? "Administrator" : "Member"}</small></div>
              </div>
              <div className="chat-message-list">
                {!messages.length && <div className="chat-empty"><span><MessageCircle size={19} /></span><strong>Start a conversation</strong><p>Messages are private between you and {activeTeammate.name.split(" ")[0]}.</p></div>}
                {messages.map((message) => {
                  const mine = messageId(message.sender) === user.id;
                  return (
                    <div className={`chat-message-row${mine ? " mine" : ""}`} key={message._id}>
                      {!mine && <span className="avatar avatar-tiny">{activeTeammate.name.slice(0, 1)}</span>}
                      <div className="chat-bubble-wrap"><div className="chat-bubble">{message.content}</div><time>{new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" }).format(new Date(message.createdAt))}</time></div>
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>
              <form className="chat-compose" onSubmit={send}>
                <input value={draft} maxLength={2000} onChange={(event) => setDraft(event.target.value)} placeholder={`Message ${activeTeammate.name.split(" ")[0]}…`} aria-label="Message" />
                <button className="button button-primary" type="submit" disabled={!draft.trim()} aria-label="Send message"><Send size={16} /></button>
              </form>
            </>
          ) : !loading && (
            <div className="chat-empty chat-first-message"><span><MessageCircle size={20} /></span><strong>Your team, in sync</strong><p>Select a teammate to start a private conversation.</p></div>
          )}
        </div>
      </section>
    </div>
  );
}
