<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Goal } from '../types/models' // 引用上一轮定义的接口

const props = defineProps<{ goal: Goal }>()
const emit = defineEmits<{
  (e: 'add-progress', id: number, val: number): void
  (e: 'delete', id: number): void
}>()

const tempInput = ref<string>('')

// 组件内计算逻辑
const percent = computed(() => {
  if (!props.goal.total) return '0.0000'
  const val = (props.goal.current / props.goal.total * 100)
  return Math.min(100, val).toFixed(4)
})

const handleAdd = () => {
  const val = parseFloat(tempInput.value)
  if (val) {
    emit('add-progress', props.goal.id, val)
    tempInput.value = ''
  }
}
</script>

<template>
  <div class="card">
    <div class="card-top">
      <div class="task-info">
        <h3>{{ goal.title }}</h3>
        <div class="task-meta">
          {{ goal.current.toLocaleString() }} / {{ goal.total.toLocaleString() }} {{ goal.unit }}
        </div>
      </div>
      <div class="micro-percent">{{ percent }}<span>%</span></div>
    </div>

    <div class="progress-track">
      <div class="progress-fill" :style="{ width: percent + '%' }"></div>
    </div>

    <div class="input-row">
      <input
        v-model="tempInput"
        type="number"
        class="inp-main"
        placeholder="今日进展..."
        @keyup.enter="handleAdd"
      >
      <button class="btn" @click="handleAdd">+ 记录</button>
      <button class="btn btn-del" @click="emit('delete', goal.id)">🗑</button>
    </div>
  </div>
</template>

/* src/renderer/src/components/GoalCard.vue */

<style scoped>
.card {
  background: var(--card-bg);
  backdrop-filter: blur(12px);
  padding: 24px;
  border-radius: 20px;
  border: 1px solid var(--card-border);
  margin-bottom: 20px;
  box-shadow: var(--shadow-sm);

  /* 悬停时的物理反馈 */
  transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1), box-shadow 0.3s, border-color 0.3s;
}

.card:hover {
  transform: translateY(-4px) scale(1.005);
  box-shadow: var(--shadow-lg);
  border-color: rgba(255,255,255,0.8);
  z-index: 10;
}

.card-top { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 16px; }

.task-info h3 { margin: 0; font-size: 1.15rem; color: var(--text-main); font-weight: 700; }
.task-meta {
  font-size: 0.85rem; color: var(--text-sub); margin-top: 6px;
  background: rgba(0,0,0,0.04); padding: 2px 8px; border-radius: 6px;
  display: inline-block;
}

.micro-percent {
  font-size: 1.5rem; font-weight: 800; color: var(--primary);
  font-variant-numeric: tabular-nums;
}
.micro-percent span { font-size: 0.9rem; color: var(--text-light); margin-left: 2px; }

/* 进度条 */
.progress-track {
  height: 10px; background: var(--track-bg); border-radius: 6px;
  overflow: hidden; margin-bottom: 24px;
}
.progress-fill {
  height: 100%;
  background: var(--primary);
  /* 渐变填充 */
  background: linear-gradient(90deg, var(--primary) 0%, var(--primary-light) 150%);
  transition: width 0.4s ease-out;
  border-radius: 6px;
}

/* 输入区域 */
.input-row { display: flex; gap: 10px; }

.inp-main {
  flex: 1; padding: 10px 15px;
  border: 1px solid transparent;
  border-radius: 10px;
  outline: none;
  background: rgba(255,255,255,0.5);
  color: var(--text-main);
  transition: all 0.2s;
}
.inp-main:focus {
  background: white;
  box-shadow: 0 0 0 3px var(--primary-light);
}

.btn {
  padding: 0 20px; border-radius: 10px; border: none; cursor: pointer;
  font-weight: 600; color: white;
  background: var(--primary);
  transition: opacity 0.2s, transform 0.1s;
  box-shadow: 0 4px 10px var(--primary-light);
}
.btn:hover { opacity: 0.9; transform: translateY(-1px); }
.btn:active { transform: translateY(1px); }

.btn-del {
  background: #fee2e2; color: #ef4444; padding: 0 14px;
  box-shadow: none;
}
.btn-del:hover { background: #fecaca; }
</style>
