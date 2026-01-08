import { contextBridge, ipcRenderer } from 'electron'

const api = {
  init: () => ipcRenderer.invoke('app:init'),
  getPlanList: () => ipcRenderer.invoke('app:getPlanList'),
  switchPlan: (name: string) => ipcRenderer.invoke('app:switchPlan', name),
  createPlan: (name: string, data: any) => ipcRenderer.invoke('app:createPlan', { name, data }),
  saveCurrent: (name: string, data: any) => ipcRenderer.invoke('app:saveCurrent', { name, data }),
  // 新增：背景图相关
  selectBgImage: () => ipcRenderer.invoke('dialog:selectBgImage'),
  clearBgImage: () => ipcRenderer.invoke('app:clearBgImage'),
  saveAiConfig: (config: any) => ipcRenderer.invoke('app:saveAiConfig', config),
  getAiConfig: () => ipcRenderer.invoke('app:getAiConfig')
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore
  window.api = api
}
