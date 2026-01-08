import { createApp } from 'vue'
import App from './App.vue'

// ⚠️ 这一行非常重要！
// 它引入了我们在 assets 里定义的全局样式（CSS变量、颜色、重置样式）
// 如果没有这一行，你的页面会变得很丑，而且皮肤切换功能会失效
import './assets/main.css'

// 创建 Vue 应用并挂载到 index.html 里的 <div id="app"> 上
createApp(App).mount('#app')
