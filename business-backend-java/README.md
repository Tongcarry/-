# Spring Boot 后端启动说明

后端目录：`C:\Users\27730\Desktop\j\business-backend-java`

## 技术栈

- Java 17
- Spring Boot 3.5.6
- Spring MVC
- Maven
- 单体架构
- 文件状态存储：`business-backend-java\data\state.json`

## 职责

- 提供统一业务 API：`/api/...`
- 登录鉴权、任务创建、结果总览、深度研判、报告列表、城市地图、系统管理
- 转调 Python 算法服务：`http://127.0.0.1:8020`
- 托管前端构建产物：`frontend-app\dist`
- 读取高德地图配置并下发给前端

## IDEA 启动

1. 用 IDEA 打开 `C:\Users\27730\Desktop\j\business-backend-java\pom.xml`。
2. 等待 Maven 依赖解析完成。
3. 运行启动类：

```text
C:\Users\27730\Desktop\j\business-backend-java\src\main\java\cn\nwclimate\backend\NorthwestClimateApplication.java
```

4. 浏览器打开：

```text
http://127.0.0.1:8030/
```

## 命令行启动

在项目根目录执行：

```powershell
cd C:\Users\27730\Desktop\j
.\start-business-backend.ps1
```

或在后端目录执行：

```powershell
cd C:\Users\27730\Desktop\j\business-backend-java
mvn spring-boot:run
```

## 高德 3D 地图配置

后端运行环境可配置：

```env
AMAP_KEY=你的高德Web端Key
AMAP_SECURITY_CODE=你的高德安全密钥
```

配置后，前端城市地图会使用高德 `viewMode: 3D`、俯仰角、旋转角、建筑层和深色底图。

## 验证

```text
http://127.0.0.1:8030/health
```

## 时间规则

- 历史数据范围：`2005-02-01` 到 `2025-12-26`
- 预测起点：`2025-12-27`
- 最大预测步长：`90` 天
- 任务创建后，报告和结果页使用本次任务的真实参数、城市、模型、步长和创建时间。
