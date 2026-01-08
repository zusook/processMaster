// src/main/index.ts
import { app, shell, BrowserWindow, ipcMain, dialog, Menu } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import fs from 'fs'

// --- 1. 动态加载 Store (适配 v11.0.2) ---
let storeInstance: any = null;

async function getStore() {
  if (storeInstance) return storeInstance;
  const { default: Store } = await import('electron-store');
  storeInstance = new Store();
  return storeInstance;
}

// --- 2. 定义数据仓库路径 ---
const APP_DATA_PATH = join(app.getPath('documents'), 'ProgressMaster');

if (!fs.existsSync(APP_DATA_PATH)) {
  fs.mkdirSync(APP_DATA_PATH, { recursive: true });
}

const getPath = (name: string) => join(APP_DATA_PATH, `${name}.json`);

function createWindow(): void {
  // Create the browser window.
  const mainWindow = new BrowserWindow({
    width: 900,
    height: 670,
    show: false,
    // 👇 1. 保持这一行 (隐藏丑陋的原生白条)
    titleBarStyle: 'hidden',

    // 👇 2. ✅ 新增这一段配置 (让 Windows 把按钮画回来)
    titleBarOverlay: {
      color: '#00000000', // 设置为全透明，不遮挡背景
      symbolColor: '#555555', // 按钮图标颜色(深灰色)
      height: 35 // 按钮区域高度
    },

    // Mac 专用配置 (保留不动)
    trafficLightPosition: { x: 15, y: 15 },
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      // 👇👇👇【新增这一行】允许读取本地图片 👇👇👇
      webSecurity: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // --- 原生菜单栏 ---
  const template = [
    {
      label: '文件',
      submenu: [
        {
          label: '打开...',
          accelerator: 'CmdOrCtrl+O',
          click: () => mainWindow.webContents.send('menu-action', 'open')
        },
        {
          label: '另存为...',
          accelerator: 'CmdOrCtrl+Shift+S',
          click: () => mainWindow.webContents.send('menu-action', 'saveAs')
        },
        { type: 'separator' },
        { label: '退出', role: 'quit' }
      ]
    },
    {
      label: '视图',
      submenu: [
        { role: 'reload', label: '刷新' },
        { role: 'toggleDevTools', label: '开发者工具' }
      ]
    }
  ] as any;
  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.electron')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  createWindow()

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// --- IPC 业务逻辑 ---

// 1. 初始化 (合并了背景图逻辑)
ipcMain.handle('app:init', async () => {
  const store = await getStore();

  const lastPlanName = store.get('lastPlanName');
  const customBg = store.get('customBgImage'); // 获取背景

  let result: any = { status: 'new_user', bgImage: customBg };

  // A. 尝试打开上次记录的计划
  if (lastPlanName && fs.existsSync(getPath(lastPlanName))) {
    try {
      const content = fs.readFileSync(getPath(lastPlanName), 'utf-8');
      result = {
        status: 'active',
        name: lastPlanName,
        data: JSON.parse(content),
        bgImage: customBg
      };
    } catch (e) { console.error('读取失败', e) }
  } else {
    // B. 如果上次的找不到了，扫描文件夹
    const files = fs.readdirSync(APP_DATA_PATH).filter(f => f.endsWith('.json'));
    if (files.length > 0) {
      const name = files[0].replace('.json', '');
      const content = fs.readFileSync(getPath(name), 'utf-8');
      store.set('lastPlanName', name);
      result = {
        status: 'active',
        name,
        data: JSON.parse(content),
        bgImage: customBg
      };
    }
  }

  return result;
});

// 2. 获取计划列表
ipcMain.handle('app:getPlanList', async () => {
  if (!fs.existsSync(APP_DATA_PATH)) return [];
  const files = fs.readdirSync(APP_DATA_PATH).filter(f => f.endsWith('.json'));
  return files
    .map(f => {
      const fullPath = join(APP_DATA_PATH, f);
      const stats = fs.statSync(fullPath);
      return { name: f.replace('.json', ''), mtime: stats.mtimeMs };
    })
    .sort((a, b) => b.mtime - a.mtime)
    .map(item => item.name);
});

// 3. 切换计划
ipcMain.handle('app:switchPlan', async (_e, name: string) => {
  const path = getPath(name);
  if (fs.existsSync(path)) {
    const content = fs.readFileSync(path, 'utf-8');
    const store = await getStore();
    store.set('lastPlanName', name);
    return { status: 'success', data: JSON.parse(content) };
  }
  return { status: 'error' };
});

// 4. 创建新计划
ipcMain.handle('app:createPlan', async (_e, { name, data }) => {
  const safeName = name.replace(/[\\/:*?"<>|]/g, "_").trim();
  if(!safeName) return { status: 'error' };

  const path = getPath(safeName);
  if (fs.existsSync(path)) return { status: 'exist' };

  fs.writeFileSync(path, JSON.stringify(data, null, 2));
  const store = await getStore();
  store.set('lastPlanName', safeName);

  return { status: 'success', name: safeName };
});

// 5. 保存当前进度
ipcMain.handle('app:saveCurrent', async (_e, { name, data }) => {
  if (!name) return false;
  const path = getPath(name);
  fs.writeFileSync(path, JSON.stringify(data, null, 2));
  return true;
});

// 6. 选择背景图片
ipcMain.handle('dialog:selectBgImage', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    properties: ['openFile'],
    filters: [
      { name: 'Images', extensions: ['jpg', 'png', 'jpeg', 'webp', 'gif'] }
    ]
  })

  if (canceled || filePaths.length === 0) return null

  const imagePath = filePaths[0]
  const store = await getStore()
  store.set('customBgImage', imagePath)

  return imagePath
})

// 7. 清除背景图片
ipcMain.handle('app:clearBgImage', async () => {
  const store = await getStore()
  store.delete('customBgImage')
  return true
})
// 8. 保存 AI 配置
ipcMain.handle('app:saveAiConfig', async (_e, config) => {
  const store = await getStore()
  store.set('aiConfig', config)
  return true
})

// 9. 获取 AI 配置
ipcMain.handle('app:getAiConfig', async () => {
  const store = await getStore()
  return store.get('aiConfig', {
    // 默认配置 (示例：可以使用 DeepSeek 或 Kimi 的地址)
    baseUrl: 'https://api.deepseek.com',
    apiKey: '',
    model: 'deepseek-chat'
  })
})
