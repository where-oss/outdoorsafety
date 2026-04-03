// src/App.jsx

import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import { useState, useEffect } from 'react';
import './App.css';

// ============================================================================
// 第一部分：原生 IndexedDB (包含增、查、删)
// ============================================================================
const DB_NAME = 'OutdoorTrekkerDB';
const DB_VERSION = 1;

const initDB = () => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = (event) => reject('Database error: ' + event.target.errorCode);
    request.onsuccess = (event) => resolve(event.target.result);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains('locations')) {
        db.createObjectStore('locations', { keyPath: 'id', autoIncrement: true });
      }
    };
  });
};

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

// 新增：读取全部数据 (Read)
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

// 新增：根据 ID 删除数据 (Delete)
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

// ============================================================================
// 第二部分：核心硬件 API 组件
// ============================================================================

// ---------------------------------------------------------
// 1. Dashboard 仪表盘 (处理 Geolocation API 和 历史记录 CRUD)
// ---------------------------------------------------------
const Dashboard = () => {
  const [location, setLocation] = useState(null);
  const [status, setStatus] = useState('');
  // 新增状态：用于存储历史定位记录列表
  const [history, setHistory] = useState([]);

  // 查：从 IndexedDB 加载历史记录
  const loadHistory = async () => {
    try {
      const data = await getAllData('locations');
      // 将数据反转，让最新定位的显示在最上面
      setHistory(data.reverse());
    } catch (err) {
      console.error('Failed to load history', err);
    }
  };

  // 页面初次加载时，读取一次历史记录
  useEffect(() => {
    loadHistory();
  }, []);

  // 增：获取新位置并保存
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
        
        try {
          // 保存到数据库
          await addData('locations', newLoc);
          // 保存成功后，刷新下方的历史记录列表
          loadHistory();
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

  // 删：根据记录 ID 删除特定的位置数据
  const handleDelete = async (id) => {
    try {
      await deleteData('locations', id);
      // 删除成功后，刷新列表
      loadHistory();
    } catch (err) {
      console.error('Failed to delete record', err);
    }
  };

  return (
    <div>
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

      {/* 新增的 UI 区块：展示并管理历史记录 */}
      <div className="card">
        <h2>Location History</h2>
        <p>Review or delete your previously saved locations.</p>
        
        {history.length === 0 ? (
          <p className="empty-message">No location records found.</p>
        ) : (
          <ul className="contact-list">
            {history.map((record) => (
              <li key={record.id} className="contact-item" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
                <div style={{ marginBottom: '10px' }}>
                  <strong>{new Date(record.timestamp).toLocaleString()}</strong>
                  <span style={{ display: 'block', fontSize: '0.85rem', color: '#7f8c8d' }}>
                    Lat: {record.lat.toFixed(4)}, Lng: {record.lng.toFixed(4)}
                  </span>
                </div>
                <button 
                  className="btn btn-danger" 
                  onClick={() => handleDelete(record.id)}
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

// ---------------------------------------------------------
// 2. EmergencyCamera 组件 (处理 Camera API 和 图片预览)
// ---------------------------------------------------------
const EmergencyCamera = () => {
  const [photoInfo, setPhotoInfo] = useState('');
  const [photoUrl, setPhotoUrl] = useState(null);

  const handleCapture = (event) => {
    const file = event.target.files[0];
    if (file) {
      setPhotoInfo(`Photo captured: ${file.name} (${(file.size / 1024).toFixed(2)} KB)`);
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