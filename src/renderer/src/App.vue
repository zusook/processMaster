<script setup lang="ts">
import { ref, watch, onMounted } from 'vue'
import DashboardHeader from './components/DashboardHeader.vue'
import GoalCard from './components/GoalCard.vue'
import PlanSidebar from './components/PlanSidebar.vue'
import { useProgressCalc } from './composables/useProgressCalc'
import AiAssistant from './components/AiAssistant.vue' // 👈 引入
import type { Goal, ProjectMeta, ProgressData } from './types/models'

// --- 1. 状态定义 ---
const currentPlanName = ref('')
const projectMeta = ref<ProjectMeta>({ name: '', levels: [] })
const goals = ref<Goal[]>([])

// 界面状态
const isNewUser = ref(true)    // 是否显示欢迎页（无计划时）
const isCreating = ref(false)  // 是否正在创建新计划
const showSidebar = ref(false) // 侧边栏开关

// 弹窗状态
const showTaskModal = ref(false)
const showSettingsModal = ref(false)
const showThemeModal = ref(false)
const showAiChat = ref(false) // 👈 新增状态控制显示

// 新建任务临时变量
const newItem = ref({ title: '', total: '', unit: '个' })
// 等级设置临时变量
const levelsInput = ref('')
// 新建计划名临时变量
const newPlanName = ref('')

const currentBgImage = ref('') // 存储当前背景图路径
// --- 2. 逻辑 Hook 引入 ---
// 计算总进度和等级
const { totalPercent, levelIndex, currentLevelTitle } = useProgressCalc(goals, projectMeta)

// --- 3. 核心业务逻辑 ---

// 统一的数据加载函数
const loadPlan = (name: string, data: ProgressData) => {
  currentPlanName.value = name
  projectMeta.value = {
    name: name, // 强制文件名即项目名
    levels: data.levelConfig || ['萌新', '入门', '熟练', '精通', '大师']
  }
  goals.value = data.goals || []

  // 退出各种中间状态，进入仪表盘
  isNewUser.value = false
  isCreating.value = false
  showSidebar.value = false
}

// 初始化：App 启动时询问主进程
onMounted(async () => {
  try {
    const res = await window.api.init()

    // 1. 先应用背景图 (如果有)
    if (res.bgImage) {
      applyBgImage(res.bgImage)
    }

    // 2. 再加载计划
    if (res.status === 'active') {
      loadPlan(res.name!, res.data)
    } else {
      isNewUser.value = true
    }
  } catch (e) { console.error(e) }
})

// 通用保存函数
const handleSave = async () => {
  // 只要不是在新用户状态，就保存
  if (!isNewUser.value && !isCreating.value && currentPlanName.value) {
    // console.log('💾 触发保存:', currentPlanName.value) // 调试用
    try {
      await window.api.saveCurrent(currentPlanName.value, pack())
    } catch (e) {
      console.error('保存失败:', e)
    }
  }
}
// 动作：切换计划
const handleSwitch = async (name: string) => {
  const res = await window.api.switchPlan(name)
  if (res.status === 'success') {
    loadPlan(name!, res.data)
  }
}

// 动作：创建新计划
const handleCreateConfirm = async () => {
  const name = newPlanName.value.trim()
  if (!name) return

  const initData: ProgressData = {
    version: 11,
    projectName: name,
    levelConfig: ['萌新', '熟练', '大师', '王者', '传说'], // 默认等级
    goals: []
  }

  const res = await window.api.createPlan(name, initData)

  if (res.status === 'exist') {
    alert('计划名称已存在，请换一个名字')
    return
  }

  if (res.status === 'success') {
    loadPlan(res.name!, initData)
    newPlanName.value = '' // 清空输入框
  }
}

// 动作：自动保存
// 监听数据变化，只要不是在新用户/创建模式，就自动写入文件
// ✅ 修改后的写法 (剥离 Vue 响应式，转为纯 JSON 数据)
const pack = () => {
  const rawData = {
    version: 11,
    projectName: currentPlanName.value,
    levelConfig: projectMeta.value.levels, // 如果 levels 也是响应式的，这里也会被处理
    goals: goals.value
  }
  // 核心魔法：转成字符串再转回来，彻底洗掉 Vue 的 Proxy 标记
  return JSON.parse(JSON.stringify(rawData))
}

watch([goals, projectMeta], async () => {
  if (!isNewUser.value && !isCreating.value && currentPlanName.value) {
    await window.api.saveCurrent(currentPlanName.value, pack())
  }
}, { deep: true })


// --- 4. 任务管理逻辑 (Goal Actions) ---

// ⚠️ 改为 async
const addGoalProgress = async (id: number, val: number) => {
  const g = goals.value.find(item => item.id === id)
  if (g) {
    // 1. 修改内存数据
    g.current = Number((g.current + val).toFixed(4)) // 防止小数精度问题

    // 2. 🔥 强制保存！(不等 watch 了)
    await handleSave()
  }
}

const deleteGoal = (id: number) => {
  if(confirm('确定删除此任务？无法恢复。')) {
    goals.value = goals.value.filter(g => g.id !== id)
  }
}

const confirmAddTask = async () => {
  if (!newItem.value.title || !newItem.value.total) return

  // 1. 推入新数据
  goals.value.push({
    id: Date.now(),
    title: newItem.value.title,
    current: 0,
    total: Number(newItem.value.total),
    unit: newItem.value.unit || '次'
  })

  // 2. 🔥 强制保存！
  await handleSave()

  // 3. 界面重置
  showTaskModal.value = false
  newItem.value = { title: '', total: '', unit: '个' }
}
// --- 5. 设置与皮肤逻辑 ---

const openSettings = () => {
  levelsInput.value = projectMeta.value.levels.join(',')
  showSettingsModal.value = true
}

const saveSettings = () => {
  const arr = levelsInput.value.split(/[,，]/).map(s => s.trim()).filter(s => s)
  if (arr.length > 0) {
    projectMeta.value.levels = arr
    showSettingsModal.value = false
  }
}

// 现代化主题配置
const THEMES = {
  'default': {
    name: '云端白',
    primary: '#6366f1', primaryLight: 'rgba(99, 102, 241, 0.2)',
    bgGradient: 'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)',
    card: 'rgba(255, 255, 255, 0.65)', cardBorder: 'rgba(255, 255, 255, 0.4)',
    text: '#1e293b', textSub: '#64748b'
  },
  'sunset': {
    name: '落日橘',
    primary: '#f43f5e', primaryLight: 'rgba(244, 63, 94, 0.2)',
    bgGradient: 'linear-gradient(120deg, #fccb90 0%, #d57eeb 100%)',
    card: 'rgba(255, 255, 255, 0.7)', cardBorder: 'rgba(255, 255, 255, 0.4)',
    text: '#881337', textSub: '#9f1239'
  },
  'forest': {
    name: '森之息',
    primary: '#059669', primaryLight: 'rgba(5, 150, 105, 0.2)',
    bgGradient: 'linear-gradient(120deg, #84fab0 0%, #8fd3f4 100%)',
    card: 'rgba(255, 255, 255, 0.7)', cardBorder: 'rgba(255, 255, 255, 0.4)',
    text: '#064e3b', textSub: '#047857'
  },
  'night': {
    name: '赛博夜',
    primary: '#22d3ee', primaryLight: 'rgba(34, 211, 238, 0.2)',
    bgGradient: 'linear-gradient(to top, #1e3c72 0%, #2a5298 100%)',
    card: 'rgba(15, 23, 42, 0.6)', cardBorder: 'rgba(255, 255, 255, 0.1)',
    text: '#f1f5f9', textSub: '#94a3b8'
  },
  // 👇 新增：凯蒂粉主题
  'kitty': {
    name: '凯蒂粉',
    // 核心粉色：蝴蝶结的颜色，鲜艳但不刺眼
    primary: '#fb7185',
    primaryLight: 'rgba(251, 113, 133, 0.25)',

    // 背景：奶油白 -> 梦幻樱花粉 -> 浅紫罗兰
    bgGradient: 'linear-gradient(135deg, #fff0f5 0%, #ffd6e7 60%, #e9d5ff 100%)',

    // 卡片：像牛奶一样的高透白
    card: 'rgba(255, 255, 255, 0.75)',
    cardBorder: 'rgba(255, 255, 255, 0.8)',

    // 文字：深树莓色 (比黑色更柔和，比灰色更甜美)
    text: '#881337',
    textSub: '#be123c'
  }
}

// 修改 changeTheme：切换主题时，如果没自定义图片，就用主题渐变
const changeTheme = (key: string) => {
  const t = THEMES[key]
  const root = document.documentElement

  // 设置主题色
  root.style.setProperty('--primary', t.primary)
  root.style.setProperty('--primary-light', t.primaryLight)
  root.style.setProperty('--card-bg', t.card)
  root.style.setProperty('--card-border', t.cardBorder)
  root.style.setProperty('--text-main', t.text)
  root.style.setProperty('--text-sub', t.textSub)

  // 设置主题自带的渐变 (作为后备)
  root.style.setProperty('--theme-gradient', t.bgGradient)

  showThemeModal.value = false
}
// --- 背景图逻辑 ---

// 辅助函数：应用背景到 CSS
const applyBgImage = (path: string) => {
  currentBgImage.value = path

  // 1. 处理 Windows 路径反斜杠 (把 \ 变成 /)
  const safePath = path.replace(/\\/g, '/')

  // 2. 核心：处理中文路径和空格，必须用 encodeURI
  // 格式必须是: file:///C:/Users/...
  const fileUrl = `file:///${encodeURI(safePath)}`

  console.log('正在应用背景:', fileUrl) // 调试日志

  // 3. 拼接 CSS (加一层半透明黑罩，防止图片太亮看不清字)
  const cssValue = `linear-gradient(rgba(0,0,0,0.2), rgba(0,0,0,0.2)), url("${fileUrl}")`

  // 4. 设置变量
  document.documentElement.style.setProperty('--bg-image', cssValue)
  document.documentElement.classList.add('has-custom-bg')
}

// 动作：用户点击上传
const handleUploadBg = async () => {
  const path = await window.api.selectBgImage()
  if (path) {
    applyBgImage(path)
    showThemeModal.value = false // 选完自动关弹窗
  }
}

// 动作：用户点击恢复默认
const handleResetBg = async () => {
  await window.api.clearBgImage()
  currentBgImage.value = ''
  document.documentElement.style.removeProperty('--bg-image')
  document.documentElement.classList.remove('has-custom-bg')
}
</script>

<template>
  <div class="window-drag-handle"></div>
  <div id="app-container">
    <AiAssistant :is-open="showAiChat"
    :plan-context="{
    name: projectMeta.name,
    level: currentLevelTitle,
    percent: totalPercent,
    goals: goals
    }" @close="showAiChat = false" />
    <div v-if="isNewUser || isCreating" class="welcome-screen">
      <div class="welcome-card">
        <h1>🚀 开启新篇章</h1>
        <p class="subtitle">为你的目标起个名字，开始记录点滴进步</p>

        <input
          v-model="newPlanName"
          class="welcome-input"
          placeholder="例如: 2026考研计划"
          @keyup.enter="handleCreateConfirm"
          autofocus
        />

        <div class="welcome-actions">
          <button class="btn-primary-lg" @click="handleCreateConfirm">立即创建</button>
          <button v-if="!isNewUser" class="btn-link" @click="isCreating = false">返回上一页</button>
        </div>
      </div>
    </div>

    <div v-else>
      <DashboardHeader
        :project-name="projectMeta.name"
        :percent="totalPercent"
        :level-title="currentLevelTitle"
        :level-index="levelIndex"
        @open-sidebar="showSidebar = true"
        @open-settings="openSettings"
        @open-theme="showThemeModal = true"
        @open-ai="showAiChat = true"
      />

      <div v-if="goals.length === 0" class="empty-state">
        <h3>🌱 暂无任务</h3>
        <p>点击下方按钮，设立你的第一个小目标</p>
      </div>

      <GoalCard
        v-for="goal in goals"
        :key="goal.id"
        :goal="goal"
        @add-progress="addGoalProgress"
        @delete="deleteGoal"
      />

      <button class="btn-add-big" @click="showTaskModal = true">
        + 新建任务目标
      </button>
    </div>

    <PlanSidebar
      :is-open="showSidebar"
      :current-plan-name="currentPlanName"
      @close="showSidebar = false"
      @select="handleSwitch"
      @create-new="isCreating = true; showSidebar = false; newPlanName = ''"
    />

    <div class="mask" :class="{ show: showTaskModal }" @click.self="showTaskModal = false">
      <div class="modal">
        <h2>新建里程碑</h2>
        <input v-model="newItem.title" class="form-input" placeholder="任务名称 (例: 背单词)">
        <input v-model="newItem.total" type="number" class="form-input" placeholder="目标总量 (例: 5000)">
        <input v-model="newItem.unit" class="form-input" placeholder="单位 (例: 个)">
        <button class="btn-submit" @click="confirmAddTask">确认创建</button>
      </div>
    </div>

    <div class="mask" :class="{ show: showSettingsModal }" @click.self="showSettingsModal = false">
      <div class="modal">
        <h2>自定义等级</h2>
        <p class="hint">用逗号分隔，从低到高排列</p>
        <textarea v-model="levelsInput" class="form-input" rows="5" placeholder="菜鸟, 新手, 高手..."></textarea>
        <button class="btn-submit" @click="saveSettings">保存生效</button>
      </div>
    </div>

    <div class="mask" :class="{ show: showThemeModal }" @click.self="showThemeModal = false">
      <div class="modal">
        <h2>选择主题</h2>

        <div class="theme-grid">
          <div
            v-for="(t, k) in THEMES" :key="k"
            class="theme-block"
            :style="{background: t.primary}"
            :title="t.name"
            @click="changeTheme(k as string)"
          >
            <span style="font-size:0.8rem; color:white; font-weight:bold; text-shadow:0 1px 2px rgba(0,0,0,0.3)">
              {{ t.name }}
            </span>
          </div>
        </div>

        <div class="custom-bg-section">
          <h3>自定义壁纸</h3>
          <div class="bg-actions">
            <button class="btn-upload" @click="handleUploadBg">
              🖼️ 选择图片
            </button>
            <button v-if="currentBgImage" class="btn-reset" @click="handleResetBg">
              ↺ 恢复默认
            </button>
          </div>
          <p v-if="currentBgImage" class="bg-path-hint">已应用: {{ currentBgImage }}</p>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
#app-container {
  max-width: 700px;
  width: 100%;
  margin: 0 auto;
  padding-bottom: 50px;
}

/* --- 欢迎页样式 --- */
.welcome-screen {
  height: 80vh;
  display: flex;
  justify-content: center;
  align-items: center;
  animation: fadeUp 0.6s ease-out;
}
.welcome-card {
  text-align: center;
  background: var(--card-bg);
  backdrop-filter: blur(20px);
  padding: 50px;
  border-radius: 30px;
  box-shadow: 0 20px 40px -10px rgba(0,0,0,0.1);
  border: 1px solid var(--card-border);
}
.welcome-card h1 { margin: 0 0 10px 0; font-size: 2.5rem; color: var(--text-main); }
.subtitle { color: var(--text-sub); margin-bottom: 40px; }

.welcome-input {
  display: block;
  width: 300px;
  margin: 0 auto 30px auto;
  padding: 18px;
  font-size: 1.2rem;
  text-align: center;
  border: 2px solid rgba(0,0,0,0.1);
  border-radius: 16px;
  background: rgba(255,255,255,0.5);
  outline: none;
  transition: all 0.3s;
}
.welcome-input:focus {
  border-color: var(--primary);
  background: white;
  box-shadow: 0 0 0 4px var(--primary-light);
}

.btn-primary-lg {
  padding: 16px 40px;
  font-size: 1.1rem;
  font-weight: bold;
  color: white;
  background: var(--primary);
  border: none;
  border-radius: 14px;
  cursor: pointer;
  box-shadow: 0 10px 20px -5px var(--primary-light);
  transition: transform 0.2s;
}
.btn-primary-lg:hover { transform: scale(1.05); }

.btn-link {
  display: block;
  margin: 20px auto 0 auto;
  background: none; border: none;
  color: var(--text-sub);
  cursor: pointer;
  text-decoration: underline;
}

/* --- 通用 UI --- */
.empty-state {
  text-align: center;
  padding: 40px;
  margin-bottom: 20px;
  border: 2px dashed var(--card-border);
  border-radius: 20px;
  color: var(--text-sub);
}

.btn-add-big {
  width: 100%;
  padding: 20px;
  background: rgba(255,255,255,0.3);
  border: 2px dashed var(--text-sub);
  color: var(--text-sub);
  font-size: 1rem;
  font-weight: 600;
  border-radius: 16px;
  cursor: pointer;
  transition: all 0.3s;
}
.btn-add-big:hover {
  border-color: var(--primary);
  color: var(--primary);
  background: var(--primary-light);
}

/* --- 弹窗样式 --- */
.mask {
  position: fixed; top: 0; left: 0; width: 100%; height: 100%;
  background: rgba(0,0,0,0.3);
  z-index: 50;
  display: flex; justify-content: center; align-items: center;
  backdrop-filter: blur(5px);
  opacity: 0; pointer-events: none; transition: opacity 0.3s;
}
.mask.show { opacity: 1; pointer-events: auto; }

.modal {
  background: var(--card-bg);
  backdrop-filter: blur(20px);
  width: 90%; max-width: 360px;
  padding: 30px;
  border-radius: 24px;
  box-shadow: 0 25px 50px -12px rgba(0,0,0,0.25);
  border: 1px solid var(--card-border);
  transform: scale(0.95); transition: transform 0.3s;
}
.mask.show .modal { transform: scale(1); }

.modal h2 { margin-top: 0; color: var(--text-main); }
.hint { font-size: 0.85rem; color: var(--text-sub); margin-bottom: 10px; }

.form-input {
  width: 100%; box-sizing: border-box;
  padding: 12px; margin-bottom: 15px;
  border: 1px solid rgba(0,0,0,0.1);
  border-radius: 10px;
  background: rgba(255,255,255,0.6);
}
.btn-submit {
  width: 100%; padding: 14px;
  background: var(--primary); color: white;
  border: none; border-radius: 12px; font-weight: bold;
  cursor: pointer;
}

.theme-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 15px; }
.theme-block {
  height: 60px; border-radius: 12px; cursor: pointer;
  display: flex; align-items: center; justify-content: center;
  box-shadow: 0 4px 10px rgba(0,0,0,0.1);
  transition: transform 0.2s;
}
.theme-block:hover { transform: scale(1.05); }
/* src/renderer/src/App.vue */

/* 自定义背景区域样式 */
.custom-bg-section {
  margin-top: 25px;
  padding-top: 20px;
  border-top: 1px solid rgba(0,0,0,0.1);
}
.custom-bg-section h3 { margin: 0 0 15px 0; font-size: 1rem; color: var(--text-main); }

.bg-actions { display: flex; gap: 10px; }

.btn-upload {
  flex: 1; padding: 10px;
  background: rgba(255,255,255,0.5); border: 1px solid var(--card-border);
  border-radius: 10px; cursor: pointer; color: var(--text-main); font-weight: bold;
  transition: all 0.2s;
}
.btn-upload:hover { background: white; border-color: var(--primary); color: var(--primary); }

.btn-reset {
  padding: 10px 15px;
  background: none; border: 1px solid transparent;
  color: var(--text-sub); cursor: pointer; border-radius: 10px;
}
.btn-reset:hover { background: rgba(0,0,0,0.05); color: var(--text-main); }

.bg-path-hint {
  font-size: 0.7rem; color: var(--text-sub); margin-top: 8px;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
@keyframes fadeUp {
  from { opacity: 0; transform: translateY(20px); }
  to { opacity: 1; transform: translateY(0); }
}
.window-drag-handle {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 40px; /* 这个高度正好覆盖掉 body 的顶部 padding */
  z-index: 9999; /* 保证它在最上层 */

  /* 核心：让这块透明区域可以拖动窗口 */
  -webkit-app-region: drag;
}
</style>
