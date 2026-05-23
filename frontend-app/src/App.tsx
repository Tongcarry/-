import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout from '@/components/Layout';
import Login from '@/pages/Login';
import DashboardFlow from '@/pages/DashboardFlow';
import Tasks from '@/pages/Tasks';
import Analysis from '@/pages/Analysis';
import Reports from '@/pages/Reports';
import ReportPreview from '@/pages/ReportPreview';
import Assistant from '@/pages/Assistant';
import Monitoring from '@/pages/Monitoring';
import Map from '@/pages/Map';
import TaskList from '@/pages/TaskList';
import Insights from '@/pages/Insights';
import Admin from '@/pages/Admin';
import { getCurrentUser } from '@/lib/api';

interface User {
  id: number;
  username: string;
  display_name: string;
  roles: string[];
  capabilities?: {
    pages: string[];
    actions: string[];
  };
}

// Placeholder components for other pages
const Placeholder = ({ title }: { title: string }) => (
  <div className="flex flex-col gap-4 animate-in fade-in slide-in-from-bottom-4 duration-700">
    <h1 className="text-4xl font-serif font-bold text-slate">{title}</h1>
    <div className="glass-panel p-20 flex flex-col items-center justify-center text-slate/30 gap-4 border-dashed">
      <div className="w-16 h-16 rounded-full bg-slate/5 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-slate/20 border-t-slate/60 rounded-full animate-spin" />
      </div>
      <p className="font-serif italic text-lg">正在加载模块数据与研判视图...</p>
    </div>
  </div>
);

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const normalizeUser = (data: any): User => data?.user ?? data;

  useEffect(() => {
    const token = localStorage.getItem('platform_token');
    if (token) {
      getCurrentUser()
        .then((data) => {
          setUser(normalizeUser(data));
          setIsAuthenticated(true);
        })
        .catch(() => {
          localStorage.removeItem('platform_token');
          setIsAuthenticated(false);
        })
        .finally(() => {
          setLoading(false);
        });
    } else {
      setLoading(false);
    }
  }, []);

  const handleLogin = async (userData: User) => {
    // 登录后刷新用户信息，获取最新的权限配置
    try {
      const data = await getCurrentUser();
      setUser(normalizeUser(data));
      setIsAuthenticated(true);
    } catch (error) {
      console.error('Failed to refresh user info:', error);
      // 如果刷新失败，使用登录时返回的用户信息
      setUser(userData);
      setIsAuthenticated(true);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('platform_token');
    setUser(null);
    setIsAuthenticated(false);
  };

  const hasPageAccess = (page: string) => {
    if (!user) return false;
    if (user.capabilities?.pages?.includes(page)) return true;
    return false;
  };

  const hasRole = (role: string) => {
    return user?.roles?.includes(role) || false;
  };

  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">加载中...</div>;
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/login"
          element={
            isAuthenticated ? <Navigate to="/" replace /> : <Login onLogin={handleLogin} />
          }
        />
        <Route
          path="/"
          element={
            isAuthenticated ? <Layout user={user} onLogout={handleLogout} /> : <Navigate to="/login" replace />
          }
        >
          <Route index element={<DashboardFlow />} />
          <Route path="monitoring" element={<Monitoring />} />
          <Route path="map" element={<Map />} />
          <Route path="tasks/new" element={hasPageAccess('tasks') ? <Tasks /> : <Navigate to="/" replace />} />
          <Route path="tasks" element={hasPageAccess('tasks-history') ? <TaskList /> : <Navigate to="/" replace />} />
          <Route path="analysis" element={hasPageAccess('analysis') ? <Analysis /> : <Navigate to="/" replace />} />
          <Route path="insights" element={hasPageAccess('analysis-insights') ? <Insights /> : <Navigate to="/" replace />} />
          <Route path="reports" element={hasPageAccess('reports') ? <Reports /> : <Navigate to="/" replace />} />
          <Route path="reports/preview" element={hasPageAccess('reports') ? <ReportPreview /> : <Navigate to="/" replace />} />
          <Route path="assistant" element={hasPageAccess('assistant') ? <Assistant /> : <Navigate to="/" replace />} />
          <Route path="admin" element={hasRole('admin') ? <Admin /> : <Navigate to="/" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
