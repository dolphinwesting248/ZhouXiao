import { defineStore } from 'pinia'
import { ref } from 'vue'
import { http } from '@/api/http'
import { useAuthStore } from '@/stores/auth'

export type ChatMessage = {
  id: string
  role: 'user' | 'assistant'
  content: string
}

export type Conversation = {
  id: number
  title: string
  updatedAt: string
}

export type ChatSource =
  | { type: 'plain' }
  | { type: 'record'; date: string }
  | { type: 'attachment' }

type StreamEvent =
  | { type: 'delta'; content: string }
  | { type: 'done'; conversationId: number; title: string }
  | { type: 'error'; message: string }

export const useChatStore = defineStore('chat', () => {
  const conversations = ref<Conversation[]>([])
  const messages = ref<ChatMessage[]>([])
  const currentConversationId = ref<number | null>(null)
  const streaming = ref(false)
  const loadingHistory = ref(false)

  async function loadConversations() {
    const { data } = await http.get<{ conversations: Conversation[] }>('/chat/conversations')
    conversations.value = data.conversations
  }

  async function loadMessages(conversationId: number) {
    loadingHistory.value = true
    try {
      const { data } = await http.get<{ messages: ChatMessage[] }>(
        `/chat/conversations/${conversationId}/messages`
      )
      messages.value = data.messages.map((item) => ({ ...item, id: String(item.id) }))
      currentConversationId.value = conversationId
    } finally {
      loadingHistory.value = false
    }
  }

  function startNewConversation() {
    currentConversationId.value = null
    messages.value = []
  }

  async function rename(conversationId: number, title: string) {
    await http.patch(`/chat/conversations/${conversationId}`, { title })
    await loadConversations()
  }

  async function remove(conversationId: number) {
    await http.delete(`/chat/conversations/${conversationId}`)
    if (currentConversationId.value === conversationId) startNewConversation()
    await loadConversations()
  }

  async function send(query: string, source: ChatSource, files: File[]) {
    const auth = useAuthStore()
    streaming.value = true
    messages.value.push({ id: `u-${Date.now()}`, role: 'user', content: query })

    const assistantId = `a-${Date.now()}`
    messages.value.push({ id: assistantId, role: 'assistant', content: '' })

    const form = new FormData()
    form.append('query', query)
    if (source) form.append('source', JSON.stringify(source))
    if (currentConversationId.value) form.append('conversationId', String(currentConversationId.value))
    files.forEach((file) => form.append('files', file))

    try {
      const response = await fetch(`${import.meta.env.VITE_API_BASE ?? '/api'}/chat/stream`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${auth.tokenFor('user') ?? ''}` },
        body: form
      })

      if (!response.ok || !response.body) {
        throw new Error('对话服务暂时不可用')
      }

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const chunks = buffer.split('\n\n')
        buffer = chunks.pop() ?? ''

        for (const chunk of chunks) {
          const line = chunk.trim()
          if (!line.startsWith('data:')) continue
          const payload = JSON.parse(line.slice(5).trim()) as StreamEvent

          if (payload.type === 'delta') {
            const target = messages.value.find((item) => item.id === assistantId)
            if (target) target.content += payload.content
          }

          if (payload.type === 'done') {
            currentConversationId.value = payload.conversationId
            await loadConversations()
          }

          if (payload.type === 'error') {
            const target = messages.value.find((item) => item.id === assistantId)
            if (target) target.content = payload.message
          }
        }
      }
    } finally {
      streaming.value = false
    }
  }

  function reset() {
    conversations.value = []
    messages.value = []
    currentConversationId.value = null
  }

  return {
    conversations,
    messages,
    currentConversationId,
    streaming,
    loadingHistory,
    loadConversations,
    loadMessages,
    startNewConversation,
    rename,
    remove,
    send,
    reset
  }
})
