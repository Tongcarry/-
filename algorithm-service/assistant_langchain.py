from __future__ import annotations

import hashlib
import json
import os
import re
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Any, Callable

import httpx
import pymysql
from docx import Document as DocxDocument
from fastapi import APIRouter, Body, File, Form, HTTPException, UploadFile
from langchain_core.messages import AIMessage, HumanMessage, SystemMessage
from langchain_openai import ChatOpenAI, OpenAIEmbeddings
from langchain_text_splitters import RecursiveCharacterTextSplitter
from pydantic import BaseModel, Field
from pypdf import PdfReader

for proxy_key in ("http_proxy", "https_proxy", "HTTP_PROXY", "HTTPS_PROXY", "all_proxy", "ALL_PROXY", "ftp_proxy", "FTP_PROXY"):
    os.environ.pop(proxy_key, None)


def _load_env_file(file_path: Path) -> None:
    if not file_path.exists():
        return

    for raw_line in file_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"')
        if key and key not in os.environ:
            os.environ[key] = value


@dataclass
class AssistantSettings:
    api_key: str
    base_url: str
    model: str
    fast_model: str
    embedding_model: str
    timeout_seconds: float
    max_retries: int
    max_tokens: int
    db_host: str
    db_port: int
    db_user: str
    db_password: str
    db_name: str


class AssistantTargetPayload(BaseModel):
    task_code: str = ""
    report_id: int | None = None
    document_id: int | None = None


class AssistantMessagePayload(BaseModel):
    role: str
    content: str


class AssistantChatPayload(BaseModel):
    messages: list[AssistantMessagePayload] = Field(default_factory=list)
    target: AssistantTargetPayload = Field(default_factory=AssistantTargetPayload)
    user: dict[str, Any] = Field(default_factory=dict)


class LangChainAssistantService:
    def __init__(
        self,
        root_dir: Path,
        city_catalog_getter: Callable[[], list[dict[str, Any]]],
        model_catalog_getter: Callable[[], list[dict[str, Any]]],
        forecast_getter: Callable[[str, int], dict[str, Any]] | None = None,
    ) -> None:
        self.root_dir = root_dir
        self.city_catalog_getter = city_catalog_getter
        self.model_catalog_getter = model_catalog_getter
        self.forecast_getter = forecast_getter
        self.algorithm_project_dir = self._resolve_algorithm_project_dir(root_dir)
        self.data_dir = root_dir / "algorithm-service" / "assistant-data"
        self.upload_dir = self.data_dir / "uploads"
        self.manifest_path = self.data_dir / "documents.json"
        self.vector_index_path = self.data_dir / "vectors.json"
        self._vector_rows: list[dict[str, Any]] | None = None

        self._load_settings()
        self._http_client = httpx.Client(
            verify=False,
            trust_env=False,
            timeout=httpx.Timeout(
                timeout=self.settings.timeout_seconds,
                connect=min(10.0, self.settings.timeout_seconds),
                read=self.settings.timeout_seconds,
                write=min(30.0, self.settings.timeout_seconds),
                pool=10.0,
            ),
        )
        self.text_splitter = RecursiveCharacterTextSplitter(
            chunk_size=900,
            chunk_overlap=180,
            separators=["\n\n", "\n", "。", "；", "，", " ", ""],
        )

    def _load_settings(self) -> None:
        _load_env_file(self.root_dir / ".env")
        _load_env_file(self.root_dir / ".env.local")
        _load_env_file(self.root_dir / "business-backend" / ".env")
        _load_env_file(self.root_dir / "business-backend" / ".env.local")

        self.settings = AssistantSettings(
            api_key=os.environ.get("BAILIAN_API_KEY", ""),
            base_url=os.environ.get("BAILIAN_BASE_URL", "https://dashscope.aliyuncs.com/compatible-mode/v1"),
            model=os.environ.get("BAILIAN_MODEL", "qwen-plus"),
            fast_model=os.environ.get("BAILIAN_FAST_MODEL", "qwen-turbo"),
            embedding_model=os.environ.get("BAILIAN_EMBEDDING_MODEL", "text-embedding-v4"),
            timeout_seconds=max(10.0, float(os.environ.get("BAILIAN_TIMEOUT_SECONDS", "45"))),
            max_retries=max(0, int(os.environ.get("BAILIAN_MAX_RETRIES", "2"))),
            max_tokens=max(256, int(os.environ.get("BAILIAN_MAX_TOKENS", "1200"))),
            db_host=os.environ.get("DB_HOST", "127.0.0.1"),
            db_port=int(os.environ.get("DB_PORT", "3306")),
            db_user=os.environ.get("DB_USER", "root"),
            db_password=os.environ.get("DB_PASSWORD", "111111"),
            db_name=os.environ.get("DB_NAME", "northwest_climate_platform"),
        )

    def _resolve_algorithm_project_dir(self, root_dir: Path) -> Path:
        for candidate in (root_dir / "tianqihuizong", root_dir / "天气汇总"):
            if candidate.exists():
                return candidate
        return root_dir / "tianqihuizong"

    @property
    def enabled(self) -> bool:
        return bool(self.settings.api_key)

    def _now(self) -> str:
        return datetime.now().replace(microsecond=0).isoformat()

    def _ensure_dirs(self) -> None:
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.upload_dir.mkdir(parents=True, exist_ok=True)

    def _load_manifest(self) -> dict[str, Any]:
        if not self.manifest_path.exists():
            return {"next_id": 1, "documents": []}
        return json.loads(self.manifest_path.read_text(encoding="utf-8"))

    def _save_manifest(self, manifest: dict[str, Any]) -> None:
        self.manifest_path.write_text(
            json.dumps(manifest, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )

    def _static_sources(self) -> list[dict[str, Any]]:
        return [
            {
                "source_key": "root-readme",
                "title": "平台总说明",
                "source_path": self.root_dir / "README.md",
                "source_type": "markdown",
            },
            {
                "source_key": "project-plan",
                "title": "系统规划清单",
                "source_path": self.root_dir / "temperature-forecast-system-plan.md",
                "source_type": "markdown",
            },
            {
                "source_key": "algorithm-service-readme",
                "title": "算法服务说明",
                "source_path": self.root_dir / "algorithm-service" / "README.md",
                "source_type": "markdown",
            },
            {
                "source_key": "algorithm-tech-doc",
                "title": "AMSTF 技术文档",
                "source_path": self.algorithm_project_dir / "AMSTF_技术文档.md",
                "source_type": "markdown",
            },
            {
                "source_key": "algorithm-paper-summary",
                "title": "MSTF-Informer 论文摘要",
                "source_path": self.algorithm_project_dir / "MSTF-Informer_多元长期时序预测_SCI论文.md",
                "source_type": "markdown",
            },
            {
                "source_key": "city-summary",
                "title": "22 城市模型性能汇总",
                "source_path": self.algorithm_project_dir / "results" / "all_cities_summary.csv",
                "source_type": "csv",
            },
        ]

    def _read_plain_text(self, source_path: Path) -> str:
        return source_path.read_text(encoding="utf-8", errors="ignore").strip()

    def _read_pdf(self, source_path: Path) -> str:
        reader = PdfReader(str(source_path))
        return "\n".join((page.extract_text() or "") for page in reader.pages).strip()

    def _read_docx(self, source_path: Path) -> str:
        document = DocxDocument(str(source_path))
        return "\n".join(paragraph.text for paragraph in document.paragraphs).strip()

    def _extract_text_from_path(self, source_path: Path) -> str:
        suffix = source_path.suffix.lower()
        if suffix in {".txt", ".md", ".csv", ".json", ".log"}:
            return self._read_plain_text(source_path)
        if suffix == ".pdf":
            return self._read_pdf(source_path)
        if suffix == ".docx":
            return self._read_docx(source_path)
        raise HTTPException(status_code=400, detail=f"暂不支持的文档类型: {suffix}")

    def _extract_text_from_upload(self, file_name: str, content: bytes) -> str:
        temp_path = self.data_dir / f"temp-{datetime.now().timestamp():.0f}{Path(file_name).suffix}"
        temp_path.write_bytes(content)
        try:
            return self._extract_text_from_path(temp_path)
        finally:
            if temp_path.exists():
                temp_path.unlink()

    def _hash_text(self, content: str) -> str:
        return hashlib.sha256(content.encode("utf-8")).hexdigest()

    def _upsert_manifest_document(
        self,
        manifest: dict[str, Any],
        *,
        source_key: str,
        title: str,
        source_path: Path,
        source_type: str,
        metadata: dict[str, Any],
        content_hash: str,
    ) -> dict[str, Any]:
        now = self._now()
        documents = manifest.setdefault("documents", [])
        existing = next((item for item in documents if item["source_key"] == source_key), None)

        if existing:
            existing.update(
                {
                    "title": title,
                    "source_path": str(source_path),
                    "source_type": source_type,
                    "metadata": metadata,
                    "content_hash": content_hash,
                    "updated_at": now,
                }
            )
            return existing

        document_id = int(manifest.get("next_id", 1))
        manifest["next_id"] = document_id + 1
        created = {
            "id": document_id,
            "source_key": source_key,
            "title": title,
            "source_path": str(source_path),
            "source_type": source_type,
            "metadata": metadata,
            "content_hash": content_hash,
            "chunk_count": 0,
            "created_at": now,
            "updated_at": now,
        }
        documents.append(created)
        return created

    def _rebuild_vector_store(self, manifest: dict[str, Any]) -> None:
        self._vector_rows = []

        if not self.enabled:
            if self.vector_index_path.exists():
                self.vector_index_path.unlink()
            for document in manifest.get("documents", []):
                document["chunk_count"] = 0
            self._save_manifest(manifest)
            return

        vector_rows: list[dict[str, Any]] = []
        chunk_counts: dict[int, int] = {}
        embeddings = self._get_embeddings()

        for document in manifest.get("documents", []):
            source_path = Path(document["source_path"])
            if not source_path.exists():
                document["chunk_count"] = 0
                continue

            content = self._extract_text_from_path(source_path)
            if not content:
                document["chunk_count"] = 0
                continue

            chunks = self.text_splitter.split_text(content)
            chunk_counts[document["id"]] = len(chunks)
            for offset in range(0, len(chunks), 8):
                batch = chunks[offset : offset + 8]
                batch_vectors = embeddings.embed_documents(batch)
                for index, chunk_text in enumerate(batch):
                    vector_rows.append(
                        {
                            "document_id": str(document["id"]),
                            "source_key": document["source_key"],
                            "title": document["title"],
                            "source_type": document["source_type"],
                            "chunk_index": offset + index,
                            "content": chunk_text,
                            "embedding": batch_vectors[index],
                        }
                    )

        for document in manifest.get("documents", []):
            document["chunk_count"] = chunk_counts.get(document["id"], 0)

        self.vector_index_path.write_text(json.dumps(vector_rows, ensure_ascii=False), encoding="utf-8")
        self._vector_rows = vector_rows
        manifest["indexed_at"] = self._now()
        self._save_manifest(manifest)

    def _get_embeddings(self) -> OpenAIEmbeddings:
        if not self.enabled:
            raise HTTPException(status_code=503, detail="百炼模型未配置，智能助手不可用。")
        return OpenAIEmbeddings(
            model=self.settings.embedding_model,
            api_key=self.settings.api_key,
            base_url=self.settings.base_url,
            check_embedding_ctx_length=False,
            tiktoken_enabled=False,
            max_retries=self.settings.max_retries,
            http_client=self._http_client,
        )

    def _load_vector_rows(self) -> list[dict[str, Any]]:
        if self._vector_rows is not None:
            return self._vector_rows
        if not self.vector_index_path.exists():
            self._vector_rows = []
            return self._vector_rows
        self._vector_rows = json.loads(self.vector_index_path.read_text(encoding="utf-8"))
        return self._vector_rows

    def _cosine_similarity(self, first: list[float], second: list[float]) -> float:
        dot = 0.0
        first_norm = 0.0
        second_norm = 0.0
        for left, right in zip(first, second):
            dot += left * right
            first_norm += left * left
            second_norm += right * right
        if not first_norm or not second_norm:
            return 0.0
        return dot / ((first_norm ** 0.5) * (second_norm ** 0.5))

    def _get_llm(self, *, model: str | None = None, timeout_seconds: float | None = None) -> ChatOpenAI:
        if not self.enabled:
            raise HTTPException(status_code=503, detail="百炼模型未配置，智能助手不可用。")
        return ChatOpenAI(
            model=model or self.settings.model,
            api_key=self.settings.api_key,
            base_url=self.settings.base_url,
            temperature=0.1,
            timeout=timeout_seconds or self.settings.timeout_seconds,
            max_retries=self.settings.max_retries,
            max_tokens=self.settings.max_tokens,
            http_client=self._http_client,
        )

    def _invoke_llm(self, messages: list[SystemMessage | HumanMessage | AIMessage]) -> AIMessage:
        try:
            return self._get_llm().invoke(messages)
        except Exception as first_error:
            if self.settings.fast_model and self.settings.fast_model != self.settings.model:
                try:
                    return self._get_llm(model=self.settings.fast_model).invoke(messages)
                except Exception:
                    pass
            raise first_error

    def _sync_static_documents(self, manifest: dict[str, Any]) -> None:
        static_keys = {item["source_key"] for item in self._static_sources()}
        manifest["documents"] = [
            item
            for item in manifest.get("documents", [])
            if item["source_type"] == "upload" or item["source_key"] in static_keys
        ]

        for source in self._static_sources():
            source_path = source["source_path"]
            if not source_path.exists():
                continue
            content = self._extract_text_from_path(source_path)
            record = self._upsert_manifest_document(
                manifest,
                source_key=source["source_key"],
                title=source["title"],
                source_path=source_path,
                source_type=source["source_type"],
                metadata={"managed_by": "system_sync"},
                content_hash=self._hash_text(content),
            )
            record["metadata"]["managed_by"] = "system_sync"

    def startup_sync(self) -> dict[str, Any]:
        self._ensure_dirs()
        manifest = self._load_manifest()
        self._sync_static_documents(manifest)
        self._rebuild_vector_store(manifest)
        stats = self.get_knowledge_stats()
        return {
            "enabled": self.enabled,
            "documents": stats["documentCount"],
            "chunks": stats["chunkCount"],
            "uploads": stats["uploadCount"],
        }

    def get_knowledge_stats(self) -> dict[str, int]:
        manifest = self._load_manifest()
        documents = manifest.get("documents", [])
        return {
            "documentCount": len(documents),
            "chunkCount": sum(int(item.get("chunk_count", 0)) for item in documents),
            "uploadCount": sum(1 for item in documents if item.get("source_type") == "upload"),
        }

    def list_documents(self, source_type: str | None = None) -> list[dict[str, Any]]:
        manifest = self._load_manifest()
        documents = manifest.get("documents", [])
        if source_type:
            documents = [item for item in documents if item.get("source_type") == source_type]
        return sorted(documents, key=lambda item: item.get("updated_at", ""), reverse=True)

    def get_document(self, document_id: int) -> dict[str, Any] | None:
        documents = self._load_manifest().get("documents", [])
        return next((item for item in documents if int(item["id"]) == int(document_id)), None)

    def upload_document(
        self,
        *,
        file_name: str,
        content: bytes,
        title: str,
        uploaded_by: str,
        uploaded_user_id: str,
    ) -> dict[str, Any]:
        self._ensure_dirs()
        text = self._extract_text_from_upload(file_name, content).strip()
        if not text:
            raise HTTPException(status_code=400, detail="上传文档解析后为空。")

        safe_name = f"{int(datetime.now().timestamp())}-{Path(file_name).name}"
        target_path = self.upload_dir / safe_name
        target_path.write_bytes(content)

        manifest = self._load_manifest()
        source_key = f"upload:{int(datetime.now().timestamp())}:{hashlib.md5(content).hexdigest()[:8]}"
        resolved_title = (title or Path(file_name).stem).strip() or "未命名上传文档"
        self._upsert_manifest_document(
            manifest,
            source_key=source_key,
            title=resolved_title,
            source_path=target_path,
            source_type="upload",
            metadata={
                "uploaded_by": uploaded_by,
                "uploaded_user_id": str(uploaded_user_id or ""),
                "original_name": file_name,
            },
            content_hash=self._hash_text(text),
        )
        self._sync_static_documents(manifest)
        self._rebuild_vector_store(manifest)

        document = next(item for item in manifest["documents"] if item["source_key"] == source_key)
        return {
            "message": "文档已上传并写入知识库。",
            "document": {
                "id": document["id"],
                "title": document["title"],
                "source_key": document["source_key"],
                "source_type": document["source_type"],
                "source_path": document["source_path"],
                "indexed_chunks": document.get("chunk_count", 0),
            },
            "stats": self.get_knowledge_stats(),
        }

    def reindex(self) -> dict[str, Any]:
        result = self.startup_sync()
        return {
            "message": "知识库重建完成。",
            "stats": self.get_knowledge_stats(),
            "result": result,
        }

    def _db_query(self, query: str, params: tuple[Any, ...] = ()) -> list[dict[str, Any]]:
        try:
            connection = pymysql.connect(
                host=self.settings.db_host,
                port=self.settings.db_port,
                user=self.settings.db_user,
                password=self.settings.db_password,
                database=self.settings.db_name,
                charset="utf8mb4",
                cursorclass=pymysql.cursors.DictCursor,
                autocommit=True,
                connect_timeout=2,
                read_timeout=2,
                write_timeout=2,
            )
        except pymysql.MySQLError:
            return []
        try:
            with connection.cursor() as cursor:
                cursor.execute(query, params)
                return list(cursor.fetchall())
        except pymysql.MySQLError:
            return []
        finally:
            connection.close()

    def _load_latest_task(self) -> dict[str, Any] | None:
        rows = self._db_query("SELECT * FROM forecast_tasks ORDER BY created_at DESC LIMIT 1")
        return rows[0] if rows else None

    def _load_task_detail(self, task_code: str) -> dict[str, Any] | None:
        rows = self._db_query(
            """
            SELECT ft.*, u.display_name AS requested_by_name
            FROM forecast_tasks ft
            JOIN users u ON u.id = ft.requested_by
            WHERE ft.task_code = %s
            LIMIT 1
            """,
            (task_code,),
        )
        if not rows:
            return None

        row = rows[0]
        payload = json.loads(row["payload_json"])
        metrics = json.loads(row["metrics_json"])
        return {
            "id": row["id"],
            "code": row["task_code"],
            "city": row["city_name"],
            "province": row["province_name"],
            "model": row["model_name"],
            "horizon_days": row["horizon_days"],
            "status": row["status"],
            "summary": row["summary"],
            "requested_by": row["requested_by_name"],
            "created_at": str(row["created_at"]),
            "metrics": metrics,
            "dataset": payload.get("dataset"),
            "forecast_preview": {
                "labels": payload["forecast"]["labels"][:8],
                "actual": payload["forecast"]["actual"][:8],
                "predicted": payload["forecast"]["predicted"][:8],
            },
        }

    def _load_matching_task(self, city: str, horizon_days: int | None) -> dict[str, Any] | None:
        if not city:
            return None
        params: list[Any] = [city]
        horizon_filter = ""
        if horizon_days:
            horizon_filter = " AND ft.horizon_days = %s"
            params.append(horizon_days)
        rows = self._db_query(
            f"""
            SELECT ft.*, u.display_name AS requested_by_name
            FROM forecast_tasks ft
            JOIN users u ON u.id = ft.requested_by
            WHERE ft.city_name = %s{horizon_filter}
            ORDER BY ft.created_at DESC
            LIMIT 1
            """,
            tuple(params),
        )
        if not rows:
            return None
        return self._task_row_to_detail(rows[0])

    def _task_row_to_detail(self, row: dict[str, Any]) -> dict[str, Any]:
        payload = json.loads(row["payload_json"])
        metrics = json.loads(row["metrics_json"])
        return {
            "id": row["id"],
            "code": row["task_code"],
            "city": row["city_name"],
            "province": row["province_name"],
            "model": row["model_name"],
            "horizon_days": row["horizon_days"],
            "status": row["status"],
            "summary": row["summary"],
            "requested_by": row.get("requested_by_name", ""),
            "created_at": str(row["created_at"]),
            "metrics": metrics,
            "dataset": payload.get("dataset"),
            "forecast_preview": {
                "labels": payload["forecast"]["labels"][:8],
                "actual": payload["forecast"]["actual"][:8],
                "predicted": payload["forecast"]["predicted"][:8],
            },
        }

    def _load_report_detail(self, report_id: int) -> dict[str, Any] | None:
        rows = self._db_query(
            """
            SELECT rp.*, ft.city_name, ft.province_name, ft.model_name, ft.task_code, ft.payload_json, ft.metrics_json
            FROM reports rp
            JOIN forecast_tasks ft ON ft.id = rp.task_id
            WHERE rp.id = %s
            LIMIT 1
            """,
            (report_id,),
        )
        if not rows:
            return None

        row = rows[0]
        payload = json.loads(row["payload_json"])
        metrics = json.loads(row["metrics_json"])
        return {
            "id": row["id"],
            "code": row["report_code"],
            "title": row["title"],
            "summary": row["summary"],
            "conclusion": row["conclusion"],
            "city": row["city_name"],
            "province": row["province_name"],
            "model": row["model_name"],
            "task_code": row["task_code"],
            "created_at": str(row["created_at"]),
            "metrics": metrics,
            "preview_chart": {
                "labels": payload["forecast"]["labels"][:8],
                "values": payload["forecast"]["predicted"][:8],
            },
        }

    def _parse_cn_number(self, text: str) -> int | None:
        text = text.strip()
        if not text:
            return None
        if text.isdigit():
            return int(text)
        digits = {"零": 0, "一": 1, "二": 2, "两": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7, "八": 8, "九": 9}
        if text == "十":
            return 10
        if "百" in text:
            left, _, right = text.partition("百")
            base = digits.get(left, 1) * 100
            tail = self._parse_cn_number(right) if right else 0
            return base + (tail or 0)
        if "十" in text:
            left, _, right = text.partition("十")
            base = digits.get(left, 1) * 10
            tail = digits.get(right, 0) if right else 0
            return base + tail
        if len(text) == 1:
            return digits.get(text)
        return None

    def _extract_query_intent(self, question: str) -> dict[str, Any]:
        normalized = re.sub(r"\s+", "", question or "")
        cities = self.city_catalog_getter()
        matched_city = None
        for item in sorted(cities, key=lambda row: len(str(row.get("city", ""))), reverse=True):
            city = str(item.get("city", ""))
            if city and city in normalized:
                matched_city = item
                break

        matched_province = ""
        if matched_city:
            matched_province = str(matched_city.get("province", ""))
        else:
            for province in sorted({str(item.get("province", "")) for item in cities}, key=len, reverse=True):
                if province and province in normalized:
                    matched_province = province
                    break

        horizon_days = None
        horizon_match = re.search(r"([0-9]{1,3}|[零一二两三四五六七八九十百]{1,6})天", normalized)
        if horizon_match:
            horizon_days = self._parse_cn_number(horizon_match.group(1))
        elif "一个月" in normalized or "一月" in normalized:
            horizon_days = 30
        elif matched_city and ("未来" in normalized or "气候" in normalized or "预测" in normalized):
            horizon_days = 30

        if horizon_days:
            horizon_days = max(1, min(int(horizon_days), 90))

        return {
            "city": str(matched_city.get("city")) if matched_city else "",
            "province": matched_province,
            "horizon_days": horizon_days,
            "matched": bool(matched_city or matched_province or horizon_days),
        }

    def _build_requested_forecast(self, intent: dict[str, Any]) -> dict[str, Any] | None:
        city = str(intent.get("city") or "")
        horizon = int(intent.get("horizon_days") or 30)
        if not city or self.forecast_getter is None:
            return None
        try:
            payload = self.forecast_getter(city, horizon)
        except Exception:
            return None
        forecast = payload.get("forecast") or {}
        values = [float(value) for value in forecast.get("predicted", []) if value is not None]
        labels = list(forecast.get("labels") or [])
        if not values:
            return None
        return {
            "city": payload.get("city", city),
            "province": payload.get("province") or intent.get("province") or "",
            "model": payload.get("model", "MSTF-Informer"),
            "horizon_days": payload.get("horizon", horizon),
            "dataset": payload.get("dataset") or {},
            "metrics": payload.get("metrics") or {},
            "forecast": {
                "labels": labels[:horizon],
                "predicted": values[:horizon],
            },
            "summary": {
                "start_date": labels[0] if labels else None,
                "end_date": labels[min(len(labels), horizon) - 1] if labels else None,
                "avg_temp": round(sum(values[:horizon]) / max(len(values[:horizon]), 1), 2),
                "max_temp": round(max(values[:horizon]), 2),
                "min_temp": round(min(values[:horizon]), 2),
            },
        }

    def _build_context(self, user: dict[str, Any], target: AssistantTargetPayload, current_question: str = "") -> dict[str, Any]:
        latest_task_row = self._load_latest_task()
        latest_payload = json.loads(latest_task_row["payload_json"]) if latest_task_row else None
        recent_reports = self._db_query(
            """
            SELECT rp.report_code, rp.title, rp.summary, rp.created_at,
                   ft.city_name, ft.model_name, ft.task_code
            FROM reports rp
            JOIN forecast_tasks ft ON ft.id = rp.task_id
            ORDER BY rp.created_at DESC
            LIMIT 3
            """
        )
        hotspots = self._db_query(
            "SELECT province_name, temperature_delta, anomaly_level, is_hotspot FROM province_heatmap ORDER BY id"
        )
        focused_task = self._load_task_detail(target.task_code) if target.task_code else None
        focused_report = self._load_report_detail(target.report_id) if target.report_id else None
        focused_document = self.get_document(target.document_id) if target.document_id else None
        query_intent = self._extract_query_intent(current_question)
        inferred_task = None
        if not focused_task and query_intent.get("city"):
            inferred_task = self._load_matching_task(
                str(query_intent.get("city") or ""),
                int(query_intent["horizon_days"]) if query_intent.get("horizon_days") else None,
            )
        requested_forecast = self._build_requested_forecast(query_intent)

        latest_task = None
        if latest_task_row and latest_payload:
            latest_task = {
                "code": latest_task_row["task_code"],
                "city": latest_task_row["city_name"],
                "province": latest_task_row["province_name"],
                "model": latest_task_row["model_name"],
                "horizon_days": latest_task_row["horizon_days"],
                "summary": latest_task_row["summary"],
                "created_at": str(latest_task_row["created_at"]),
                "metrics": latest_payload.get("metrics"),
                "dataset": latest_payload.get("dataset"),
                "forecast_preview": {
                    "labels": latest_payload["forecast"]["labels"][:5],
                    "actual": latest_payload["forecast"]["actual"][:5],
                    "predicted": latest_payload["forecast"]["predicted"][:5],
                },
            }

        return {
            "project": {
                "name": "西北地区多变量超长气温序列预测平台",
                "theme": "面向中国西北地区的多变量超长时间序列预测研究与业务落地平台",
                "modules": ["总览", "预测任务", "结果分析", "报告中心", "系统管理", "智能助手"],
                "current_user_roles": user.get("roles", []),
                "city_count": len(self.city_catalog_getter()),
            },
            "latest_task": latest_task,
            "region_hotspots": [
                {
                    "province": row["province_name"],
                    "temperature_delta": float(row["temperature_delta"]),
                    "anomaly_level": row["anomaly_level"],
                }
                for row in hotspots
                if row["is_hotspot"]
            ],
            "model_catalog": self.model_catalog_getter(),
            "recent_reports": [
                {
                    "code": row["report_code"],
                    "title": row["title"],
                    "summary": row["summary"],
                    "city": row["city_name"],
                    "model": row["model_name"],
                    "task_code": row["task_code"],
                }
                for row in recent_reports
            ],
            "platform_rules": [
                "前端通过 Spring Boot 单体后端访问能力，不直接调用算法接口。",
                "预测任务写入 Java 后端状态与算法服务结果，报告从任务结果生成。",
                "智能助手采用 Python FastAPI 与 LangChain 承接问答、RAG 与文档入库。",
                "如果用户问题中出现具体城市、省份或预测天数，必须优先使用 question_intent 和 requested_forecast，不允许用 latest_task 替代。",
            ],
            "question_intent": query_intent,
            "requested_forecast": requested_forecast,
            "focus": {
                "task": focused_task,
                "inferred_task": inferred_task,
                "report": focused_report,
                "document": focused_document,
            },
        }

    def _build_focus_chunks(self, context: dict[str, Any]) -> list[dict[str, Any]]:
        chunks: list[dict[str, Any]] = []

        task = context["focus"].get("task") or context["focus"].get("inferred_task")
        if task:
            chunks.append(
                {
                    "title": f"定向任务 {task['code']}",
                    "source_key": f"task:{task['code']}",
                    "source_type": "task",
                    "score": 1.0,
                    "content": "\n".join(
                        [
                            f"任务编号: {task['code']}",
                            f"城市: {task['city']}",
                            f"省份: {task['province']}",
                            f"模型: {task['model']}",
                            f"预测期长: {task['horizon_days']} 天",
                            f"状态: {task['status']}",
                            f"摘要: {task['summary']}",
                            f"指标: {json.dumps(task['metrics'], ensure_ascii=False)}",
                            f"数据集: {json.dumps(task['dataset'], ensure_ascii=False)}",
                            f"预测预览: {json.dumps(task['forecast_preview'], ensure_ascii=False)}",
                        ]
                    ),
                }
            )

        requested_forecast = context.get("requested_forecast")
        if requested_forecast:
            chunks.append(
                {
                    "title": f"问题指定区域预测 {requested_forecast['province']}{requested_forecast['city']}",
                    "source_key": f"forecast:{requested_forecast['city']}:{requested_forecast['horizon_days']}",
                    "source_type": "forecast",
                    "score": 1.0,
                    "content": "\n".join(
                        [
                            f"用户问题指定城市: {requested_forecast['province']}{requested_forecast['city']}",
                            f"模型: {requested_forecast['model']}",
                            f"预测期长: {requested_forecast['horizon_days']} 天",
                            f"数据集: {json.dumps(requested_forecast['dataset'], ensure_ascii=False)}",
                            f"指标: {json.dumps(requested_forecast['metrics'], ensure_ascii=False)}",
                            f"统计摘要: {json.dumps(requested_forecast['summary'], ensure_ascii=False)}",
                            f"预测序列: {json.dumps(requested_forecast['forecast'], ensure_ascii=False)}",
                        ]
                    ),
                }
            )

        report = context["focus"].get("report")
        if report:
            chunks.append(
                {
                    "title": f"定向报告 {report['code']}",
                    "source_key": f"report:{report['code']}",
                    "source_type": "report",
                    "score": 1.0,
                    "content": "\n".join(
                        [
                            f"报告编号: {report['code']}",
                            f"标题: {report['title']}",
                            f"区域: {report['city']}",
                            f"模型: {report['model']}",
                            f"关联任务: {report['task_code']}",
                            f"摘要: {report['summary']}",
                            f"结论: {report['conclusion']}",
                            f"指标: {json.dumps(report['metrics'], ensure_ascii=False)}",
                        ]
                    ),
                }
            )

        return chunks

    def _retrieve_chunks(self, question: str, document_id: int | None = None, limit: int = 4) -> list[dict[str, Any]]:
        if not self.enabled:
            return []

        query_vector = self._get_embeddings().embed_query(question)
        scored_rows: list[dict[str, Any]] = []
        for row in self._load_vector_rows():
            if document_id and str(row.get("document_id")) != str(document_id):
                continue
            score = self._cosine_similarity(query_vector, row.get("embedding", []))
            scored_rows.append(
                {
                    "title": row.get("title", "知识片段"),
                    "source_key": row.get("source_key", ""),
                    "source_type": row.get("source_type", ""),
                    "score": round(score, 4),
                    "content": row.get("content", ""),
                }
            )
        return sorted(scored_rows, key=lambda item: item["score"], reverse=True)[:limit]

    def _normalize_messages(self, messages: list[AssistantMessagePayload]) -> list[dict[str, str]]:
        normalized: list[dict[str, str]] = []
        for item in messages:
            role = item.role.strip()
            content = item.content.strip()
            if role not in {"user", "assistant"} or not content:
                continue
            normalized.append({"role": role, "content": content})
        return normalized

    def _build_system_prompt(
        self,
        *,
        context: dict[str, Any],
        knowledge_chunks: list[dict[str, Any]],
        current_question: str,
    ) -> str:
        context_payload = {
            "project": context["project"],
            "latest_task": context["latest_task"],
            "platform_rules": context["platform_rules"],
            "question_intent": context["question_intent"],
            "requested_forecast": context["requested_forecast"],
            "region_hotspots": context["region_hotspots"],
            "recent_reports": context["recent_reports"],
            "focus": {
                "task": context["focus"].get("task"),
                "inferred_task": context["focus"].get("inferred_task"),
                "report": context["focus"].get("report"),
                "document": context["focus"].get("document"),
            },
        }
        knowledge_payload = [
            {
                "title": item["title"],
                "source_key": item["source_key"],
                "score": item["score"],
                "content": item["content"],
            }
            for item in knowledge_chunks
        ]
        return (
            "你是“西北地区多变量超长气温序列预测平台”的项目智能助手。\n"
            "你的职责是基于平台上下文、任务数据、报告数据和知识库内容，回答系统使用、结果解读、汇报结论、误差分析和文档总结类问题。\n"
            "请始终使用中文回答，优先回答最后一个用户问题。\n"
            "如果用户指定了任务、报告或文档，必须优先围绕该对象作答，不要泛化到无关内容。\n"
            "如果用户问题中出现具体城市、省份或天数，必须以 question_intent、requested_forecast 和 inferred_task 为准；latest_task 只能作为没有指定对象时的默认参考。\n"
            "不要误判正常中文问题为乱码或问题不明确。\n"
            "如果知识不足，请明确说明依据不足，不要编造不存在的指标或结论。\n"
            "涉及气候预测分析时，只能使用动态上下文和召回知识中已经给出的日期、城市、预测值、统计摘要和指标；不要自行补充外部常年气候均值、疾病、农业、供暖等未经平台数据支持的结论。\n"
            "requested_forecast.forecast.predicted 表示未来日平均气温序列；summary.max_temp 和 summary.min_temp 表示预测窗口内最高/最低日平均气温，不是天气预报中的日最高温或日最低温。\n"
            "R² 请按拟合优度谨慎解释，不能写成固定 1 或夸大为绝对准确。\n"
            "回答风格要求：实用、直接、面向当前项目落地。\n\n"
            f"当前问题:\n{current_question}\n\n"
            f"动态上下文:\n{json.dumps(context_payload, ensure_ascii=False, indent=2)}\n\n"
            f"召回知识:\n{json.dumps(knowledge_payload, ensure_ascii=False, indent=2)}"
        )

    def _build_local_reply(
        self,
        *,
        context: dict[str, Any],
        current_question: str,
        knowledge_chunks: list[dict[str, Any]],
        error: Exception,
    ) -> str:
        requested_forecast = context.get("requested_forecast")
        if requested_forecast:
            summary = requested_forecast.get("summary") or {}
            metrics = requested_forecast.get("metrics") or {}
            labels = (requested_forecast.get("forecast") or {}).get("labels") or []
            values = (requested_forecast.get("forecast") or {}).get("predicted") or []
            first_value = float(values[0]) if values else None
            last_value = float(values[-1]) if values else None
            if first_value is not None and last_value is not None:
                if last_value - first_value > 1.5:
                    trend = "整体升温"
                elif first_value - last_value > 1.5:
                    trend = "整体降温"
                else:
                    trend = "整体平稳小幅波动"
            else:
                trend = "趋势样本不足"
            source_titles = "、".join([str(item.get("title", "知识片段")) for item in knowledge_chunks[:3]]) or "MSTF-Informer 预测序列"
            return (
                "通义千问接口本次响应超时，系统已先基于本地 RAG 索引和问题指定区域的预测数据给出降级回答；"
                "本次不会用最新任务替代你的提问对象。"
                f"你的问题是“{current_question}”，识别到对象为 {requested_forecast.get('province', '')}{requested_forecast.get('city', '')}，"
                f"预测长度 {requested_forecast.get('horizon_days', '-')} 天，模型为 {requested_forecast.get('model', 'MSTF-Informer')}。"
                f"预测时间范围为 {summary.get('start_date') or (labels[0] if labels else '未知')} 至 {summary.get('end_date') or (labels[-1] if labels else '未知')}，"
                f"未来日平均气温均值约 {summary.get('avg_temp', '-')}℃，最高日均温约 {summary.get('max_temp', '-')}℃，"
                f"最低日均温约 {summary.get('min_temp', '-')}℃，走势判断为{trend}。"
                f"模型评估参考：MAE={metrics.get('MAE', metrics.get('mae', '-'))}，RMSE={metrics.get('RMSE', metrics.get('rmse', '-'))}，"
                f"MAPE={metrics.get('MAPE', metrics.get('mape', '-'))}，R²={metrics.get('R2', metrics.get('r2', '-'))}。"
                f"本次回答参考了：{source_titles}。底层错误类型：{error.__class__.__name__}。"
            )

        latest_task = context.get("latest_task") or {}
        task_code = latest_task.get("code", "当前最新任务")
        city = "".join([str(latest_task.get("province") or ""), str(latest_task.get("city") or "")]) or "当前区域"
        horizon = latest_task.get("horizon_days") or "-"
        dataset = latest_task.get("dataset") or {}
        forecast_preview = latest_task.get("forecast_preview") or {}
        labels = forecast_preview.get("labels") or []
        start_date = dataset.get("forecast_start") or (labels[0] if labels else "2025-12-27")
        end_date = dataset.get("forecast_end") or (labels[-1] if labels else "未来预测窗口")
        source_titles = "、".join([str(item.get("title", "知识片段")) for item in knowledge_chunks[:3]]) or "本地任务上下文"
        return (
            "通义千问接口本次响应超时，系统已先基于本地 RAG 索引和最新任务数据给出降级回答。"
            f"针对你的问题“{current_question}”，当前可确认的最新任务为 {task_code}，区域为 {city}，"
            f"预测长度为 {horizon} 天，预测时间范围为 {start_date} 至 {end_date}。"
            f"本次回答参考了：{source_titles}。如果需要更完整的自然语言研判，可以稍后重试智能助手。"
            f"底层错误类型：{error.__class__.__name__}。"
        )

    def chat(self, payload: AssistantChatPayload) -> dict[str, Any]:
        messages = self._normalize_messages(payload.messages)
        if not messages:
            raise HTTPException(status_code=400, detail="请至少提供一条消息。")

        latest_question = messages[-1]["content"]
        context = self._build_context(payload.user, payload.target, latest_question)
        if payload.target.task_code and not context["focus"].get("task"):
            raise HTTPException(status_code=400, detail="指定任务编号不存在。")
        if payload.target.report_id and not context["focus"].get("report"):
            raise HTTPException(status_code=400, detail="指定报告不存在。")
        if payload.target.document_id and not context["focus"].get("document"):
            raise HTTPException(status_code=400, detail="指定知识文档不存在。")

        focus_chunks = self._build_focus_chunks(context)
        try:
            retrieved_chunks = self._retrieve_chunks(
                latest_question,
                document_id=payload.target.document_id,
                limit=4,
            )
        except Exception:
            retrieved_chunks = []
        knowledge_chunks = focus_chunks + retrieved_chunks

        prompt = self._build_system_prompt(
            context=context,
            knowledge_chunks=knowledge_chunks,
            current_question=latest_question,
        )
        llm_messages = [SystemMessage(content=prompt)]
        for item in messages[-10:]:
            if item["role"] == "assistant":
                llm_messages.append(AIMessage(content=item["content"]))
            else:
                llm_messages.append(HumanMessage(content=item["content"]))

        try:
            response = self._invoke_llm(llm_messages)
        except Exception as error:
            return {
                "reply": {
                    "role": "assistant",
                    "content": self._build_local_reply(
                        context=context,
                        current_question=latest_question,
                        knowledge_chunks=knowledge_chunks,
                        error=error,
                    ),
                },
                "meta": {
                    "model": f"{self.settings.model}-local-fallback",
                    "usage": {},
                    "latest_task_code": context["latest_task"]["code"] if context["latest_task"] else None,
                    "retrieved_sources": [
                        {
                            "title": item["title"],
                            "sourceKey": item["source_key"],
                            "score": round(float(item["score"]), 4),
                        }
                        for item in knowledge_chunks
                    ],
                    "fallback_reason": error.__class__.__name__,
                },
            }
        usage = getattr(response, "usage_metadata", {}) or {}
        model_name = getattr(response, "response_metadata", {}).get("model_name", self.settings.model)

        return {
            "reply": {
                "role": "assistant",
                "content": str(response.content),
            },
            "meta": {
                "model": model_name,
                "usage": usage,
                "latest_task_code": context["latest_task"]["code"] if context["latest_task"] else None,
                "retrieved_sources": [
                    {
                        "title": item["title"],
                        "sourceKey": item["source_key"],
                        "score": round(float(item["score"]), 4),
                    }
                    for item in knowledge_chunks
                ],
                "focus": {
                    "task_code": context["focus"]["task"]["code"] if context["focus"].get("task") else None,
                    "inferred_task_code": context["focus"]["inferred_task"]["code"] if context["focus"].get("inferred_task") else None,
                    "requested_city": context["question_intent"].get("city"),
                    "requested_horizon_days": context["question_intent"].get("horizon_days"),
                    "report_code": context["focus"]["report"]["code"] if context["focus"].get("report") else None,
                    "document_id": context["focus"]["document"]["id"] if context["focus"].get("document") else None,
                },
            },
        }

    def get_meta(self) -> dict[str, Any]:
        stats = self.get_knowledge_stats()
        return {
            "enabled": self.enabled,
            "provider": "dashscope",
            "model": self.settings.model,
            "embedding_model": self.settings.embedding_model,
            "rag": {
                "enabled": self.enabled,
                "documents": stats["documentCount"],
                "chunks": stats["chunkCount"],
                "top_k": 4,
                "conversation_window": 10,
            },
            "suggestions": [
                "总结一下当前最新预测任务的结果",
                "如果指定 TASK-260406-07，请解释它的误差指标和优化方向",
                "如果指定某份报告，请提炼出适合汇报的结论",
                "上传一份项目文档后，帮我总结核心信息",
                "解释当前 RMSE、MAPE 指标意味着什么",
                "根据西北地区热点省区给出预警建议",
                "帮我写一段项目汇报时可用的分析结论",
                "说明如何在系统里配置新的预测任务",
            ],
        }

    def get_resources(self) -> dict[str, Any]:
        tasks = self._db_query(
            """
            SELECT ft.task_code, ft.city_name, ft.model_name, ft.horizon_days,
                   DATE_FORMAT(ft.created_at, '%%Y-%%m-%%d %%H:%%i') AS created_at
            FROM forecast_tasks ft
            ORDER BY ft.created_at DESC
            LIMIT 20
            """
        )
        reports = self._db_query(
            """
            SELECT rp.id, rp.report_code AS code, rp.title, ft.city_name AS region, ft.model_name AS model, ft.task_code
            FROM reports rp
            JOIN forecast_tasks ft ON ft.id = rp.task_id
            ORDER BY rp.created_at DESC
            LIMIT 20
            """
        )
        documents = self.list_documents("upload")[:20]

        return {
            "tasks": [
                {
                    "code": row["task_code"],
                    "region": row["city_name"],
                    "model": row["model_name"],
                    "horizon_days": row["horizon_days"],
                    "created_at": row["created_at"],
                }
                for row in tasks
            ],
            "reports": [
                {
                    "id": row["id"],
                    "code": row["code"],
                    "title": row["title"],
                    "region": row["region"],
                    "model": row["model"],
                    "task_code": row["task_code"],
                }
                for row in reports
            ],
            "documents": [
                {
                    "id": row["id"],
                    "title": row["title"],
                    "source_type": row["source_type"],
                    "original_name": row.get("metadata", {}).get("original_name", row["title"]),
                    "updated_at": row["updated_at"],
                }
                for row in documents
            ],
        }


assistant_router = APIRouter()
assistant_service: LangChainAssistantService | None = None


def set_assistant_service(service: LangChainAssistantService) -> None:
    global assistant_service
    assistant_service = service


def _get_service() -> LangChainAssistantService:
    if assistant_service is None:
        raise HTTPException(status_code=503, detail="智能助手服务尚未初始化。")
    return assistant_service


@assistant_router.get("/api/assistant/meta")
def assistant_meta() -> dict[str, Any]:
    return _get_service().get_meta()


@assistant_router.get("/api/assistant/resources")
def assistant_resources() -> dict[str, Any]:
    return _get_service().get_resources()


@assistant_router.get("/api/assistant/documents")
def assistant_documents(source_type: str | None = None) -> dict[str, Any]:
    documents = _get_service().list_documents(source_type)
    return {"documents": documents}


@assistant_router.post("/api/assistant/documents/upload")
async def assistant_upload_document(
    file: UploadFile = File(...),
    title: str = Form(default=""),
    uploaded_by: str = Form(default=""),
    uploaded_user_id: str = Form(default=""),
) -> dict[str, Any]:
    content = await file.read()
    return _get_service().upload_document(
        file_name=file.filename or "upload.txt",
        content=content,
        title=title,
        uploaded_by=uploaded_by,
        uploaded_user_id=uploaded_user_id,
    )


@assistant_router.post("/api/assistant/reindex")
def assistant_reindex() -> dict[str, Any]:
    return _get_service().reindex()


@assistant_router.post("/api/assistant/chat")
def assistant_chat(payload: Any = Body(...)) -> dict[str, Any]:
    if isinstance(payload, str):
        try:
            payload = json.loads(payload)
        except json.JSONDecodeError:
            payload = {"messages": [{"role": "user", "content": payload}]}
    if not isinstance(payload, dict):
        payload = {}

    normalized_messages: list[AssistantMessagePayload] = []
    raw_messages = payload.get("messages", [])
    if isinstance(raw_messages, list):
        for item in raw_messages:
            if not isinstance(item, dict):
                continue
            normalized_messages.append(
                AssistantMessagePayload(
                    role=str(item.get("role", "")),
                    content=str(item.get("content", "")),
                )
            )

    raw_target = payload.get("target", {})
    if not isinstance(raw_target, dict):
        raw_target = {}
    raw_user = payload.get("user", {})
    if not isinstance(raw_user, dict):
        raw_user = {}

    return _get_service().chat(
        AssistantChatPayload(
            messages=normalized_messages,
            target=AssistantTargetPayload(**raw_target),
            user=raw_user,
        )
    )
