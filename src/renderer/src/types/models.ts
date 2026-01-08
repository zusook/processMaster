// src/renderer/src/types/models.ts

// 1. 单个任务目标
export interface Goal {
  id: number;
  title: string;
  current: number;
  total: number;
  unit: string;
  temp?: string | number; // 临时输入框的值
}

// 2. 项目元数据
export interface ProjectMeta {
  name: string;
  levels: string[]; // 例如 ["萌新", "高手", "大师"]
}

// 3. 完整的 JSON 文件结构
export interface ProgressData {
  version: number;
  projectName: string;
  levelConfig: string[];
  goals: Goal[];
}

// 4. IPC 通信返回的结果格式
export type FileLoadResult =
  | { status: 'success'; path: string; data: ProgressData }
  | { status: 'error'; message?: string }
  | { status: 'empty' }
  | { status: 'canceled' };
