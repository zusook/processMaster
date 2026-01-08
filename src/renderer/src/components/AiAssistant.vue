<script setup lang="ts">
import { ref, nextTick, onMounted, watch } from 'vue'
import MarkdownIt from 'markdown-it'

// 接收父组件数据
const props = defineProps<{
  isOpen: boolean
  planContext: {
    name: string
    level: string
    percent: string
    goals: any[]
  }
}>()

const emit = defineEmits<{ (e: 'close'): void }>()
const md = new MarkdownIt()

// --- 状态 ---
const boxWidth = ref(380)
const boxHeight = ref(600)
const isResizing = ref(false)

const showSettings = ref(false)
const showApiKey = ref(false) // 👈 新增：控制 API Key 显示/隐藏
const loading = ref(false)
const inputMsg = ref('')
const chatContainer = ref<HTMLElement | null>(null)

interface Message { role: 'user' | 'assistant' | 'system'; content: string }
const messages = ref<Message[]>([
  { role: 'assistant', content: '你好！我是你的专属教练。有什么可以帮你的吗？' }
])

const config = ref({
  baseUrl: 'https://api.deepseek.com',
  apiKey: '',
  model: 'deepseek-chat',
  sendKey: 'Enter'
})

// --- 逻辑 ---

onMounted(async () => {
  const saved = await window.api.getAiConfig()
  if (saved) {
    config.value = { ...config.value, ...saved }
  }
  if (!saved?.apiKey) showSettings.value = true
})

const saveConfig = async () => {
  await window.api.saveAiConfig(JSON.parse(JSON.stringify(config.value)))
  showSettings.value = false
  messages.value.push({ role: 'assistant', content: '✅ 配置已保存' })
}

// System Prompt
const getSystemPrompt = () => {
  const { name, level, percent, goals } = props.planContext
  const goalsStr = goals.map(g =>
    `- ${g.title}: 当前 ${g.current}/${g.total} ${g.unit}`
  ).join('\n') || '（暂无任务）'

  return `
你是一位专业的“目标达成教练”。
用户当前的计划如下：
- 计划名称：${name}
- 当前等级：${level} (总进度 ${percent}%)
- 具体任务情况：
${goalsStr}

请根据上述信息回答用户。回答请尽量简短精炼，使用 Markdown 格式。
`.trim()
}

// 按键处理
const handleKeydown = (e: KeyboardEvent) => {
  if (e.isComposing) return
  if (config.value.sendKey === 'Enter') {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  } else {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault()
      sendMessage()
    }
  }
}

// 发送消息
const sendMessage = async () => {
  const text = inputMsg.value.trim()
  if (!text || loading.value) return
  if (!config.value.apiKey) {
    showSettings.value = true
    return alert('请先配置 API Key')
  }

  messages.value.push({ role: 'user', content: text })
  inputMsg.value = ''
  scrollToBottom()
  loading.value = true

  try {
    let baseUrl = config.value.baseUrl.replace(/\/+$/, '')
    if (baseUrl.endsWith('/v1')) baseUrl = baseUrl.slice(0, -3)
    const url = `${baseUrl}/v1/chat/completions`

    const apiMessages = [
      { role: 'system', content: getSystemPrompt() },
      ...messages.value.map(m => ({ role: m.role, content: m.content }))
    ]

    messages.value.push({ role: 'assistant', content: '' })
    const currentMsgIndex = messages.value.length - 1

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${config.value.apiKey}`
      },
      body: JSON.stringify({
        model: config.value.model,
        messages: apiMessages,
        stream: true,
        temperature: 0.7
      })
    })

    if (!response.ok) {
      const err = await response.text()
      throw new Error(`Error ${response.status}: ${err}`)
    }

    if (!response.body) throw new Error('Response body is empty')

    const reader = response.body.getReader()
    const decoder = new TextDecoder('utf-8')
    let buffer = ''

    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      const chunk = decoder.decode(value, { stream: true })
      buffer += chunk
      const lines = buffer.split('\n')
      buffer = lines.pop() || ''

      for (const line of lines) {
        const trimmed = line.trim()
        if (!trimmed || trimmed === 'data: [DONE]') continue
        if (trimmed.startsWith('data: ')) {
          try {
            const jsonStr = trimmed.replace('data: ', '')
            const json = JSON.parse(jsonStr)
            const content = json.choices?.[0]?.delta?.content || ''
            if (content) {
              messages.value[currentMsgIndex].content += content
              scrollToBottom()
            }
          } catch (e) {
            console.warn('流解析错误', e)
          }
        }
      }
    }
  } catch (e: any) {
    const lastMsg = messages.value[messages.value.length - 1]
    if (lastMsg.role === 'assistant' && lastMsg.content === '') {
      lastMsg.content = `❌ 请求失败: ${e.message}`
    } else {
      messages.value.push({ role: 'assistant', content: `❌ 请求失败: ${e.message}` })
    }
  } finally {
    loading.value = false
    scrollToBottom()
  }
}

const scrollToBottom = async () => {
  await nextTick()
  if (chatContainer.value) {
    chatContainer.value.scrollTop = chatContainer.value.scrollHeight
  }
}

watch(() => props.isOpen, (val) => {
  if (val) scrollToBottom()
})

const startResize = (e: MouseEvent) => {
  e.preventDefault()
  isResizing.value = true
  const startX = e.clientX; const startY = e.clientY
  const startW = boxWidth.value; const startH = boxHeight.value
  const onMouseMove = (ev: MouseEvent) => {
    boxWidth.value = Math.max(300, startW + (startX - ev.clientX))
    boxHeight.value = Math.max(400, startH + (startY - ev.clientY))
  }
  const onMouseUp = () => { isResizing.value = false; document.removeEventListener('mousemove', onMouseMove); document.removeEventListener('mouseup', onMouseUp) }
  document.addEventListener('mousemove', onMouseMove); document.addEventListener('mouseup', onMouseUp)
}
</script>

<template>
  <div class="ai-wrapper">
    <div class="mask" :class="{ show: isOpen }" @click="emit('close')"></div>

    <div class="chat-window" :class="{ open: isOpen, resizing: isResizing }" :style="{ width: boxWidth + 'px', height: boxHeight + 'px' }">
      <div class="resize-handle" @mousedown="startResize"><div class="handle-icon"></div></div>

      <div class="chat-header">
        <div class="title">
          <span>🤖 智能教练</span>
          <span v-if="loading" class="typing">正在输入...</span>
        </div>
        <div class="actions">
          <button class="icon-btn" @click="showSettings = !showSettings">⚙️</button>
          <button class="icon-btn" @click="emit('close')">×</button>
        </div>
      </div>

      <div v-if="showSettings" class="settings-panel">
        <h3>配置</h3>
        <div class="form-group"><label>API 地址</label><input v-model="config.baseUrl"></div>

        <div class="form-group">
          <label>API Key</label>
          <div class="input-wrapper">
            <input
              v-model="config.apiKey"
              :type="showApiKey ? 'text' : 'password'"
              placeholder="sk-..."
            >
            <button class="eye-btn" @click="showApiKey = !showApiKey" title="显示/隐藏">
              {{ showApiKey ? '👁️' : '🔒' }}
            </button>
          </div>
        </div>

        <div class="form-group"><label>模型名称</label><input v-model="config.model"></div>

        <div class="form-group radio-group">
          <label>发送快捷键</label>
          <div class="radios">
            <label>
              <input type="radio" v-model="config.sendKey" value="Enter">
              <span class="radio-text">Enter 发送 (Shift 换行)</span>
            </label>
            <label>
              <input type="radio" v-model="config.sendKey" value="CtrlEnter">
              <span class="radio-text">Ctrl + Enter 发送</span>
            </label>
          </div>
        </div>

        <button class="btn-save" @click="saveConfig">保存</button>
      </div>

      <div v-else class="chat-area">
        <div class="messages" ref="chatContainer">
          <div v-for="(msg, i) in messages" :key="i" class="message-row" :class="msg.role">
            <div class="avatar">{{ msg.role === 'user' ? '👤' : '🤖' }}</div>
            <div v-if="msg.content" class="bubble markdown-body" v-html="md.render(msg.content)"></div>
            <div v-else class="bubble loading-bubble"><span class="dot">·</span><span class="dot">·</span><span class="dot">·</span></div>
          </div>
        </div>
        <div class="input-area">
          <textarea
            v-model="inputMsg"
            :placeholder="config.sendKey === 'Enter' ? 'Enter 发送, Shift+Enter 换行' : 'Ctrl+Enter 发送, Enter 换行'"
            @keydown="handleKeydown"
          ></textarea>
          <button class="btn-send" :disabled="loading" @click="sendMessage">➤</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* 保持原有基础样式 */
.ai-wrapper { position: fixed; inset: 0; pointer-events: none; z-index: 300; }
.mask { position: absolute; inset: 0; background: rgba(0,0,0,0.2); opacity: 0; transition: opacity 0.3s; pointer-events: auto; visibility: hidden; }
.mask.show { opacity: 1; visibility: visible; }
.chat-window { position: absolute; right: 20px; bottom: 20px; background: var(--card-bg); backdrop-filter: blur(25px); border: 1px solid var(--card-border); border-radius: 20px; box-shadow: 0 20px 50px rgba(0,0,0,0.25); display: flex; flex-direction: column; overflow: hidden; transform: translateY(20px) scale(0.95); opacity: 0; visibility: hidden; transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.3s; pointer-events: auto; }
.chat-window.open { transform: translateY(0) scale(1); opacity: 1; visibility: visible; }
.chat-window.resizing { transition: none; user-select: none; }
.resize-handle { position: absolute; top: 0; left: 0; width: 25px; height: 25px; cursor: nwse-resize; z-index: 50; padding: 5px; }
.handle-icon { width: 100%; height: 100%; border-top: 3px solid var(--primary); border-left: 3px solid var(--primary); border-top-left-radius: 4px; opacity: 0.5; }
.resize-handle:hover .handle-icon { opacity: 1; }
.chat-header { padding: 15px 15px 15px 35px; border-bottom: 1px solid rgba(0,0,0,0.05); display: flex; justify-content: space-between; align-items: center; background: rgba(255,255,255,0.3); }
.title { font-weight: bold; color: var(--text-main); display: flex; align-items: center; gap: 8px; }
.typing { font-size: 0.8rem; color: var(--primary); animation: pulse 1s infinite; }
.icon-btn { background: none; border: none; cursor: pointer; font-size: 1.2rem; color: var(--text-sub); }
.chat-area { flex: 1; display: flex; flex-direction: column; overflow: hidden; }
.messages { flex: 1; overflow-y: auto; padding: 15px; display: flex; flex-direction: column; gap: 15px; }
.message-row { display: flex; gap: 10px; max-width: 90%; }
.message-row.user { align-self: flex-end; flex-direction: row-reverse; }
.message-row.assistant { align-self: flex-start; }
.avatar { width: 32px; height: 32px; background: rgba(255,255,255,0.5); border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 1.2rem; flex-shrink: 0; }
.bubble { padding: 10px 14px; border-radius: 12px; font-size: 0.95rem; line-height: 1.5; word-wrap: break-word; }
.user .bubble { background: var(--primary); color: white; border-bottom-right-radius: 2px; }
.assistant .bubble { background: rgba(255,255,255,0.6); color: var(--text-main); border-bottom-left-radius: 2px; }
.loading-bubble { display: flex; gap: 4px; color: var(--text-sub); padding: 10px 18px; }
.dot { animation: bounce 1.4s infinite ease-in-out both; }
.dot:nth-child(1) { animation-delay: -0.32s; }
.dot:nth-child(2) { animation-delay: -0.16s; }

.input-area { padding: 10px; background: rgba(255,255,255,0.4); display: flex; gap: 10px; align-items: flex-end; }
textarea { flex: 1; height: 40px; min-height: 40px; max-height: 120px; border: none; background: rgba(255,255,255,0.6); border-radius: 10px; padding: 10px; outline: none; resize: none; font-family: inherit; }
textarea:focus { background: white; }
.btn-send { width: 40px; height: 40px; border: none; background: var(--primary); color: white; border-radius: 10px; cursor: pointer; display: flex; align-items: center; justify-content: center; }
.settings-panel { padding: 20px; color: var(--text-main); }
.form-group { margin-bottom: 15px; }
.form-group label { display: block; font-size: 0.9rem; margin-bottom: 5px; color: var(--text-sub); }
.form-group input { width: 100%; padding: 10px; border-radius: 8px; border: 1px solid rgba(0,0,0,0.1); background: rgba(255,255,255,0.5); outline: none; box-sizing: border-box; }

/* ✨ 新增样式：带图标的输入框容器 */
.input-wrapper {
  position: relative;
  width: 100%;
}
.input-wrapper input {
  padding-right: 40px; /* 给右边的眼睛留位置 */
}
.eye-btn {
  position: absolute;
  right: 5px; top: 50%; transform: translateY(-50%);
  background: none; border: none; cursor: pointer;
  font-size: 1rem; padding: 5px; opacity: 0.6;
}
.eye-btn:hover { opacity: 1; }

/* ✨ 修复样式：自适应的单选框组 */
.radio-group .radios {
  display: flex;
  gap: 15px;
  flex-wrap: wrap; /* 关键：允许换行 */
}
.radio-group label {
  display: flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  margin-bottom: 0;
  white-space: nowrap; /* 关键：防止文字被截断 */
}
.radio-text {
  font-size: 0.9rem;
}

.btn-save { width: 100%; padding: 12px; background: var(--primary); color: white; border: none; border-radius: 10px; cursor: pointer; }

:deep(.markdown-body p) { margin: 0 0 8px 0; }
:deep(.markdown-body ul) { margin: 0 0 8px 20px; padding: 0; }
:deep(.markdown-body code) { background: rgba(0,0,0,0.1); padding: 2px 4px; border-radius: 4px; font-family: monospace; }
:deep(.markdown-body pre) { background: rgba(0,0,0,0.05); padding: 10px; border-radius: 8px; overflow-x: auto; }

@keyframes pulse { 50% { opacity: 0.5; } }
@keyframes bounce { 0%, 80%, 100% { transform: scale(0); } 40% { transform: scale(1); } }
</style>
