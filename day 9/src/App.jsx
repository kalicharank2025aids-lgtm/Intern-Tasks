import { useState } from 'react'
import './App.css'
import {
  ArrowUp,
  Check,
  ChevronDown,
  Copy,
  Menu,
  MessageSquare,
  Moon,
  Plus,
  Sparkles,
  Sun,
  X,
} from 'lucide-react'
import { Button } from './components/ui/button'
import { useChat } from './context/useChat'

const suggestions = [
  {
    icon: '✳',
    title: 'Explain a complex topic',
    prompt: 'Explain quantum computing in simple terms',
  },
  {
    icon: '⌘',
    title: 'Help me write',
    prompt: 'Help me write a thoughtful thank-you note',
  },
  {
    icon: '⌁',
    title: 'Brainstorm ideas',
    prompt: 'Give me some creative ideas for a weekend project',
  },
  {
    icon: '⌨',
    title: 'Write some code',
    prompt: 'Show me a simple React hook for debouncing input',
  },
]

function App() {
  const {
    chats,
    activeChat,
    activeChatId,
    createChat,
    selectChat,
    appendMessage,
    theme,
    toggleTheme,
  } = useChat()
  const [message, setMessage] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [error, setError] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const messages = activeChat?.messages ?? []

  async function sendMessage(value = message) {
    const text = value.trim()
    if (!text || isSending) return
    if (text.length > 4000) {
      setError('Messages must be 4,000 characters or fewer.')
      return
    }

    const chatId = activeChatId ?? createChat()
    const userMessage = { role: 'user', content: text, id: crypto.randomUUID() }
    const conversation = [...messages, userMessage]
    appendMessage(chatId, userMessage)
    setMessage('')
    setError('')
    setIsSending(true)
    setSidebarOpen(false)

    try {
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: conversation
            .slice(-20)
            .map(({ role, content }) => ({ role, content })),
        }),
      })
      let data
      try {
        data = await response.json()
      } catch {
        throw new Error('Unable to reach the chat service. Please check that the backend is running.')
      }
      if (!response.ok) {
        throw new Error(data.error || 'The assistant could not respond. Please try again.')
      }
      if (typeof data.reply !== 'string' || !data.reply.trim()) {
        throw new Error('The assistant returned an empty response. Please try again.')
      }
      appendMessage(chatId, {
        role: 'assistant',
        content: data.reply,
        id: crypto.randomUUID(),
      })
    } catch (requestError) {
      appendMessage(chatId, {
        role: 'assistant',
        content: `Sorry, ${requestError.message}`,
        id: crypto.randomUUID(),
        isError: true,
      })
    } finally {
      setIsSending(false)
    }
  }

  function startNewChat() {
    createChat()
    setError('')
    setSidebarOpen(false)
  }

  function handleSubmit(event) {
    event.preventDefault()
    sendMessage()
  }

  function handleComposerKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      sendMessage()
    }
  }

  return (
    <div className="chat-app">
      {sidebarOpen && (
        <button
          aria-label="Close navigation"
          className="sidebar-backdrop"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <div className="sidebar-top">
          <div className="brand-row">
            <div className="brand-mark"><Sparkles size={18} /></div>
            <span className="brand-name">Aster</span>
            <button
              aria-label="Close navigation"
              className="icon-button mobile-close"
              onClick={() => setSidebarOpen(false)}
            >
              <X size={18} />
            </button>
          </div>
          <button className="new-chat-button" onClick={startNewChat}>
            <Plus size={17} />
            <span>New chat</span>
            <span className="shortcut">⌘ K</span>
          </button>
          <div className="history-heading">YOUR CHATS</div>
          <nav className="chat-history" aria-label="Chat history">
            {chats.map((chat) => (
              <button
                className={`history-item ${chat.id === activeChatId ? 'history-active' : ''}`}
                key={chat.id}
                onClick={() => {
                  selectChat(chat.id)
                  setSidebarOpen(false)
                }}
              >
                <MessageSquare size={15} />
                <span>{chat.title || 'New conversation'}</span>
              </button>
            ))}
            {chats.length === 0 && (
              <p className="history-empty">Your conversations will appear here</p>
            )}
          </nav>
        </div>
        <div className="sidebar-bottom">
          <button className="theme-toggle" onClick={toggleTheme}>
            {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            <span>{theme === 'dark' ? 'Light appearance' : 'Dark appearance'}</span>
          </button>
          <div className="profile-row">
            <div className="profile-avatar">Y</div>
            <div className="profile-copy">
              <strong>Your workspace</strong>
              <span>Personal</span>
            </div>
            <ChevronDown size={16} className="profile-chevron" />
          </div>
        </div>
      </aside>

      <main className="chat-main">
        <header className="topbar">
          <button
            aria-label="Open navigation"
            className="icon-button mobile-menu"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu size={19} />
          </button>
          <div className="model-selector">
            <span>Aster</span>
            <span className="model-label">2.5 Flash</span>
            <ChevronDown size={15} />
          </div>
          <button
            aria-label="Toggle color theme"
            className="icon-button topbar-theme"
            onClick={toggleTheme}
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </header>

        <section className={`conversation ${messages.length ? 'conversation-active' : ''}`}>
          {messages.length === 0 ? (
            <div className="welcome">
              <div className="welcome-orb"><Sparkles size={23} /></div>
              <p className="welcome-eyebrow">YOUR THOUGHTFUL AI ASSISTANT</p>
              <h1>What’s on your mind?</h1>
              <p className="welcome-subtitle">
                Ask anything, explore an idea, or get a little help with your day.
              </p>
              <div className="suggestion-grid">
                {suggestions.map((suggestion) => (
                  <Button
                    variant="outline"
                    size="lg"
                    className="suggestion-card"
                    key={suggestion.title}
                    onClick={() => sendMessage(suggestion.prompt)}
                    disabled={isSending}
                  >
                    <span className="suggestion-icon">{suggestion.icon}</span>
                    <span className="suggestion-title">{suggestion.title}</span>
                    <span className="suggestion-prompt">{suggestion.prompt}</span>
                  </Button>
                ))}
              </div>
            </div>
          ) : (
            <div className="message-list" aria-live="polite">
              {messages.map((item) => (
                <article className={`message-row ${item.role}`} key={item.id}>
                  {item.role === 'assistant' && (
                    <div className={`assistant-avatar ${item.isError ? 'error-avatar' : ''}`}>
                      <Sparkles size={16} />
                    </div>
                  )}
                  <div className="message-content">
                    {item.role === 'user' ? (
                      <div className="user-bubble">{item.content}</div>
                    ) : (
                      <>
                        <div className={`assistant-text ${item.isError ? 'error-text' : ''}`}>
                          {item.content}
                        </div>
                        {!item.isError && <MessageActions content={item.content} />}
                      </>
                    )}
                  </div>
                </article>
              ))}
              {isSending && (
                <div className="message-row assistant" aria-label="Assistant is thinking">
                  <div className="assistant-avatar"><Sparkles size={16} /></div>
                  <div className="typing-indicator"><i /><i /><i /></div>
                </div>
              )}
              {error && <p className="inline-error" role="alert">{error}</p>}
            </div>
          )}
        </section>

        <div className="composer-wrap">
          {error && messages.length === 0 && (
            <p className="inline-error composer-error" role="alert">{error}</p>
          )}
          <form className="composer" onSubmit={handleSubmit}>
            <textarea
              aria-label="Message"
              placeholder="Message Aster..."
              value={message}
              onChange={(event) => {
                setMessage(event.target.value)
                if (error) setError('')
              }}
              onKeyDown={handleComposerKeyDown}
              maxLength={4000}
              rows={1}
              disabled={isSending}
            />
            <div className="composer-footer">
              <span className="composer-note">
                <span className="composer-sparkle">✳</span> Aster can make mistakes. Check important info.
              </span>
              <div className="composer-actions">
                {message.length > 3500 && (
                  <span className="character-count">{message.length}/4000</span>
                )}
                <button
                  aria-label="Send message"
                  className="send-button"
                  type="submit"
                  disabled={!message.trim() || isSending}
                >
                  {isSending ? <span className="send-spinner" /> : <ArrowUp size={18} />}
                </button>
              </div>
            </div>
          </form>
        </div>
      </main>
    </div>
  )
}

function MessageActions({ content }) {
  const [copied, setCopied] = useState(false)

  async function copyMessage() {
    await navigator.clipboard.writeText(content)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }

  return (
    <button className="copy-button" onClick={copyMessage} aria-label="Copy response">
      {copied ? <Check size={14} /> : <Copy size={14} />}
      <span>{copied ? 'Copied' : 'Copy'}</span>
    </button>
  )
}

export default App
