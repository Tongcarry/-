# RAG 智能体技术文档

## 1. 文档定位

本文档专门说明本项目中 RAG 智能体的技术架构、运行机制、数据来源、接口流程、降级策略、配置方式和维护方法。该智能体服务于“气候预测业务平台”，用于回答系统使用、预测结果解读、模型指标分析、业务报告总结、文档检索和区域气候研判等问题。

本文档覆盖的核心代码位置：

| 模块 | 路径 | 职责 |
| --- | --- | --- |
| RAG 智能体核心 | `algorithm-service/assistant_langchain.py` | 知识库管理、向量检索、任务上下文注入、通义千问调用、本地降级回答 |
| 算法服务入口 | `algorithm-service/main.py` | 初始化智能体服务，并把城市目录、模型目录、预测函数注入智能体 |
| Java 后端代理 | `business-backend-java/src/main/java/cn/nwclimate/backend/controller/AssistantController.java` | 对前端暴露 `/api/assistant/*` 接口，鉴权后转发 |
| Java 数据转发与兜底 | `business-backend-java/src/main/java/cn/nwclimate/backend/DataStore.java` | 调用算法服务智能体接口，失败时返回 Java 本地降级回答 |
| 前端 API 封装 | `frontend-app/src/lib/api.ts` | 封装 `chat`、`meta`、`resources`、`documents`、`reindex` 等请求 |
| 智能助手页面 | `frontend-app/src/pages/Assistant.tsx` | 完整智能助手页面 |
| 悬浮助手 | `frontend-app/src/components/FloatingAssistant.tsx` | 页面右下角可拖拽智能助手窗口 |

## 2. 总体架构

本项目 RAG 智能体采用“前端页面 + Java 单体后端 + Python FastAPI 算法服务 + LangChain + 通义千问/百炼 + 本地 JSON 向量索引”的架构。

```mermaid
flowchart LR
    A["前端智能助手页面 / 悬浮窗"] --> B["Java Spring Boot 后端"]
    B --> C["FastAPI 算法服务"]
    C --> D["RAG 智能体 assistant_langchain.py"]
    D --> E["本地知识库 assistant-data"]
    D --> F["平台任务/报告上下文"]
    D --> G["算法预测函数 forecast_getter"]
    D --> H["通义千问 qwen-plus"]
    D --> I["通义 Embedding text-embedding-v4"]
    H --> D
    I --> E
    D --> C
    C --> B
    B --> A
```

一次完整问答链路如下：

1. 用户在前端输入问题，例如“分析西安三十天的气候”。
2. 前端调用 Java 后端 `/api/assistant/chat`。
3. Java 后端完成登录态鉴权。
4. Java 后端把请求转发给算法服务 `/api/assistant/chat`。
5. Python RAG 智能体解析用户问题，识别城市、预测天数、任务编号、报告编号等意图。
6. 如果问题中包含城市和天数，智能体调用算法预测函数，生成指定城市的真实预测上下文。
7. 智能体从本地向量库检索相关文档片段。
8. 智能体把动态上下文、检索文档、最近任务、报告数据组合成系统 Prompt。
9. 智能体调用通义千问生成回答。
10. 如果通义接口失败或超时，智能体使用本地上下文生成降级回答。
11. Java 后端把结果返回给前端展示。

## 3. 技术栈

### 3.1 Python 算法服务侧

| 技术 | 用途 |
| --- | --- |
| FastAPI | 提供智能体 HTTP 接口 |
| Pydantic | 定义请求体结构，例如消息、目标任务、目标报告 |
| LangChain | 封装 ChatModel、Embedding、文本切分等 RAG 能力 |
| `langchain_openai.ChatOpenAI` | 以 OpenAI-compatible 协议调用通义千问 |
| `langchain_openai.OpenAIEmbeddings` | 以 OpenAI-compatible 协议调用通义 Embedding |
| `langchain_text_splitters.RecursiveCharacterTextSplitter` | 将项目文档切分为可检索 chunk |
| httpx | 自定义 HTTP 客户端，关闭代理继承、设置超时 |
| PyMySQL | 可选读取 MySQL 中的任务、报告、热点区域信息 |
| pypdf | 支持上传 PDF 文档解析 |
| python-docx | 支持上传 DOCX 文档解析 |
| JSON 文件 | 保存文档 manifest 和向量索引 |

### 3.2 大模型与向量模型

| 配置项 | 当前默认值 | 作用 |
| --- | --- | --- |
| `BAILIAN_BASE_URL` | `https://dashscope.aliyuncs.com/compatible-mode/v1` | 阿里云百炼 DashScope OpenAI 兼容接口 |
| `BAILIAN_MODEL` | `qwen-plus` | 主回答模型 |
| `BAILIAN_FAST_MODEL` | `qwen-turbo` | 主模型异常时的快速兜底模型 |
| `BAILIAN_EMBEDDING_MODEL` | `text-embedding-v4` | 文档向量化与问题向量化 |
| `BAILIAN_TIMEOUT_SECONDS` | `45` | 通义调用超时时间 |
| `BAILIAN_MAX_RETRIES` | `2` | 通义调用最大重试次数 |
| `BAILIAN_MAX_TOKENS` | `1200` | 单次回答最大输出长度 |

### 3.3 Java 后端侧

| 技术 | 用途 |
| --- | --- |
| Spring Boot | 单体业务后端 |
| Controller | 暴露 `/api/assistant/*` 接口 |
| AuthService | 对智能助手接口做登录鉴权 |
| Java HttpClient | 转发请求到 Python 算法服务 |
| DataStore | 转发智能体请求、兜底回答、任务/报告状态管理 |

Java 后端不是 RAG 的核心计算者，它主要负责：

1. 统一前端访问入口。
2. 保护接口权限。
3. 把智能体请求转发给 Python 算法服务。
4. 算法服务不可用时提供轻量兜底回答。

### 3.4 前端侧

| 技术 | 用途 |
| --- | --- |
| React | 智能助手页面与悬浮窗 UI |
| TypeScript | 类型约束 |
| Fetch API | 调用 Java 后端 `/api/assistant/*` |
| LocalStorage Token | 携带登录态 |
| 可拖拽悬浮窗 | 在业务页面中随时唤起智能助手 |

前端不直接访问通义千问，也不直接访问 Python 算法服务，所有请求都走 Java 后端 `/api`。

## 4. 核心目录与文件

```text
项目根目录
├─ algorithm-service
│  ├─ main.py
│  ├─ assistant_langchain.py
│  └─ assistant-data
│     ├─ documents.json
│     ├─ vectors.json
│     └─ uploads
├─ business-backend-java
│  └─ src/main/java/cn/nwclimate/backend
│     ├─ controller/AssistantController.java
│     └─ DataStore.java
├─ frontend-app
│  └─ src
│     ├─ lib/api.ts
│     ├─ pages/Assistant.tsx
│     └─ components/FloatingAssistant.tsx
├─ tianqihuizong
│  ├─ AMSTF_技术文档.md
│  ├─ MSTF-Informer_多元长期时序预测_SCI论文.md
│  └─ results/all_cities_summary.csv
├─ .env.example
└─ .env.local
```

其中 `assistant-data` 是智能体知识库运行目录：

| 文件/目录 | 作用 |
| --- | --- |
| `documents.json` | 文档清单、标题、来源、hash、更新时间、chunk 数 |
| `vectors.json` | 文档 chunk 的向量索引 |
| `uploads` | 用户上传的知识文档原文件 |

## 5. 环境配置

RAG 智能体读取根目录环境配置，加载顺序如下：

1. `.env`
2. `.env.local`
3. `business-backend/.env`
4. `business-backend/.env.local`

当前推荐配置：

```env
BAILIAN_API_KEY="你的百炼 API Key"
BAILIAN_BASE_URL="https://dashscope.aliyuncs.com/compatible-mode/v1"
BAILIAN_MODEL="qwen-plus"
BAILIAN_FAST_MODEL="qwen-turbo"
BAILIAN_EMBEDDING_MODEL="text-embedding-v4"
BAILIAN_TIMEOUT_SECONDS="45"
BAILIAN_MAX_RETRIES="2"
BAILIAN_MAX_TOKENS="1200"

DB_HOST="127.0.0.1"
DB_PORT="3306"
DB_USER="root"
DB_PASSWORD=""
DB_NAME="northwest_climate_platform"
```

注意事项：

1. `BAILIAN_API_KEY` 必须配置，否则智能体无法调用通义模型。
2. `.env.local` 不应提交到参赛源码或公开仓库。
3. `BAILIAN_TIMEOUT_SECONDS` 不建议低于 30 秒，因为一次 RAG 问答可能包含预测数据构建、向量检索和大模型生成。
4. `BAILIAN_MAX_TOKENS` 不建议过大，过大会增加响应时间和超时概率。
5. 如果 MySQL 未启用，智能体仍然可以基于本地知识库和预测函数工作，但任务/报告上下文会减少。

## 6. API 接口

### 6.1 前端访问的 Java 后端接口

前端只访问 Java 后端：

| 方法 | 路径 | 作用 |
| --- | --- | --- |
| GET | `/api/assistant/meta` | 获取智能体启用状态、模型、知识库统计、推荐问题 |
| GET | `/api/assistant/resources` | 获取可引用的任务、报告、文档资源 |
| GET | `/api/assistant/documents` | 获取知识文档列表 |
| POST | `/api/assistant/documents/upload` | 上传知识文档 |
| POST | `/api/assistant/reindex` | 重建知识库索引 |
| POST | `/api/assistant/chat` | 发起智能体问答 |

Java 后端会检查 `Authorization`，未登录会返回 401。

### 6.2 Python 算法服务接口

Java 后端代理到算法服务：

| 方法 | 路径 | 作用 |
| --- | --- | --- |
| GET | `http://127.0.0.1:8020/api/assistant/meta` | 智能体元信息 |
| GET | `http://127.0.0.1:8020/api/assistant/resources` | 智能体资源 |
| GET | `http://127.0.0.1:8020/api/assistant/documents` | 文档列表 |
| POST | `http://127.0.0.1:8020/api/assistant/documents/upload` | 上传文档 |
| POST | `http://127.0.0.1:8020/api/assistant/reindex` | 重建索引 |
| POST | `http://127.0.0.1:8020/api/assistant/chat` | RAG 问答 |

Java 后端中智能体问答转发超时为 120 秒，避免通义接口正常响应还没返回时被 Java 提前中断。

## 7. 请求与响应结构

### 7.1 Chat 请求

```json
{
  "messages": [
    {
      "role": "user",
      "content": "分析西安三十天的气候"
    }
  ],
  "target": {
    "task_code": "",
    "report_id": null,
    "document_id": null
  },
  "user": {
    "roles": ["admin"]
  }
}
```

字段说明：

| 字段 | 说明 |
| --- | --- |
| `messages` | 对话历史，支持 `user` 和 `assistant` 两种角色 |
| `target.task_code` | 指定任务编号，例如 `TASK-20260418-018` |
| `target.report_id` | 指定报告 ID |
| `target.document_id` | 指定知识文档 ID |
| `user.roles` | 当前用户角色，用于注入上下文 |

### 7.2 Chat 响应

```json
{
  "reply": {
    "role": "assistant",
    "content": "根据平台预测结果，陕西西安未来30天..."
  },
  "meta": {
    "model": "qwen-plus",
    "usage": {},
    "latest_task_code": null,
    "retrieved_sources": [
      {
        "title": "问题指定区域预测 陕西西安",
        "sourceKey": "forecast:西安:30",
        "score": 1.0
      }
    ],
    "focus": {
      "task_code": null,
      "inferred_task_code": null,
      "requested_city": "西安",
      "requested_horizon_days": 30,
      "report_code": null,
      "document_id": null
    }
  }
}
```

如果通义接口超时或异常，`meta.model` 会类似 `qwen-plus-local-fallback`，并带有 `fallback_reason`。

## 8. 知识库来源

智能体知识库分为静态知识和用户上传知识。

### 8.1 静态知识

`assistant_langchain.py` 中 `_static_sources()` 定义了系统自动同步的文档来源：

| source_key | 标题 | 路径 |
| --- | --- | --- |
| `root-readme` | 平台总说明 | `README.md` |
| `project-plan` | 系统规划清单 | `temperature-forecast-system-plan.md` |
| `algorithm-service-readme` | 算法服务说明 | `algorithm-service/README.md` |
| `algorithm-tech-doc` | AMSTF 技术文档 | `tianqihuizong/AMSTF_技术文档.md` |
| `algorithm-paper-summary` | MSTF-Informer 论文摘要 | `tianqihuizong/MSTF-Informer_多元长期时序预测_SCI论文.md` |
| `city-summary` | 城市模型性能汇总 | `tianqihuizong/results/all_cities_summary.csv` |

系统启动或重建索引时，会读取这些文档，并写入 `documents.json` 和 `vectors.json`。

### 8.2 用户上传知识

支持上传的文档类型：

| 类型 | 解析方式 |
| --- | --- |
| `.txt` | 直接读取文本 |
| `.md` | 直接读取 Markdown |
| `.csv` | 直接读取文本内容 |
| `.json` | 直接读取文本内容 |
| `.log` | 直接读取日志文本 |
| `.pdf` | 使用 `pypdf.PdfReader` 提取文本 |
| `.docx` | 使用 `python-docx` 提取段落文本 |

上传后流程：

1. 文件保存到 `assistant-data/uploads`。
2. 解析文本内容。
3. 计算内容 hash。
4. 写入 `documents.json`。
5. 触发向量索引重建。

## 9. 向量索引构建流程

知识库重建由 `startup_sync()` 和 `reindex()` 触发。

```mermaid
flowchart LR
    A["读取静态文档和上传文档"] --> B["解析文本"]
    B --> C["计算 SHA256 hash"]
    C --> D["写入 documents.json"]
    D --> E["RecursiveCharacterTextSplitter 切块"]
    E --> F["调用 text-embedding-v4"]
    F --> G["保存 vectors.json"]
```

### 9.1 文本切分策略

当前切分器配置：

```python
RecursiveCharacterTextSplitter(
    chunk_size=900,
    chunk_overlap=180,
    separators=["\n\n", "\n", "。", "；", "，", " ", ""],
)
```

含义：

| 参数 | 说明 |
| --- | --- |
| `chunk_size=900` | 每个知识片段最大约 900 字符 |
| `chunk_overlap=180` | 相邻片段保留 180 字符重叠，避免上下文断裂 |
| 中文标点优先 | 优先按段落、句号、分号、逗号切分，更适合中文文档 |

### 9.2 向量生成

`_get_embeddings()` 使用：

```python
OpenAIEmbeddings(
    model="text-embedding-v4",
    base_url="https://dashscope.aliyuncs.com/compatible-mode/v1"
)
```

向量保存格式简化如下：

```json
{
  "document_id": "1",
  "source_key": "algorithm-service-readme",
  "title": "算法服务说明",
  "source_type": "markdown",
  "chunk_index": 0,
  "content": "文档片段内容...",
  "embedding": [0.01, -0.02, 0.03]
}
```

当前项目没有引入 Milvus、pgvector 或 Elasticsearch，向量索引直接保存为本地 JSON 文件。这种方式部署简单，适合当前文档规模；如果后续文档量增长到数万 chunk，建议升级为专业向量数据库。

## 10. 检索流程

当用户发起问答时，`_retrieve_chunks()` 执行检索：

1. 使用 `OpenAIEmbeddings` 将用户问题向量化。
2. 读取 `vectors.json` 中所有 chunk 向量。
3. 对问题向量和 chunk 向量计算余弦相似度。
4. 按相似度降序排序。
5. 返回 Top-K 文档片段，默认 `limit=4`。

余弦相似度计算公式：

```text
cosine_similarity(A, B) = dot(A, B) / (||A|| * ||B||)
```

检索返回的数据会被放入 Prompt 的“召回知识”部分。

## 11. 问题意图识别

智能体不是只做文档检索，它还会识别业务意图。

核心函数：

```text
_extract_query_intent(question)
```

识别能力：

| 能力 | 示例 | 结果 |
| --- | --- | --- |
| 城市识别 | “分析西安三十天的气候” | `city=西安` |
| 省份识别 | “分析陕西区域趋势” | `province=陕西` |
| 数字天数识别 | “未来30天” | `horizon_days=30` |
| 中文数字识别 | “三十天” | `horizon_days=30` |
| 默认预测期 | “分析西安气候” | 如果有城市和预测意图，默认 30 天 |
| 最大边界 | “未来一百二十天” | 截断为 90 天 |

中文数字解析由 `_parse_cn_number()` 完成，支持：

```text
一、两、三、十、二十、三十、一百
```

## 12. 动态上下文构建

RAG 智能体的回答不仅依赖文档，还依赖平台动态业务数据。

核心函数：

```text
_build_context(user, target, current_question)
```

上下文来源：

| 上下文 | 来源 | 用途 |
| --- | --- | --- |
| 项目信息 | 固定配置 | 告诉模型系统名称、模块、角色 |
| 最新任务 | MySQL 或 Java 状态 | 用户未指定对象时使用 |
| 近期报告 | MySQL | 辅助报告总结类问题 |
| 区域热点 | MySQL | 辅助区域预警建议 |
| 指定任务 | `target.task_code` | 定向解读某个任务 |
| 指定报告 | `target.report_id` | 定向总结某份报告 |
| 指定文档 | `target.document_id` | 定向阅读上传文档 |
| 问题意图 | 用户自然语言 | 识别城市、天数 |
| 指定城市预测 | `forecast_getter(city, horizon)` | 生成真实预测序列和指标 |

其中最重要的是 `requested_forecast`。例如用户问“分析西安三十天的气候”，即使最新任务是咸阳，智能体也会优先调用西安 30 天预测，不会错误地用最新任务替代用户问题对象。

## 13. 预测数据注入机制

智能体构造预测上下文的函数：

```text
_build_requested_forecast(intent)
```

调用链：

```mermaid
flowchart LR
    A["用户问题"] --> B["_extract_query_intent"]
    B --> C["city=西安 horizon=30"]
    C --> D["forecast_getter(city, horizon)"]
    D --> E["build_primary_dynamic_payload"]
    E --> F["forecast labels/predicted"]
    E --> G["metrics"]
    E --> H["dataset"]
    F --> I["requested_forecast"]
    G --> I
    H --> I
    I --> J["Prompt 动态上下文"]
```

`requested_forecast` 包含：

| 字段 | 说明 |
| --- | --- |
| `city` | 城市名称 |
| `province` | 省份名称 |
| `model` | 模型名称，默认 MSTF-Informer |
| `horizon_days` | 预测天数，最大 90 |
| `dataset` | 数据来源、历史窗口、预测起止时间等 |
| `metrics` | 回测指标，包含 MAE、RMSE、MAPE、R2 |
| `forecast.labels` | 未来日期序列 |
| `forecast.predicted` | 未来日平均气温预测值 |
| `summary` | 均值、最大日均温、最低日均温、起止日期 |

需要强调：

1. `forecast.predicted` 是未来日平均气温。
2. `summary.max_temp` 是预测窗口内最高“日平均气温”，不是天气预报里的“日最高温”。
3. `summary.min_temp` 是预测窗口内最低“日平均气温”，不是天气预报里的“日最低温”。
4. 未来真实观测还不存在，智能体不能伪造未来真实值。

## 14. Prompt 组装机制

核心函数：

```text
_build_system_prompt(context, knowledge_chunks, current_question)
```

Prompt 由四部分组成：

| 部分 | 内容 |
| --- | --- |
| 角色定义 | “西北地区多变量超长气温序列预测平台”的项目智能助手 |
| 回答规则 | 中文回答、优先回答最后一个问题、不要编造、不误判中文乱码 |
| 动态上下文 | 项目信息、最新任务、指定预测、任务/报告/文档焦点 |
| 召回知识 | 向量检索得到的文档片段和业务预测片段 |

关键约束：

```text
如果用户问题中出现具体城市、省份或天数，必须以 question_intent、requested_forecast 和 inferred_task 为准；
latest_task 只能作为没有指定对象时的默认参考。
```

```text
涉及气候预测分析时，只能使用动态上下文和召回知识中已经给出的日期、城市、预测值、统计摘要和指标；
不要自行补充外部常年气候均值、疾病、农业、供暖等未经平台数据支持的结论。
```

这些约束是为了避免模型出现两类问题：

1. 用户问西安，模型却回答最新任务咸阳。
2. 平台没有提供常年气候或行业业务数据，模型却自行扩展出看似专业但没有依据的内容。

## 15. 大模型调用机制

核心函数：

```text
_get_llm()
_invoke_llm()
```

调用策略：

1. 优先使用 `BAILIAN_MODEL`，当前默认 `qwen-plus`。
2. 超时或异常时，如果配置了 `BAILIAN_FAST_MODEL`，尝试使用快速模型 `qwen-turbo`。
3. 如果仍然失败，则抛出异常，由本地降级回答接管。

当前配置：

```text
timeout = 45 秒
max_retries = 2
max_tokens = 1200
temperature = 0.1
```

`temperature=0.1` 的原因：

1. 业务分析要求稳定、严谨，不需要过强创意。
2. 模型指标、日期、城市不能随意发挥。
3. 低温度可以降低胡编数据的概率。

## 16. 降级策略

本项目有两层降级。

### 16.1 Python 智能体本地降级

如果通义接口超时或异常，`assistant_langchain.py` 会调用：

```text
_build_local_reply()
```

降级回答仍会使用：

1. 问题中识别出的城市和天数。
2. `requested_forecast` 中的预测序列。
3. 回测指标。
4. RAG 检索到的文档标题。

降级回答会明确说明：

```text
通义千问接口本次响应超时，系统已先基于本地 RAG 索引和问题指定区域的预测数据给出降级回答。
```

这样用户可以知道当前不是大模型完整回答，而是本地兜底研判。

### 16.2 Java 后端兜底

如果 Python 算法服务不可用，Java 后端 `DataStore.assistantChatFallback()` 会返回轻量回答。

它能做的事情：

1. 从问题中识别城市。
2. 调用 Java 侧预测兜底逻辑。
3. 返回均值、最高日均温、最低日均温、趋势和指标。

Java 兜底不是完整 RAG，不会检索 `vectors.json`，也不会调用通义千问。它的作用是保证系统页面不崩溃。

## 17. 前端如何使用智能体

前端 API 封装位于：

```text
frontend-app/src/lib/api.ts
```

核心方法：

```ts
api.chat(messages, target)
api.getAssistantMeta()
api.getAssistantResources()
api.getAssistantDocuments()
api.uploadAssistantDocument(formData)
api.reindexAssistant()
```

### 17.1 完整智能助手页面

路径：

```text
frontend-app/src/pages/Assistant.tsx
```

作用：

1. 展示对话消息。
2. 加载推荐问题。
3. 发送用户问题。
4. 展示助手回答。
5. 支持指定任务/报告/文档的上下文能力。

### 17.2 悬浮智能助手

路径：

```text
frontend-app/src/components/FloatingAssistant.tsx
```

作用：

1. 在平台各页面右下角显示智能助手入口。
2. 支持拖拽移动悬浮窗。
3. 允许用户不离开当前业务页面直接提问。
4. 与完整助手页面使用同一套后端接口。

## 18. 后端如何代理智能体

Java 后端 Controller：

```text
AssistantController.java
```

接口示例：

```java
@PostMapping("/api/assistant/chat")
public Map<String, Object> chat(
    @RequestHeader(value = "Authorization", required = false) String auth,
    @RequestBody Map<String, Object> body
) {
    authService.requireUser(auth);
    return platformService.assistantChat(body);
}
```

DataStore 转发：

```java
Optional<Map<String, Object>> remote =
    algorithmPost("/api/assistant/chat", input, Duration.ofSeconds(120));
```

为什么是 120 秒：

1. RAG 问答可能触发指定城市预测构建。
2. 第一次加载城市 Excel、构建预测 payload 可能较慢。
3. 通义千问响应复杂分析时可能超过十几秒。
4. 如果 Java 只给 18 秒，会出现 Python 还没超时但 Java 已提前降级的问题。

## 19. 启动方式

### 19.1 启动算法服务

```powershell
cd C:\Users\27730\Desktop\j\algorithm-service
python -m uvicorn main:app --host 127.0.0.1 --port 8020
```

### 19.2 启动 Java 后端

```powershell
cd C:\Users\27730\Desktop\j\business-backend-java
mvn spring-boot:run
```

### 19.3 启动前端开发环境

```powershell
cd C:\Users\27730\Desktop\j\frontend-app
npm install
npm run dev
```

前端开发环境默认访问：

```text
http://127.0.0.1:3000/
```

生产环境访问：

```text
http://47.113.191.217:8030/
```

## 20. 验证方式

### 20.1 检查算法服务健康状态

```powershell
Invoke-WebRequest http://127.0.0.1:8020/health -UseBasicParsing
```

重点看：

```json
{
  "status": "ok",
  "raw_history_city_count": 22
}
```

`raw_history_city_count` 大于 0，说明算法服务读到了真实历史数据。

### 20.2 检查智能体 Meta

```powershell
Invoke-WebRequest http://127.0.0.1:8020/api/assistant/meta -UseBasicParsing
```

重点看：

```json
{
  "enabled": true,
  "provider": "dashscope",
  "model": "qwen-plus",
  "embedding_model": "text-embedding-v4",
  "rag": {
    "documents": 7,
    "chunks": 22
  }
}
```

### 20.3 重建知识库

```powershell
Invoke-WebRequest -Method POST http://127.0.0.1:8020/api/assistant/reindex -UseBasicParsing
```

正常返回：

```json
{
  "message": "知识库重建完成。",
  "stats": {
    "documentCount": 7,
    "chunkCount": 22,
    "uploadCount": 1
  }
}
```

### 20.4 测试问答

```powershell
$body = @{
  messages = @(
    @{ role = "user"; content = "分析西安三十天的气候" }
  )
  target = @{}
  user = @{}
} | ConvertTo-Json -Depth 5

Invoke-WebRequest `
  -Method POST `
  -Uri http://127.0.0.1:8020/api/assistant/chat `
  -ContentType "application/json" `
  -Body $body `
  -UseBasicParsing
```

正常情况下：

1. `meta.model` 是 `qwen-plus` 或 `qwen-turbo`。
2. `meta.fallback_reason` 不存在或为 null。
3. 回答中应识别到“陕西西安”和“30 天”。
4. 回答中应说明预测对象是未来日平均气温。

## 21. 线上部署方式

线上目录：

```text
/opt/nw-climate
```

线上服务：

| 服务 | 地址 | 说明 |
| --- | --- | --- |
| Nginx | `0.0.0.0:8030` | 对公网提供前端和 `/api` 代理 |
| Java 后端 | `127.0.0.1:8031` | 单体业务后端 |
| Python 算法服务 | `127.0.0.1:8020` | 算法与 RAG 智能体 |

公网访问：

```text
http://47.113.191.217:8030/
```

Nginx 将 `/api/` 转发到 Java 后端：

```text
http://127.0.0.1:8031/api/
```

Java 后端再将智能体请求转发到算法服务：

```text
http://127.0.0.1:8020/api/assistant/*
```

## 22. 常见问题与排查

### 22.1 返回“通义千问接口本次响应超时”

可能原因：

1. `BAILIAN_TIMEOUT_SECONDS` 太短。
2. 网络到 DashScope 不稳定。
3. 用户问题触发了较长回答，超过模型响应时间。
4. Java 代理超时短于 Python 模型超时。

当前修复：

1. Python 通义超时设置为 45 秒。
2. 通义最大重试设置为 2。
3. Java `/api/assistant/chat` 代理超时设置为 120 秒。
4. 设置 `BAILIAN_FAST_MODEL=qwen-turbo` 作为快速兜底。

### 22.2 智能体回答错城市

排查：

1. 检查问题中城市是否在城市目录中。
2. 检查 `/api/catalog/cities` 是否包含该城市。
3. 检查 `meta.focus.requested_city` 是否识别正确。
4. 如果用户指定了城市，回答应以 `requested_forecast` 为准，而不是 `latest_task`。

### 22.3 知识库文档数量不对

排查：

1. 检查 `tianqihuizong` 目录是否存在。
2. 检查 `AMSTF_技术文档.md`、`MSTF-Informer_多元长期时序预测_SCI论文.md` 是否存在。
3. 调用 `/api/assistant/reindex`。
4. 查看 `assistant-data/documents.json` 和 `assistant-data/vectors.json` 是否更新。

### 22.4 智能体显示 Java 兜底回答

说明 Python 算法服务不可用或 Java 调用失败。

排查：

```powershell
Invoke-WebRequest http://127.0.0.1:8020/health -UseBasicParsing
```

如果算法服务未启动，重新启动：

```powershell
cd C:\Users\27730\Desktop\j\algorithm-service
python -m uvicorn main:app --host 127.0.0.1 --port 8020
```

### 22.5 `enabled=false`

说明未配置 `BAILIAN_API_KEY`。

处理：

1. 复制 `.env.example` 为 `.env.local`。
2. 填入 `BAILIAN_API_KEY`。
3. 重启算法服务。

## 23. 安全与隐私

### 23.1 API Key 管理

真实密钥只放在 `.env.local`：

```text
.env.local
```

不要把 `.env.local` 放入参赛源码、公开仓库、压缩包或文档。

源码包只应包含：

```text
.env.example
.env.local.example
```

### 23.2 上传文档风险

用户上传的文档会进入本地知识库，并可能作为上下文发送给通义千问。因此不要上传：

1. 个人隐私。
2. 账号密码。
3. 未授权商业文档。
4. 密钥、Token、证书。

### 23.3 Prompt 安全

当前智能体通过系统提示约束：

1. 不编造不存在的指标。
2. 不把最新任务错误替代用户指定对象。
3. 不生成无依据的外部行业结论。
4. 不误判正常中文问题为乱码。

但大模型仍可能出现幻觉，因此关键业务结论应以平台返回的 `metrics`、`forecast`、`dataset` 为准。

## 24. 当前边界

当前 RAG 智能体已经具备：

1. 文档检索。
2. 用户上传文档。
3. 城市和预测天数识别。
4. 指定城市预测数据注入。
5. 指定任务/报告/文档上下文。
6. 通义千问回答。
7. 通义失败时 Python 本地降级。
8. Python 服务不可用时 Java 后端兜底。

当前边界：

1. 向量库是 JSON 文件，不适合超大规模文档。
2. 没有多轮长期记忆，主要使用最近 10 条消息。
3. 没有复杂工具调用规划，预测工具调用目前是固定逻辑。
4. 没有流式输出，长回答需要等完整响应返回。
5. 没有细粒度权限隔离到文档级别。

## 25. 后续优化方向

建议按优先级推进：

1. 将 `vectors.json` 替换为 pgvector、Milvus 或 Elasticsearch。
2. 增加流式输出，降低长回答等待感。
3. 为上传文档增加用户级权限隔离。
4. 增加问答引用标注，将每段回答对应到具体知识片段或预测字段。
5. 增加智能体工具调用链，例如自动调用任务查询、报告生成、图表摘要。
6. 增加回答质量评估，用固定问题集定期测试是否误用最新任务。
7. 增加缓存，对相同城市和天数的预测上下文短期复用。
8. 增加结构化输出模式，例如“摘要、趋势、指标、风险、建议”固定格式。

## 26. 一句话总结

本项目 RAG 智能体由“本地文档知识库 + 通义 Embedding 向量检索 + 平台任务/报告/预测动态上下文 + 通义千问生成回答 + Python/Java 双层降级”组成。它不是单纯聊天机器人，而是围绕气候预测业务数据、MSTF-Informer 模型结果和项目技术文档工作的业务智能体。
