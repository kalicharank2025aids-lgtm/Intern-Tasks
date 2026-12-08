import { useEffect, useMemo, useState } from 'react'

import { ChatContext } from './chat-context'

const CHAT_STORAGE_KEY = 'aster-chats'
const THEME_STORAGE_KEY = 'aster-theme'

function readStoredValue(key, fallback) {
  try {
    const value = window.localStorage.getItem(key)
    return value ? JSON.parse(value) : fallback
  } catch {
    return fallback
  }
}

function createInitialState() {
  const chats = readStoredValue(CHAT_STORAGE_KEY, [])
  const safeChats = Array.isArray(chats) ? chats : []
  return {
    chats: safeChats,
    activeChatId: safeChats[0]?.id ?? null,
  }
}

export function ChatProvider({ children }) {
  const [chatState, setChatState] = useState(createInitialState)
  const [theme, setTheme] = useState(() => {
    const savedTheme = readStoredValue(THEME_STORAGE_KEY, 'dark')
    return savedTheme === 'light' ? 'light' : 'dark'
  })

  const activeChat = chatState.chats.find((chat) => chat.id === chatState.activeChatId) ?? null

  useEffect(() => {
    window.localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(chatState.chats))
  }, [chatState.chats])

  useEffect(() => {
    window.localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(theme))
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])

  function createChat() {
    const chat = {
      id: crypto.randomUUID(),
      title: '',
      messages: [],
      updatedAt: Date.now(),
    }
    setChatState((current) => ({
      chats: [chat, ...current.chats],
      activeChatId: chat.id,
    }))
    return chat.id
  }

  function selectChat(id) {
    setChatState((current) => ({ ...current, activeChatId: id }))
  }

  function appendMessage(chatId, message) {
    setChatState((current) => ({
      ...current,
      chats: current.chats
        .map((chat) => {
          if (chat.id !== chatId) return chat
          const messages = [...chat.messages, message]
          const firstUserMessage = messages.find((item) => item.role === 'user')
          return {
            ...chat,
            messages,
            title: chat.title || firstUserMessage?.content.slice(0, 40) || '',
            updatedAt: Date.now(),
          }
        })
        .sort((first, second) => second.updatedAt - first.updatedAt),
    }))
  }

  function toggleTheme() {
    setTheme((current) => current === 'dark' ? 'light' : 'dark')
  }

  const value = useMemo(() => ({
    chats: chatState.chats,
    activeChat,
    activeChatId: chatState.activeChatId,
    createChat,
    selectChat,
    appendMessage,
    theme,
    toggleTheme,
  }), [chatState, activeChat, theme])

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>
}
