# 西北气候预测业务平台

## 当前架构

本项目是三段式业务系统：

- `frontend-app`：React + TypeScript + Vite 前端。
- `business-backend-java`：Spring Boot 3.5 单体后端，端口 `8030`。
- `algorithm-service`：Python + FastAPI 算法服务，端口 `8020`，封装 `tianqihuizong` 中的 MSTF-Informer 预测能力，并提供 RAG 智能助手。

完整启动步骤见：[项目启动说明.md](C:/Users/27730/Desktop/j/项目启动说明.md)

## 启动顺序

1. 启动算法服务：

```powershell
cd C:\Users\27730\Desktop\j
.\start-algorithm-service.ps1
```

2. 构建前端：

```powershell
cd C:\Users\27730\Desktop\j\frontend-app
npm install
npm run build
```

3. 启动 Spring Boot 后端：

```powershell
cd C:\Users\27730\Desktop\j
.\start-business-backend.ps1
```

4. 打开平台：

```text
http://127.0.0.1:8030/
```

## 开发模式前端

如果只调试前端：

```powershell
cd C:\Users\27730\Desktop\j\frontend-app
npm run dev
```

访问：

```text
http://127.0.0.1:3000/
```

Vite 已配置 `/api` 代理到 `http://127.0.0.1:8030`。

## 智能助手

RAG 智能助手使用通义千问。

配置文件建议放在：

```text
C:\Users\27730\Desktop\j\.env.local
```

示例：

```env
BAILIAN_API_KEY=你的阿里云百炼API Key
BAILIAN_BASE_URL=https://dashscope.aliyuncs.com/compatible-mode/v1
BAILIAN_MODEL=qwen-plus
BAILIAN_EMBEDDING_MODEL=text-embedding-v4
```

## 高德 3D 地图

生产模式建议给 Spring Boot 配置：

```env
AMAP_KEY=你的高德Web端Key
AMAP_SECURITY_CODE=你的高德安全密钥
```

开发模式也可以在 `frontend-app\.env.local` 配置：

```env
VITE_AMAP_KEY=你的高德Web端Key
VITE_AMAP_SECURITY_CODE=你的高德安全密钥
```
