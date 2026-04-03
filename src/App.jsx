// src/App.jsx

// 引入 React 路由组件
import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
// 引入 React 状态和副作用钩子
import { useState, useEffect } from 'react';
// 引入全局样式
import './App.css';

// ============================================================================
// 第一部分：原生 IndexedDB 数据库封装
// ============================================================================
const DB_NAME = 'OutdoorTrekkerDB';
const DB_VERSION = 1;

// 初始化数据库
const initDB = () => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = (event) => reject('Database error: ' + event.target.errorCode);
    request.onsuccess = (event) => resolve(event.target.result);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      // 我们依然只需要一个 locations 表，但现在它会同时存储经纬度和照片数据
      if (!db.objectStoreNames.contains('locations')) {
        db.createObjectStore('locations', { keyPath: 'id', autoIncrement: true });
      }
    };
  });
};

// 增：写入数据
const addData = async (storeName, data) => {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([storeName], 'readwrite');
    const store = transaction.objectStore(storeName);
    const request = store.add(data);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

// 查：读取全部数据
const getAllData = async (storeName) => {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([storeName], 'readonly');
    const store = transaction.objectStore(storeName);
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

// 删：根据 ID 删除数据
const deleteData = async (storeName, id) => {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([storeName], 'readwrite');
    const store = transaction.objectStore(storeName);
    const request = store.delete(id);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
};

// 工具函数：将图片 File 对象转换为 Base64 字符串，以便存入 IndexedDB
const convertFileToBase64 = (file) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result);
    reader.onerror = (error) => reject(error);
  });
};


// ============================================================================
// 第二部分：核心业务组件 (合并了拍照与 GPS)
// ============================================================================

const EmergencyReport = () => {
  // 状态管理
  const [history, setHistory] = useState([]); // 存储历史记录列表
  const [status, setStatus] = useState(''); // 存储处理状态的提示信息
  const [isProcessing, setIsProcessing] = useState(false); // 标记是否正在处理（防止用户连按）

  // 从数据库加载历史记录
  const loadHistory = async () => {
    try {
      const data = await getAllData('locations');
      // 翻转数组，让最新拍摄的记录显示在最上面
      setHistory(data.reverse());
    } catch (err) {
      console.error('Failed to load history', err);
    }
  };

  // 组件挂载时自动读取一次数据
  useEffect(() => {
    loadHistory();
  }, []);

  // 核心功能：处理用户拍照后的逻辑 (获取照片 -> 转Base64 -> 获取GPS -> 合并保存)
  const handleCapture = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    setIsProcessing(true);
    setStatus('Processing image...');

    try {
      // 1. 将图片转换为 Base64 字符串
      const base64Photo = await convertFileToBase64(file);

      setStatus('Acquiring GPS location...');

      // 2. 检查浏览器是否支持 GPS
      if (!navigator.geolocation) {
        throw new Error('Geolocation is not supported by your browser.');
      }

      // 3. 调用 GPS API 获取当前坐标
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          // 4. 构建合并后的数据对象
          const newRecord = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            timestamp: new Date().toISOString(),
            photoData: base64Photo, // 将图片数据一并存入
            isSynced: navigator.onLine 
          };
          
          setStatus('Saving to local database...');
          
          // 5. 保存到 IndexedDB
          await addData('locations', newRecord);
          
          // 6. 成功后，重置状态并刷新列表
          setStatus('Report saved successfully!');
          setIsProcessing(false);
          loadHistory();
        },
        (error) => {
          console.error(error);
          setStatus('Failed to get location. Please ensure GPS is enabled.');
          setIsProcessing(false);
        },
        // 添加高精度要求，提高户外定位准确度
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );

    } catch (err) {
      console.error(err);
      setStatus(err.message || 'An error occurred during processing.');
      setIsProcessing(false);
    }
  };

  // 处理删除记录
  const handleDelete = async (id) => {
    try {
      await deleteData('locations', id);
      loadHistory();
    } catch (err) {
      console.error('Failed to delete record', err);
    }
  };

  return (
    <div>
      {/* 顶部操作卡片：拍照并记录 */}
      <div className="card">
        <h2>Emergency Reporter</h2>
        <p>Take a photo. Your GPS location will be automatically attached and saved offline.</p>
        
        {/* 如果正在处理，隐藏按钮以防重复点击，否则显示唤起相机的按钮 */}
        {isProcessing ? (
          <div className="data-box" style={{ textAlign: 'center', fontWeight: 'bold' }}>
            {status}
          </div>
        ) : (
          <label className="btn btn-secondary native-camera-label">
            Take Photo & Log Location
            <input 
              type="file" 
              accept="image/*" 
              capture="environment" 
              onChange={handleCapture} 
              className="hidden-input" 
            />
          </label>
        )}
        
        {/* 显示成功或失败的简短提示（非处理中时） */}
        {!isProcessing && status && (
          <p className="status-message" style={{ textAlign: 'center' }}>{status}</p>
        )}
      </div>

      {/* 历史记录展示卡片 */}
      <div className="card">
        <h2>Report History</h2>
        <p>Your saved photos and coordinates.</p>
        
        {history.length === 0 ? (
          <p className="empty-message">No reports found.</p>
        ) : (
          <ul className="contact-list">
            {/* 遍历渲染所有合并后的记录 */}
            {history.map((record) => (
              <li key={record.id} className="contact-item" style={{ flexDirection: 'column', alignItems: 'flex-start', paddingBottom: '20px' }}>
                
                {/* 渲染 Base64 图片 */}
                <div style={{ width: '100%', marginBottom: '15px' }}>
                  <img 
                    src={record.photoData} 
                    alt="Captured scene" 
                    style={{ width: '100%', borderRadius: '8px', border: '1px solid #eee', display: 'block' }} 
                  />
                </div>

                {/* 照片下方渲染 GPS 定位和时间 */}
                <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                  <div>
                    <strong style={{ display: 'block', marginBottom: '5px' }}>
                      {new Date(record.timestamp).toLocaleString()}
                    </strong>
                    <span style={{ display: 'block', fontSize: '0.85rem', color: '#7f8c8d' }}>
                      Latitude: {record.lat.toFixed(6)}
                    </span>
                    <span style={{ display: 'block', fontSize: '0.85rem', color: '#7f8c8d' }}>
                      Longitude: {record.lng.toFixed(6)}
                    </span>
                  </div>
                  
                  {/* 删除按钮 */}
                  <button 
                    className="btn btn-danger" 
                    onClick={() => handleDelete(record.id)}
                  >
                    Delete
                  </button>
                </div>

              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};


// ============================================================================
// 第三部分：主应用入口与前端路由配置
// ============================================================================
function App() {
  return (
    <Router>
      <div className="app-container">
        <header className="app-header">
          <h1>Outdoor Trekker</h1>
        </header>
        
        {/* 既然功能已经高度融合，导航栏只需要一个首页入口即可，保持界面极简 */}
        <nav className="nav-links">
          <Link to="/">REPORTER</Link>
        </nav>

        <main className="main-content">
          <Routes>
            <Route path="/" element={<EmergencyReport />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;