# 算法服务启动说明

算法服务目录：`C:\Users\27730\Desktop\j\algorithm-service`

## 技术栈

- Python
- FastAPI
- Uvicorn
- pandas / numpy / scikit-learn
- MSTF-Informer 算法工程：`C:\Users\27730\Desktop\j\tianqihuizong`
- LangChain RAG：`langchain-core`、`langchain-openai`、`langchain-text-splitters`
- 通义千问接入：阿里云百炼 DashScope 兼容 OpenAI API

## 职责

- 读取 `tianqihuizong` 中的西北城市历史气象数据。
- 封装 MSTF-Informer 预测能力。
- 提供预测接口给 Spring Boot 后端调用。
- 提供 RAG 智能助手接口，使用通义千问模型回答业务问题。

## 首次安装依赖

```powershell
cd C:\Users\27730\Desktop\j
python -m pip install -r requirements.txt
python -m pip install -r tianqihuizong\requirements.txt
```

如果使用虚拟环境：

```powershell
cd C:\Users\27730\Desktop\j
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m pip install -r tianqihuizong\requirements.txt
```

## 配置通义 RAG 智能助手

在项目根目录 `C:\Users\27730\Desktop\j\.env.local` 中配置：

```env
BAILIAN_API_KEY=你的阿里云百炼API Key
BAILIAN_BASE_URL=https://dashscope.aliyuncs.com/compatible-mode/v1
BAILIAN_MODEL=qwen-plus
BAILIAN_EMBEDDING_MODEL=text-embedding-v4
```

说明：

- `BAILIAN_API_KEY` 是通义/百炼 Key。
- `BAILIAN_MODEL` 可替换为你有权限的通义模型，例如 `qwen-plus`、`qwen-max`。
- 如果不配置 `BAILIAN_API_KEY`，预测接口仍可运行，但 RAG 智能助手会降级，不能调用真实通义模型。

## 启动算法服务

方式一：使用脚本。

```powershell
cd C:\Users\27730\Desktop\j
.\start-algorithm-service.ps1
```

方式二：手动启动。

```powershell
cd C:\Users\27730\Desktop\j\algorithm-service
python -m uvicorn main:app --host 127.0.0.1 --port 8020
```

## 验证

```text
http://127.0.0.1:8020/health
```

Spring Boot 后端默认调用：

```text
POST http://127.0.0.1:8020/api/forecast/run
```
