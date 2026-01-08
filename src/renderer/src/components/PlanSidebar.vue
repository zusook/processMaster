<script setup lang="ts">
import { ref, watch } from 'vue'

const props = defineProps<{
  isOpen: boolean,
  currentPlanName: string
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'select', name: string): void
  (e: 'create-new'): void
}>()

const list = ref<string[]>([])

// 每次打开时，自动刷新列表
watch(() => props.isOpen, async (val) => {
  if (val) {
    list.value = await window.api.getPlanList()
  }
})
</script>

<template>
  <div class="sidebar-wrapper">
    <div class="mask" :class="{ show: isOpen }" @click="emit('close')"></div>

    <div class="sidebar" :class="{ open: isOpen }">
      <div class="sidebar-header">
        <h2>🗂️ 我的计划</h2>
        <button class="close-btn" @click="emit('close')">×</button>
      </div>

      <div class="plan-list">
        <div
          v-for="name in list"
          :key="name"
          class="plan-item"
          :class="{ active: name === currentPlanName }"
          @click="emit('select', name)"
        >
          <span class="icon">{{ name === currentPlanName ? '👉' : '📄' }}</span>
          <span class="name">{{ name }}</span>
        </div>
      </div>

      <button class="btn-create" @click="emit('create-new')">
        + 创建新计划
      </button>
    </div>
  </div>
</template>

<style scoped>
/* 避免遮挡点击 */
.sidebar-wrapper { position: fixed; inset: 0; pointer-events: none; z-index: 200; }

.mask {
  position: absolute; inset: 0; background: rgba(0,0,0,0.2);
  opacity: 0; transition: opacity 0.3s; pointer-events: auto;
  visibility: hidden;
}
.mask.show { opacity: 1; visibility: visible; }

.sidebar {
  position: absolute; right: 0; top: 0; bottom: 0;
  width: 280px;
  background: var(--card-bg); /* 跟随主题 */
  backdrop-filter: blur(20px);
  border-left: 1px solid rgba(255,255,255,0.3);
  box-shadow: -5px 0 30px rgba(0,0,0,0.1);
  transform: translateX(100%);
  transition: transform 0.3s cubic-bezier(0.2, 0.8, 0.2, 1);
  pointer-events: auto;
  padding: 24px; display: flex; flex-direction: column;
}
.sidebar.open { transform: translateX(0); }

.sidebar-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
.sidebar-header h2 { margin: 0; font-size: 1.2rem; color: var(--text-main); }
.close-btn { background: none; border: none; font-size: 1.5rem; cursor: pointer; color: var(--text-sub); }

.plan-list { flex: 1; overflow-y: auto; margin-right: -10px; padding-right: 10px; }
.plan-item {
  display: flex; align-items: center; gap: 10px;
  padding: 12px 16px; margin-bottom: 8px;
  background: rgba(255,255,255,0.3); border-radius: 12px;
  cursor: pointer; transition: all 0.2s; border: 1px solid transparent;
}
.plan-item:hover { background: rgba(255,255,255,0.6); transform: translateX(-2px); }
.plan-item.active {
  background: var(--primary-light);
  border-color: var(--primary);
  color: var(--primary-dark); font-weight: bold;
}

.btn-create {
  margin-top: 20px; padding: 14px;
  background: var(--primary); color: white; border: none;
  border-radius: 12px; font-weight: bold; cursor: pointer;
  box-shadow: 0 4px 12px var(--primary-light);
}
.btn-create:hover { filter: brightness(1.1); }
</style>
