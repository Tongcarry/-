
const API_BASE_URL = '/api';

async function fetchWithAuth(endpoint: string, options: RequestInit = {}) {
  const token = localStorage.getItem('platform_token');
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    // Handle unauthorized - clear token and redirect to login
    localStorage.removeItem('platform_token');
    window.location.href = '/login';
    throw new Error('登录已过期，请重新登录');
  }

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: '请求失败' }));
    throw new Error(error.message || '请求失败');
  }

  return response.json();
}

export async function login(username: string, password: string) {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: '登录失败' }));
    throw new Error(error.message || '登录失败');
  }

  const data = await response.json();
  localStorage.setItem('platform_token', data.token);
  return data;
}

export async function getCurrentUser() {
  return fetchWithAuth('/auth/me');
}

export const api = {
  getDashboard: () => fetchWithAuth('/dashboard'),
  getMonitoring: () => fetchWithAuth('/monitoring'),
  getAnalysis: (taskCode?: string) => fetchWithAuth(`/analysis${taskCode ? `?task=${taskCode}` : ''}`),
  getAnalysisInsights: () => fetchWithAuth('/analysis-insights'),
  getTasks: () => fetchWithAuth('/tasks'),
  getReports: () => fetchWithAuth('/reports'),
  getReport: (id: string) => fetchWithAuth(`/reports/${id}`),
  chat: (messages: any[], target: any = {}) => fetchWithAuth('/assistant/chat', {
    method: 'POST',
    body: JSON.stringify({ messages, target }),
  }),
  getAssistantMeta: () => fetchWithAuth('/assistant/meta'),
  getAssistantResources: () => fetchWithAuth('/assistant/resources'),
  getAssistantDocuments: () => fetchWithAuth('/assistant/documents'),
  uploadAssistantDocument: (formData: FormData) => {
    const token = localStorage.getItem('platform_token');
    return fetch(`${API_BASE_URL}/assistant/documents/upload`, {
      method: 'POST',
      headers: {
        ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
      },
      body: formData,
    }).then(res => res.json());
  },
  reindexAssistant: () => fetchWithAuth('/assistant/reindex', {
    method: 'POST',
  }),
  getTaskBuilder: () => fetchWithAuth('/task-builder'),
  createTask: (payload: any) => fetchWithAuth('/tasks', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  getMapCities: () => fetchWithAuth('/map/cities'),
  getCityDetail: (city: string) => fetchWithAuth(`/map/cities/${city}`),
  getMapConfig: () => fetchWithAuth('/map/config'),
  rebuildMap: () => fetchWithAuth('/map/rebuild', {
    method: 'POST',
  }),
  getSystemStatus: () => fetchWithAuth('/system/status'),
  getAdminUsers: () => fetchWithAuth('/admin/users'),
};
