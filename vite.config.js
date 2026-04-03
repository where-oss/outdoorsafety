// vite.config.js

// 导入 Vite 的核心配置定义函数，用于在书写配置时获得代码提示
import { defineConfig } from 'vite'
// 导入 Vite 的 React 插件，让 Vite 能够识别并编译 React 的 JSX 语法
import react from '@vitejs/plugin-react'
// 导入 Vite 的 PWA 插件，这是将普通网页变成离线 App 的核心引擎
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    // 启用 React 支持
    react(),
    
    // 配置 PWA 插件的所有参数
    VitePWA({
      // registerType: 'autoUpdate' 表示只要服务器上有新版本的 Service Worker，
      // 浏览器就会在后台静默下载并更新，用户下次打开应用时直接生效，无需手动确认。
      registerType: 'autoUpdate', 
      
      // includeAssets: 告诉打包工具在构建时，把 public 文件夹下的这些图标文件也算作“必须的静态资源”。
      // 这样断网情况下，你的 App 依然能正常显示小图标。
      includeAssets: ['favicon.svg', 'icons.svg'],
      
      // manifest: Web App Manifest（网络应用清单）。
      // 这是一个极其关键的配置，它直接告诉手机操作系统（如 iOS Safari 或 Android Chrome）
      // 当用户把网页“添加到主屏幕”时，这个 App 该叫什么名字、用什么图标、长什么样。
      manifest: {
        name: 'Outdoor Trekker Safety', // 应用的全称，在安装提示或权限申请时显示
        short_name: 'Trekker', // 安装到手机桌面后，图标下方显示的短名称（名字太长会被截断）
        description: 'Offline-capable GPS tracking and emergency reporting for outdoor safety.', 
        theme_color: '#ffffff', // 定义手机顶部系统状态栏（显示电量、时间的地方）的背景色
        background_color: '#ffffff', // 定义应用刚启动，内容还没渲染出来时，屏幕短暂过渡的背景色
        
        // display: 'standalone' 是一把钥匙。它告诉手机：隐藏掉浏览器的地址输入栏和底部的工具栏，
        // 让整个网页全屏显示，彻底伪装成一个原生的 App。
        display: 'standalone', 
        
        // 定义应用图标。操作系统会根据设备的屏幕分辨率（DPI），自动在这里挑选最合适的尺寸来展示。
        icons: [
          {
            src: 'tent.png', // 图标相对 public 文件夹的路径
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'tent512.png',
            sizes: '512x512',
            type: 'image/png',
            // purpose: 'any maskable' 是一个现代安卓特性。
            // 允许系统根据用户手机当前的主题设置（比如所有图标都是圆形、或全是方角），自动裁剪你的图标以保持统一。
            purpose: 'any maskable'
          }
        ]
      },
      
      // workbox: 配置底层的 Service Worker 缓存策略。
      workbox: {
        // globPatterns 告诉 Service Worker 去匹配并缓存所有这些后缀的文件。
        // js, css, html 是网页的逻辑和结构，ico, png, svg 是视觉资产。
        // 把它们全部存在手机本地，就实现了“即使没有网，App 也能秒开”的黑魔法。
        globPatterns: ['**/*.{js,css,html,ico,png,svg}']
      }
    })
  ]
})