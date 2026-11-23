<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import type { ScrollbarInstance } from 'element-plus'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  ChatDotRound,
  Close,
  Delete,
  Edit,
  Paperclip,
  Position,
  Plus
} from '@element-plus/icons-vue'
import { useChatStore, type ChatSource } from '@/stores/chat'
import { useHealthStore } from '@/stores/health'
import { toDateKey } from '@/utils/validate'

const chat = useChatStore()
const health = useHealthStore()

const open = ref(false)
const input = ref('')
const scroller = ref<ScrollbarInstance>()

const attached = ref<{ kind: 'record'; date: string } | { kind: 'file'; file: File } | null>(null)
const recordDialog = ref(false)
const recordDate = ref(toDateKey(new Date()))
const fileInput = ref<HTMLInputElement>()

const pickerDisabled = computed(() => (date: Date) => !health.recordedSet.has(toDateKey(date)))
const source = computed<ChatSource>(() => {
  if (!attached.value) return { type: 'plain' }
  return attached.value.kind === 'record'
    ? { type: 'record', date: attached.value.date }
    : { type: 'attachment' }
})

function toggle() {
  open.value = !open.value
  if (open.value && chat.conversations.length === 0) {
    void chat.loadConversations()
  }
}

async function scrollToBottom() {
  await nextTick()
  scroller.value?.setScrollTop(Number.MAX_SAFE_INTEGER)
}

watch(
  () => chat.messages.map((item) => item.content).join(''),
  () => void scrollToBottom()
)

async function openConversation(id: number) {
  await chat.loadMessages(id)
  await scrollToBottom()
}

function pickRecord() {
  if (health.days.length === 0) {
    void health.loadDays()
  }
  recordDialog.value = true
}

function confirmRecord() {
  attached.value = { kind: 'record', date: recordDate.value }
  recordDialog.value = false
}

function pickFile() {
  fileInput.value?.click()
}

function onFileChange(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return

  if (!file.type.startsWith('image/') && !/\.(txt|md|pdf|docx?)$/i.test(file.name)) {
    ElMessage.warning('仅支持图片或 txt、md、pdf、doc 文档')
    return
  }

  attached.value = { kind: 'file', file }
}

async function submit() {
  const query = input.value.trim()
  if (!query || chat.streaming) return

  const pendingSource = source.value
  const files = attached.value?.kind === 'file' ? [attached.value.file] : []
  input.value = ''
  attached.value = null
  await scrollToBottom()

  await chat.send(query, pendingSource, files)
  await scrollToBottom()
}

async function renameConversation(id: number, current: string) {
  try {
    const { value } = await ElMessageBox.prompt('请输入新的会话标题', '重命名会话', {
      inputValue: current,
      inputValidator: (value) => (value?.trim() ? true : '标题不能为空')
    })
    await chat.rename(id, value.trim())
    ElMessage.success('已重命名')
  } catch {
    return
  }
}

async function deleteConversation(id: number) {
  try {
    await ElMessageBox.confirm('删除后不可恢复，确定删除该会话吗？', '删除会话', { type: 'warning' })
  } catch {
    return
  }

  await chat.remove(id)
  ElMessage.success('会话已删除')
}
</script>

<template>
  <div class="dock">
    <el-button class="ball" type="primary" circle size="large" @click="toggle">
      <el-icon :size="22"><Close v-if="open" /><ChatDotRound v-else /></el-icon>
    </el-button>

    <el-card v-show="open" class="panel" shadow="always">
      <div class="panel-head">
        <span>健康助手</span>
        <div class="head-actions">
          <el-button text :icon="Plus" @click="chat.startNewConversation()">新对话</el-button>
          <el-button text :icon="Close" @click="open = false" />
        </div>
      </div>

      <div class="panel-body">
        <aside class="history">
          <div class="history-title">历史会话</div>
          <el-scrollbar class="history-scroll">
            <div
              v-for="item in chat.conversations"
              :key="item.id"
              class="history-item"
              :class="{ active: chat.currentConversationId === item.id }"
              @click="openConversation(item.id)"
            >
              <span class="history-name">{{ item.title }}</span>
              <span class="history-ops">
                <el-button text size="small" :icon="Edit" @click.stop="renameConversation(item.id, item.title)" />
                <el-button text size="small" :icon="Delete" @click.stop="deleteConversation(item.id)" />
              </span>
            </div>
            <el-empty v-if="chat.conversations.length === 0" description="暂无会话" :image-size="60" />
          </el-scrollbar>
        </aside>

        <main class="conversation">
          <el-scrollbar ref="scroller" class="messages">
            <div v-for="message in chat.messages" :key="message.id" class="message" :class="message.role">
              <div class="bubble">{{ message.content || '…' }}</div>
            </div>
            <el-empty
              v-if="chat.messages.length === 0"
              description="可以问我任何健康相关的问题，也可以引用某天的打卡记录"
              :image-size="80"
            />
          </el-scrollbar>

          <div class="composer">
            <div v-if="attached" class="attachment">
              <el-tag closable @close="attached = null">
                引用{{ attached.kind === 'record' ? `打卡记录 ${attached.date}` : attached.file.name }}
              </el-tag>
            </div>

            <div class="composer-row">
              <el-input
                v-model="input"
                placeholder="输入消息…"
                :disabled="chat.streaming"
                @keyup.enter="submit"
              />
              <el-dropdown trigger="click" :disabled="chat.streaming">
                <el-button :icon="Paperclip" circle />
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item :icon="Paperclip" @click="pickFile">上传文件</el-dropdown-item>
                    <el-dropdown-item :icon="Position" @click="pickRecord">引用打卡记录</el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
              <el-button type="primary" :icon="Position" :loading="chat.streaming" @click="submit">发送</el-button>
            </div>
          </div>
        </main>
      </div>
    </el-card>

    <input ref="fileInput" type="file" hidden @change="onFileChange" />

    <el-dialog v-model="recordDialog" title="选择要引用的打卡日期" width="360px">
      <el-date-picker
        v-model="recordDate"
        type="date"
        value-format="YYYY-MM-DD"
        :disabled-date="pickerDisabled"
        placeholder="选择日期"
        style="width: 100%"
      />
      <template #footer>
        <el-button @click="recordDialog = false">取消</el-button>
        <el-button type="primary" @click="confirmRecord">引用</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.ball {
  position: fixed;
  right: 28px;
  bottom: 28px;
  width: 56px;
  height: 56px;
  z-index: 2000;
}

.panel {
  position: fixed;
  right: 28px;
  bottom: 96px;
  width: 720px;
  max-width: calc(100vw - 56px);
  height: 560px;
  max-height: calc(100vh - 140px);
  z-index: 2000;
  border-radius: 18px;
}

.panel :deep(.el-card__body) {
  padding: 0;
  height: 100%;
}

.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid var(--el-border-color-lighter);
  font-weight: 600;
}

.panel-body {
  display: flex;
  height: calc(100% - 53px);
}

.history {
  width: 200px;
  border-right: 1px solid var(--el-border-color-lighter);
  display: flex;
  flex-direction: column;
}

.history-title {
  padding: 12px 16px 8px;
  font-size: 12px;
  color: #a39a93;
}

.history-scroll {
  flex: 1;
}

.history-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 8px 12px;
  border-radius: 8px;
  margin: 0 8px 4px;
  cursor: pointer;
}

.history-item:hover,
.history-item.active {
  background: rgba(244, 100, 60, 0.1);
}

.history-name {
  flex: 1;
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.history-ops {
  display: none;
}

.history-item:hover .history-ops {
  display: flex;
}

.conversation {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.messages {
  flex: 1;
  padding: 16px;
}

.message {
  display: flex;
  margin-bottom: 12px;
}

.message.user {
  justify-content: flex-end;
}

.bubble {
  max-width: 78%;
  padding: 10px 14px;
  border-radius: 12px;
  line-height: 1.7;
  white-space: pre-wrap;
  background: #f4efe9;
  color: #3c3530;
}

.message.user .bubble {
  background: var(--brand-sunrise);
  color: #fff;
}

.composer {
  border-top: 1px solid var(--el-border-color-lighter);
  padding: 12px 16px;
}

.attachment {
  margin-bottom: 8px;
}

.composer-row {
  display: flex;
  gap: 8px;
  align-items: center;
}
</style>
