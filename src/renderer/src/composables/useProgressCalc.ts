import { computed, Ref } from 'vue'
import type { Goal, ProjectMeta } from '../types/models'

export function useProgressCalc(goals: Ref<Goal[]>, projectMeta: Ref<ProjectMeta>) {

  // 1. 计算总进度 (保留4位小数)
  const totalPercent = computed(() => {
    if (goals.value.length === 0) return '0.0000';

    let sum = 0;
    goals.value.forEach(g => {
      // 核心算法：每个任务贡献度 = min(1, 当前/总)
      // 避免超过 100% 的任务拉高整体进度
      sum += Math.min(1, g.current / Math.max(g.total, 1));
    });

    // 平均值算法
    return (sum / goals.value.length * 100).toFixed(4);
  });

  // 2. 计算当前等级索引
  const levelIndex = computed(() => {
    const arr = projectMeta.value.levels;
    if (!arr || arr.length === 0) return 0;

    const p = parseFloat(totalPercent.value) / 100;

    // 如果进度100%，直接满级
    if (p >= 1) return arr.length - 1;

    // 否则按比例分配
    return Math.floor(p * arr.length);
  });

  // 3. 获取当前等级称号
  const currentLevelTitle = computed(() => {
    const arr = projectMeta.value.levels;
    if (!arr || arr.length === 0) return 'Lv.0';
    return arr[levelIndex.value] || arr[0];
  });

  return { totalPercent, levelIndex, currentLevelTitle };
}
