// src/App.jsx

// 引入 React 路由组件
import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import { useState } from 'react';
import './App.css';

// ============================================================================
// 第一部分：极简版原生 IndexedDB (只保留写入定位的功能)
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
      // 现在只需要一个 locations 表来存 GPS 日志
      if (!db.objectStoreNames.contains('locations')) {
        db.createObjectStore('locations', { keyPath: 'id', autoIncrement: true });
      }
    };
  });
};

// 写入数据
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

// ============================================================================
// 第二部分：核心硬件 API 组件
// ============================================================================

// ---------------------------------------------------------
// 1. Dashboard 仪表盘 (处理 Geolocation API)
// ---------------------------------------------------------
const Dashboard = () => {
  const [location, setLocation] = useState(null);
  const [status, setStatus] = useState('');

  const getLocation = () => {
    if (!navigator.geolocation) {
      setStatus('Geolocation is not supported by your browser.');
      return;
    }
    
    setStatus('Locating...');
    
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const newLoc = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          timestamp: new Date().toISOString(),
          isSynced: navigator.onLine 
        };
        
        setLocation(newLoc);
        setStatus('Location acquired and saved locally.');
        
        // 存入本地 IndexedDB
        try {
          await addData('locations', newLoc);
        } catch (err) {
          console.error('Failed to save location data', err);
        }
      },
      (error) => {
        console.error(error);
        setStatus('Unable to retrieve your location. Please check permissions.');
      }
    );
  };

  return (
    <div className="card">
      <h2>GPS Tracking</h2>
      <p>Log your current coordinates for safety tracking.</p>
      
      <button className="btn btn-primary" onClick={getLocation}>
        Get Current Location
      </button>
      
      {status && <p className="status-message">{status}</p>}
      
      {location && (
        <div className="data-box">
          <p><strong>Latitude:</strong> {location.lat.toFixed(6)}</p>
          <p><strong>Longitude:</strong> {location.lng.toFixed(6)}</p>
          <p><strong>Time:</strong> {new Date(location.timestamp).toLocaleTimeString()}</p>
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------
// 2. EmergencyCamera 组件 (处理 Camera API)
// ---------------------------------------------------------
const EmergencyCamera = () => {
  const [photoInfo, setPhotoInfo] = useState('');
  // 新增一个状态，用来保存生成的可视化图片链接
  const [photoUrl, setPhotoUrl] = useState(null);

  const handleCapture = (event) => {
    const file = event.target.files[0];
    if (file) {
      // 提取并保存文字信息
      setPhotoInfo(`Photo captured: ${file.name} (${(file.size / 1024).toFixed(2)} KB)`);
      
      // 核心步骤：将拍摄到的实体文件，转换成浏览器可以直接渲染的临时 URL
      const objectUrl = URL.createObjectURL(file);
      setPhotoUrl(objectUrl);
    }
  };

  return (
    <div className="card">
      <h2>Emergency Camera</h2>
      <p>Take a photo of your surroundings to document your situation.</p>
      
      <label className="btn btn-secondary native-camera-label">
        Open Native Camera
        <input 
          type="file" 
          accept="image/*" 
          capture="environment" 
          onChange={handleCapture} 
          className="hidden-input" 
        />
      </label>
      
      {photoInfo && (
        <div className="data-box">
          <p>{photoInfo}</p>
        </div>
      )}

      {/* 新增的图片渲染区域：如果成功生成了图片 URL，就显示照片 */}
      {photoUrl && (
        <div style={{ marginTop: '15px', textAlign: 'center' }}>
          <img 
            src={photoUrl} 
            alt="Emergency view" 
            style={{ maxWidth: '100%', borderRadius: '8px', border: '1px solid #bdc3c7', display: 'block', margin: '0 auto' }} 
          />
        </div>
      )}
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
        
        {/* 导航栏去掉了 Contacts，现在只剩两个核心模块 */}
        <nav className="nav-links">
          <Link to="/">GPS</Link>
          <Link to="/camera">CAMERA</Link>
        </nav>

        <main className="main-content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/camera" element={<EmergencyCamera />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;