# 前端项目启动说明

前端目录：`C:\Users\27730\Desktop\j\frontend-app`

## 技术栈

- React 19
- TypeScript
- Vite 6
- Tailwind CSS 4
- Recharts
- Motion
- Lucide React

## 开发模式启动

开发模式会运行在 `http://127.0.0.1:3000/`。`/api` 请求已通过 Vite 代理到 Spring Boot 后端 `http://127.0.0.1:8030`。

```powershell
cd C:\Users\27730\Desktop\j\frontend-app
npm install
npm run dev
```

## 生产模式构建

Spring Boot 后端托管的是 `frontend-app/dist`，所以如果你通过 `http://127.0.0.1:8030/` 看页面，修改前端后必须先构建。

```powershell
cd C:\Users\27730\Desktop\j\frontend-app
npm run build
```

## 高德 3D 地图

开发模式可在 `frontend-app\.env.local` 中配置：

```env
VITE_AMAP_KEY=你的高德Web端Key
VITE_AMAP_SECURITY_CODE=你的高德安全密钥
```

生产模式建议在 Spring Boot 后端运行环境配置 `AMAP_KEY` 和 `AMAP_SECURITY_CODE`。

## 智能助手说明

RAG 智能助手能力由 `algorithm-service` 提供，模型接入是阿里云百炼 DashScope 兼容 OpenAI 接口，默认模型为通义千问 `qwen-plus`。
