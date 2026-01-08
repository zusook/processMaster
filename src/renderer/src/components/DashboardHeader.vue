<script setup lang="ts">

// 接收父组件传来的数据
defineProps<{
  percent: string
  levelTitle: string
  levelIndex: number
  projectName: string
}>()

// 定义事件：告诉父组件我要干什么
const emit = defineEmits<{
  (e: 'open-sidebar'): void // 👈 新增：打开侧边栏
  (e: 'open-settings'): void
  (e: 'open-theme'): void
  (e: 'open-ai'): void // 👈 新增事件
}>()
</script>

<template>
  <div class="dashboard">
    <div class="top-bar">
      <div class="project-info">
        <span class="project-label">当前计划</span>
        <h2 class="project-name">{{ projectName }}</h2>
      </div>

      <div class="tool-icons">
        <button class="icon-btn highlight" @click="emit('open-sidebar')">
          <span class="icon">🗂️</span> 我的计划
        </button>
        <button class="icon-btn highlight" style="background:var(--bg-gradient); color: white;" @click="emit('open-ai')">
          <span class="icon">🤖</span> AI
        </button>
        <div class="divider"></div>

        <button class="icon-btn" title="切换皮肤" @click="emit('open-theme')">
          🎨
        </button>
        <button class="icon-btn" title="等级设置" @click="emit('open-settings')">
          ⚙️
        </button>
      </div>
    </div>

    <div class="hero-section">
      <div class="level-badge" @click="emit('open-settings')" title="点击修改等级规则">
        <span class="lv-num">Lv.{{ levelIndex + 1 }}</span>
        <span class="lv-text">{{ levelTitle }}</span>
        <span class="lv-arrow">›</span>
      </div>

      <div class="big-percent">
        {{ percent }}<span class="percent-symbol">%</span>
      </div>

      <div class="hero-track">
        <div class="hero-fill" :style="{ width: percent + '%' }"></div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.dashboard {
  /* 毛玻璃容器 */
  background: var(--card-bg);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);

  border-radius: 28px;
  box-shadow: 0 20px 40px -10px rgba(0,0,0,0.1);
  border: 1px solid var(--card-border);
  overflow: hidden;
  margin-bottom: 30px;
  transition: all 0.3s;
}

/* --- 顶部栏样式 --- */
.top-bar {
  padding: 20px 30px;
  display: flex; justify-content: space-between; align-items: center;
  border-bottom: 1px solid rgba(0,0,0,0.03);
  /* 允许拖动窗口，但按钮区域要排除 */
  -webkit-app-region: drag;
}

.project-info {
  display: flex; flex-direction: column;
  align-items: flex-start;
  line-height: 1.2;
}
.project-label { font-size: 0.75rem; color: var(--text-sub); margin-bottom: 2px; }
.project-name {
  margin: 0; font-size: 1.2rem; color: var(--text-main); font-weight: 800;
  /* 文字过长省略 */
  max-width: 200px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}

.tool-icons {
  -webkit-app-region: no-drag; /* 按钮区域不可拖动窗口，否则无法点击 */
  display: flex; align-items: center; gap: 8px;
}

.divider { width: 1px; height: 18px; background: rgba(0,0,0,0.1); margin: 0 6px; }

/* 通用图标按钮 */
.icon-btn {
  display: flex; align-items: center; gap: 6px;
  padding: 8px 12px;
  border-radius: 10px; border: none;
  background: rgba(255,255,255,0.4);
  color: var(--text-sub);
  font-size: 0.9rem; font-weight: 600;
  cursor: pointer; transition: all 0.2s;
}
.icon-btn:hover { background: white; color: var(--primary); transform: translateY(-1px); }

/* ✨ 高亮按钮 (我的计划) */
.icon-btn.highlight {
  background: var(--primary-light);
  color: var(--primary); /* 使用主色 */
  border: 1px solid rgba(0,0,0,0.05);
}
.icon-btn.highlight:hover {
  background: var(--primary);
  color: white;
  box-shadow: 0 4px 12px var(--primary-light);
}
.icon-btn .icon { font-size: 1rem; }

/* --- 数据展示区样式 --- */
.hero-section {
  padding: 40px; text-align: center;
  background: linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.4) 100%);
}

.level-badge {
  display: inline-flex; align-items: center; gap: 6px;
  background: var(--primary-light);
  color: var(--primary); /* 使用主色文字，不使用 dark，保持通透感 */
  padding: 6px 16px;
  border-radius: 20px;
  font-weight: 800; font-size: 0.9rem;
  margin-bottom: 20px;
  cursor: pointer; transition: transform 0.2s;
  box-shadow: 0 2px 8px rgba(0,0,0,0.05);
  border: 1px solid rgba(255,255,255,0.4);
}
.level-badge:hover { transform: scale(1.05); background: white; }
.lv-arrow { opacity: 0.5; font-size: 1.1em; margin-left: 2px; }

.big-percent {
  font-size: 5rem; font-weight: 900; line-height: 1; letter-spacing: -2px;
  /* 炫酷的文字渐变 */
  background: linear-gradient(135deg, var(--text-main) 20%, var(--primary) 100%);
  -webkit-background-clip: text; -webkit-text-fill-color: transparent;
  margin-bottom: 30px; font-variant-numeric: tabular-nums;
  filter: drop-shadow(0 4px 10px rgba(0,0,0,0.1));
}
.percent-symbol { font-size: 2rem; -webkit-text-fill-color: var(--text-light); font-weight: 400; margin-left: 4px; }

.hero-track {
  height: 16px; background: rgba(0,0,0,0.06); border-radius: 10px;
  overflow: hidden; box-shadow: inset 0 2px 4px rgba(0,0,0,0.05);
}
.hero-fill {
  height: 100%; background: var(--primary);
  /* 动态条纹 */
  background-image: linear-gradient(45deg,rgba(255,255,255,.2) 25%,transparent 25%,transparent 50%,rgba(255,255,255,.2) 50%,rgba(255,255,255,.2) 75%,transparent 75%,transparent);
  background-size: 1rem 1rem;
  transition: width 0.8s cubic-bezier(0.34, 1.56, 0.64, 1); /* 弹性动画 */
  box-shadow: 0 0 20px var(--primary-light);
}
</style>
