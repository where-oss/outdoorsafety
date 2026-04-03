// src/main.jsx

// 导入严格模式。严格模式不会渲染任何可见 UI，但它在开发阶段会故意把组件渲染两次，
// 用来检查你的代码有没有不安全的生命周期方法，或者有没有过时的 API 调用。
import { StrictMode } from 'react'
// 导入 React 18 版本提供的并发渲染根节点 API
import { createRoot } from 'react-dom/client'
// 导入上面的基础重置样式
import './index.css'
// 导入包含我们所有核心逻辑的 App 组件
import App from './App.jsx'

// 在 DOM 树中找到 id 等于 'root' 的元素（对应 index.html 里面的那个空 div）
// 并将包裹在 StrictMode 下的 App 彻底挂载并渲染进去，这就是 React SPA (单页应用) 启动的过程。
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)