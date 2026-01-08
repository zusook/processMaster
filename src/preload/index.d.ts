import { ElectronAPI } from '@electron-toolkit/preload'

declare global {
  interface Window {
    // electron-vite 模板自带的 API
    electron: ElectronAPI

    // 我们自定义的 API (对应 src/preload/index.ts 里的暴露内容)
    api: {
      /**
       * 应用启动初始化
       * 检查是否有历史记录或本地文件
       */
       init: () => Promise<{
        status: 'active' | 'new_user';
        name?: string;
        data?: any;
        bgImage?: string; // 新增字段
      }>;

      /**
       * 获取所有计划列表
       * 返回文件名数组
       */
      getPlanList: () => Promise<string[]>;

      /**
       * 切换到指定计划
       * @param name 计划名称
       */
      switchPlan: (name: string) => Promise<{
        status: 'success' | 'error';
        data?: any
      }>;

      /**
       * 创建新计划
       * @param name 计划名称
       * @param data 初始 JSON 数据
       */
      createPlan: (name: string, data: any) => Promise<{
        status: 'success' | 'exist' | 'error';
        name?: string
      }>;

      /**
       * 保存当前计划进度
       * @param name 计划名称
       * @param data 完整 JSON 数据
       */
      saveCurrent: (name: string, data: any) => Promise<boolean>;

      // 在 api 对象里增加：
      selectBgImage: () => Promise<string | null>;
      clearBgImage: () => Promise<boolean>;
      // 在 api 对象里增加：
      saveAiConfig: (config: any) => Promise<boolean>;
      getAiConfig: () => Promise<{ baseUrl: string; apiKey: string; model: string }>;
    }
  }
}
