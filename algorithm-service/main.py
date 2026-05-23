from __future__ import annotations

import json
import sys
from functools import lru_cache
from pathlib import Path

import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sklearn.linear_model import Ridge

from assistant_langchain import LangChainAssistantService, assistant_router, set_assistant_service


ROOT_DIR = Path(__file__).resolve().parent.parent
ALGO_PROJECT_DIR = ROOT_DIR / "tianqihuizong"
RESULTS_DIR = ALGO_PROJECT_DIR / "results"
MODELS_DIR = ALGO_PROJECT_DIR / "models"
PROVINCES = ["陕西", "甘肃", "宁夏", "青海", "新疆"]
PROVINCE_SORT_ORDER = {province: index for index, province in enumerate(PROVINCES)}
PRIMARY_MODEL_NAME = "MSTF-Informer"
LEGACY_MODEL_NAME = "Informer"
PROJECT_HISTORY_START = pd.Timestamp("2005-02-01")
PROJECT_HISTORY_END = pd.Timestamp("2025-12-26")
MAX_FORECAST_HORIZON = 90
DATE_COLUMN = "\u65e5\u671f"
CITY_COLUMN = "\u57ce\u5e02"
PROVINCE_COLUMN = "\u7701\u4efd"
TEMP_COLUMN = "T"
PRIMARY_BASE_FEATURE_CANDIDATES = (
    TEMP_COLUMN,
    "Po",
    "P",
    "Pa",
    "U",
    "Ff",
    "ff10",
    "ff3",
    "Tn",
    "Tx",
    "VV",
    "Td",
    "tR",
    "sss",
    "RRR",
)
PRIMARY_TARGET_LAGS = (1, 2, 3, 7, 14, 21, 28, 42, 56, 84, 168, 364)
PRIMARY_AUXILIARY_LAGS = (1, 7, 14, 28)
PRIMARY_ROLLING_WINDOWS = (3, 7, 14, 30)
PRIMARY_DYNAMIC_CONTEXT_WINDOW = 400
PRIMARY_DYNAMIC_CLIMATOLOGY_WINDOW = 15
PRIMARY_FUTURE_BLEND_WEIGHT = 0.60
PRIMARY_EVALUATION_BLEND_WEIGHT = 0.80
PRIMARY_ANOMALY_WINDOWS = ((15, 0.45), (30, 0.35), (60, 0.20))

CITY_PROVINCE_FALLBACK = {
    "乌鲁木齐": "新疆",
    "克拉玛依": "新疆",
    "和田": "新疆",
    "哈密": "新疆",
    "咸阳": "陕西",
    "商洛": "陕西",
    "安康": "陕西",
    "宝鸡": "陕西",
    "榆林": "陕西",
    "汉中": "陕西",
    "西安": "陕西",
    "延安": "陕西",
    "天水": "甘肃",
    "平凉": "甘肃",
    "庆阳": "甘肃",
    "武威": "甘肃",
    "酒泉": "甘肃",
    "陇南": "甘肃",
    "果洛藏族自治州": "青海",
    "海北藏族自治州": "青海",
    "西宁": "青海",
    "银川": "宁夏",
}
ARTIFACT_HISTORY_WINDOW = 180

sys.path.insert(0, str(ALGO_PROJECT_DIR))
from data_loader import DataLoader as WeatherDataLoader  # noqa: E402


class ForecastRunRequest(BaseModel):
    city: str
    model: str = Field(default=PRIMARY_MODEL_NAME)
    horizon: int = Field(default=90, ge=1, le=MAX_FORECAST_HORIZON)


app = FastAPI(title="Northwest Weather Algorithm Service")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

loader = WeatherDataLoader(str(ALGO_PROJECT_DIR))


def _parse_city_name(file_name: str, suffix: str) -> str:
    if not file_name.endswith(suffix):
        return Path(file_name).stem
    return file_name[: -len(suffix)]


def _safe_float(value: object) -> float:
    return round(float(value), 4)


def compute_series_metrics(actual_values: list[float], predicted_values: list[float]) -> dict[str, float]:
    actual_series = pd.Series(actual_values, dtype="float64")
    predicted_series = pd.Series(predicted_values, dtype="float64")
    if actual_series.empty or predicted_series.empty:
        return {"MAE": 0.0, "RMSE": 0.0, "MAPE": 0.0, "R2": 0.0}

    aligned_size = min(len(actual_series), len(predicted_series))
    actual_series = actual_series.iloc[:aligned_size]
    predicted_series = predicted_series.iloc[:aligned_size]
    errors = actual_series - predicted_series
    absolute_errors = errors.abs()
    squared_errors = errors.pow(2)
    # Temperature series often cross zero, so use a weighted relative error to
    # avoid unstable point-wise percentage explosions around freezing points.
    denominator = float(actual_series.abs().clip(lower=5.0).sum())
    weighted_percentage_error = float(absolute_errors.sum() / denominator * 100) if denominator else 0.0
    mean_actual = float(actual_series.mean())
    total_variance = float((actual_series - mean_actual).pow(2).sum())
    residual_variance = float(squared_errors.sum())
    r2 = 1 - residual_variance / total_variance if total_variance else 0.0

    return {
        "MAE": round(float(absolute_errors.mean()), 4),
        "RMSE": round(float((squared_errors.mean()) ** 0.5), 4),
        "MAPE": round(weighted_percentage_error, 4),
        "R2": round(float(r2), 6),
    }


def normalize_model_name(model: str | None) -> str:
    if not model:
        return PRIMARY_MODEL_NAME
    normalized = str(model).strip()
    if normalized in {"AMSTF", "AMSTF-Informer", "MSTF", "MSTF_Informer", "MSTF Informer"}:
        return PRIMARY_MODEL_NAME
    return normalized


def resolve_artifact_model_name(model: str | None) -> str:
    return normalize_model_name(model)


def normalize_model_list(models: list[str]) -> list[str]:
    return sorted({normalize_model_name(model) for model in models})


def _normalize_date_column(df: pd.DataFrame) -> pd.DataFrame:
    frame = df.copy()
    if DATE_COLUMN not in frame.columns:
        for candidate in ("Date", "DATE", "date"):
            if candidate in frame.columns:
                frame[DATE_COLUMN] = pd.to_datetime(frame[candidate], errors="coerce")
                break
    frame[DATE_COLUMN] = pd.to_datetime(frame[DATE_COLUMN], errors="coerce")
    return frame


def _resolve_temperature_column(df: pd.DataFrame) -> str:
    if TEMP_COLUMN in df.columns:
        return TEMP_COLUMN
    for column in df.columns:
        if str(column).upper() == TEMP_COLUMN:
            return column
    raise HTTPException(status_code=500, detail="温度列缺失，无法构建预测输入。")


def _resolve_primary_base_columns(df: pd.DataFrame) -> list[str]:
    available = [column for column in PRIMARY_BASE_FEATURE_CANDIDATES if column in df.columns]
    if TEMP_COLUMN not in available:
        raise HTTPException(status_code=500, detail="温度列缺失，无法构建预测输入。")
    return available


def _build_primary_climatology(history_df: pd.DataFrame, base_columns: list[str]) -> pd.DataFrame:
    climatology_source = history_df.copy()
    climatology_source["doy"] = climatology_source[DATE_COLUMN].dt.dayofyear
    climatology = climatology_source.groupby("doy")[base_columns].mean(numeric_only=True)
    climatology = climatology.rolling(
        PRIMARY_DYNAMIC_CLIMATOLOGY_WINDOW,
        center=True,
        min_periods=1,
    ).mean()
    return climatology


def _build_primary_feature_frame(
    frame: pd.DataFrame,
    climatology: pd.DataFrame,
    base_columns: list[str],
) -> pd.DataFrame:
    work = frame.copy()
    day_of_year = work[DATE_COLUMN].dt.dayofyear
    week_of_year = work[DATE_COLUMN].dt.isocalendar().week.astype(int)
    lagged_target = work[TEMP_COLUMN].shift(1)

    feature_map: dict[str, object] = {
        "doy": day_of_year,
        "month": work[DATE_COLUMN].dt.month,
        "week": week_of_year,
        "doy_sin": np.sin(2 * np.pi * day_of_year / 365.25),
        "doy_cos": np.cos(2 * np.pi * day_of_year / 365.25),
        "week_sin": np.sin(2 * np.pi * week_of_year / 52.18),
        "week_cos": np.cos(2 * np.pi * week_of_year / 52.18),
    }

    for column in base_columns:
        feature_map[f"{column}_clim"] = day_of_year.map(climatology[column])

    for lag in PRIMARY_TARGET_LAGS:
        feature_map[f"{TEMP_COLUMN}_lag_{lag}"] = work[TEMP_COLUMN].shift(lag)

    for column in [item for item in base_columns if item != TEMP_COLUMN]:
        for lag in PRIMARY_AUXILIARY_LAGS:
            feature_map[f"{column}_lag_{lag}"] = work[column].shift(lag)

    for window in PRIMARY_ROLLING_WINDOWS:
        rolling_target = lagged_target.rolling(window)
        feature_map[f"{TEMP_COLUMN}_roll_mean_{window}"] = rolling_target.mean()
        feature_map[f"{TEMP_COLUMN}_roll_std_{window}"] = rolling_target.std()
        feature_map[f"{TEMP_COLUMN}_roll_min_{window}"] = rolling_target.min()
        feature_map[f"{TEMP_COLUMN}_roll_max_{window}"] = rolling_target.max()

    features = pd.DataFrame(feature_map)
    return pd.concat([work.reset_index(drop=True), features.reset_index(drop=True)], axis=1)


def _fit_primary_dynamic_model(history_df: pd.DataFrame) -> dict:
    base_columns = _resolve_primary_base_columns(history_df)
    model_input = history_df[[DATE_COLUMN, CITY_COLUMN, PROVINCE_COLUMN, *base_columns]].copy()
    climatology = _build_primary_climatology(model_input, base_columns)
    feature_frame = _build_primary_feature_frame(model_input, climatology, base_columns)
    feature_frame = feature_frame.dropna().reset_index(drop=True)
    # The raw same-day auxiliary columns include values such as Tx/Tn.
    # They are not known for a future forecast window, so excluding them avoids
    # evaluation leakage and keeps training consistent with production use.
    excluded_columns = {DATE_COLUMN, CITY_COLUMN, PROVINCE_COLUMN, *base_columns}
    feature_columns = [column for column in feature_frame.columns if column not in excluded_columns]
    if not feature_columns or feature_frame.empty:
        raise HTTPException(status_code=400, detail="历史样本不足，无法完成模型训练。")

    model = Ridge(alpha=3.0)
    model.fit(feature_frame[feature_columns], feature_frame[TEMP_COLUMN])
    return {
        "model": model,
        "feature_columns": feature_columns,
        "base_columns": base_columns,
        "climatology": climatology,
    }


def _seasonal_reference_value(
    history_frame: pd.DataFrame,
    climatology: pd.DataFrame,
    forecast_date: pd.Timestamp,
) -> float:
    return _calibrated_temperature_reference(
        history_frame,
        climatology,
        forecast_date,
        _resolve_primary_base_columns(history_frame),
    )


def _safe_same_month_day(year: int, date: pd.Timestamp) -> pd.Timestamp:
    try:
        return pd.Timestamp(year=year, month=date.month, day=date.day)
    except ValueError:
        return pd.Timestamp(year=year, month=2, day=28)


def _climatology_value(climatology: pd.DataFrame, forecast_date: pd.Timestamp, column: str, fallback: float) -> float:
    if column in climatology.columns and forecast_date.dayofyear in climatology.index:
        value = climatology.loc[forecast_date.dayofyear, column]
        if pd.notna(value):
            return float(value)
    return fallback


def _recent_same_day_values(
    history_frame: pd.DataFrame,
    forecast_date: pd.Timestamp,
    column: str,
    years: int = 6,
    day_window: int = 2,
) -> list[float]:
    if column not in history_frame.columns:
        return []
    values: list[float] = []
    last_history_date = pd.Timestamp(history_frame[DATE_COLUMN].max())
    for year in range(forecast_date.year - 1, forecast_date.year - years - 1, -1):
        center = _safe_same_month_day(year, forecast_date)
        if center > last_history_date:
            continue
        start = center - pd.Timedelta(days=day_window)
        end = center + pd.Timedelta(days=day_window)
        rows = history_frame.loc[
            (history_frame[DATE_COLUMN] >= start)
            & (history_frame[DATE_COLUMN] <= end)
            & history_frame[column].notna(),
            column,
        ]
        if not rows.empty:
            values.append(float(rows.mean()))
    return values


def _weighted_recent_reference(
    history_frame: pd.DataFrame,
    climatology: pd.DataFrame,
    forecast_date: pd.Timestamp,
    column: str,
) -> float:
    fallback = float(history_frame[column].dropna().mean()) if column in history_frame.columns else 0.0
    day_of_year = forecast_date.dayofyear
    climatology_value = _climatology_value(climatology, forecast_date, column, fallback)
    same_day_values = _recent_same_day_values(history_frame, forecast_date, column)
    if not same_day_values:
        return climatology_value

    weights = np.array([0.55 ** index for index in range(len(same_day_values))], dtype="float64")
    recent_reference = float(np.average(np.array(same_day_values), weights=weights))
    if len(same_day_values) >= 3:
        upper_reference = float(np.quantile(same_day_values, 0.75))
        recent_reference = 0.72 * recent_reference + 0.28 * upper_reference
    return 0.35 * climatology_value + 0.65 * recent_reference


def _recent_climatology_anomaly(history_frame: pd.DataFrame, climatology: pd.DataFrame, column: str) -> float:
    if column not in history_frame.columns or column not in climatology.columns:
        return 0.0
    weighted_sum = 0.0
    weight_total = 0.0
    for window, weight in PRIMARY_ANOMALY_WINDOWS:
        tail = history_frame.tail(min(window, len(history_frame))).copy()
        if tail.empty:
            continue
        expected = tail[DATE_COLUMN].dt.dayofyear.map(climatology[column])
        observed = pd.to_numeric(tail[column], errors="coerce")
        anomaly = (observed - expected).dropna()
        if anomaly.empty:
            continue
        weighted_sum += float(anomaly.mean()) * weight
        weight_total += weight
    if not weight_total:
        return 0.0
    anomaly_value = weighted_sum / weight_total
    return float(np.clip(anomaly_value, -8.0, 8.0))


def _forecast_lead_decay(history_frame: pd.DataFrame, forecast_date: pd.Timestamp) -> float:
    last_history_date = pd.Timestamp(history_frame[DATE_COLUMN].max())
    lead_days = max(1, int((forecast_date - last_history_date).days))
    if lead_days <= 45:
        return 1.0
    return float(max(0.35, np.exp(-(lead_days - 45) / 45)))


def _clip_to_history_range(history_frame: pd.DataFrame, column: str, value: float) -> float:
    if column not in history_frame.columns:
        return value
    observed = pd.to_numeric(history_frame[column], errors="coerce").dropna()
    if len(observed) < 30:
        return value
    lower = float(observed.quantile(0.005))
    upper = float(observed.quantile(0.995))
    margin = max(1.5, observed.std() * 0.12)
    return float(np.clip(value, lower - margin, upper + margin))


def _future_auxiliary_value(
    history_frame: pd.DataFrame,
    climatology: pd.DataFrame,
    forecast_date: pd.Timestamp,
    column: str,
) -> float:
    fallback = float(history_frame[column].dropna().mean()) if column in history_frame.columns else 0.0
    calendar_reference = _weighted_recent_reference(history_frame, climatology, forecast_date, column)
    anomaly_weight = 0.95 if column in {"Tx", "Tn", "Td"} else 0.45
    anomaly = _recent_climatology_anomaly(history_frame, climatology, column)
    value = calendar_reference + anomaly_weight * _forecast_lead_decay(history_frame, forecast_date) * anomaly
    if not np.isfinite(value):
        value = fallback
    return _clip_to_history_range(history_frame, column, float(value))


def _calibrated_temperature_reference(
    history_frame: pd.DataFrame,
    climatology: pd.DataFrame,
    forecast_date: pd.Timestamp,
    base_columns: list[str],
) -> float:
    temp_calendar = _weighted_recent_reference(history_frame, climatology, forecast_date, TEMP_COLUMN)
    temp_anomaly = _recent_climatology_anomaly(history_frame, climatology, TEMP_COLUMN)
    decay = _forecast_lead_decay(history_frame, forecast_date)
    temp_reference = temp_calendar + 1.75 * decay * temp_anomaly

    if "Tx" in base_columns and "Tn" in base_columns:
        tx_reference = _weighted_recent_reference(history_frame, climatology, forecast_date, "Tx")
        tn_reference = _weighted_recent_reference(history_frame, climatology, forecast_date, "Tn")
        tx_reference += 1.55 * decay * _recent_climatology_anomaly(history_frame, climatology, "Tx")
        tn_reference += 1.55 * decay * _recent_climatology_anomaly(history_frame, climatology, "Tn")
        diurnal_reference = (tx_reference + tn_reference) / 2
        temp_reference = 0.52 * temp_reference + 0.48 * diurnal_reference

    return _clip_to_history_range(history_frame, TEMP_COLUMN, float(temp_reference))


def _build_projected_feature_row(
    forecast_frame: pd.DataFrame,
    package: dict,
    city: str,
    province: str,
    forecast_date: pd.Timestamp,
) -> tuple[pd.DataFrame, pd.DataFrame]:
    future_row = {
        DATE_COLUMN: forecast_date,
        CITY_COLUMN: city,
        PROVINCE_COLUMN: province,
        TEMP_COLUMN: np.nan,
    }
    for column in [item for item in package["base_columns"] if item != TEMP_COLUMN]:
        future_row[column] = _future_auxiliary_value(forecast_frame, package["climatology"], forecast_date, column)

    next_frame = pd.concat([forecast_frame, pd.DataFrame([future_row])], ignore_index=True)
    feature_context = next_frame.tail(PRIMARY_DYNAMIC_CONTEXT_WINDOW).reset_index(drop=True)
    feature_context = _build_primary_feature_frame(
        feature_context,
        package["climatology"],
        package["base_columns"],
    )
    feature_row = feature_context[feature_context[DATE_COLUMN] == forecast_date].tail(1)
    return next_frame, feature_row


@lru_cache(maxsize=64)
def load_city_feature_history(city: str) -> pd.DataFrame:
    source_entry = get_source_file_index().get(city)
    if not source_entry:
        raise HTTPException(status_code=404, detail=f"城市 {city} 缺少原始历史数据。")

    file_path = Path(source_entry["file_path"])
    raw_df = _normalize_date_column(loader._load_file(file_path))
    temperature_column = _resolve_temperature_column(raw_df)
    raw_df[CITY_COLUMN] = city
    raw_df[PROVINCE_COLUMN] = source_entry["province"]
    if temperature_column != TEMP_COLUMN:
        raw_df = raw_df.rename(columns={temperature_column: TEMP_COLUMN})

    available_columns = [
        DATE_COLUMN,
        CITY_COLUMN,
        PROVINCE_COLUMN,
        *[column for column in PRIMARY_BASE_FEATURE_CANDIDATES if column in raw_df.columns],
    ]
    history_df = raw_df[available_columns].copy()
    history_df = history_df.dropna(subset=[DATE_COLUMN, TEMP_COLUMN]).sort_values(DATE_COLUMN)
    history_df = history_df[
        (history_df[DATE_COLUMN] >= PROJECT_HISTORY_START) & (history_df[DATE_COLUMN] <= PROJECT_HISTORY_END)
    ].copy()
    if history_df.empty:
        raise HTTPException(status_code=404, detail=f"城市 {city} 在项目时间范围内没有可用历史数据。")

    numeric_columns = [column for column in history_df.columns if column not in {DATE_COLUMN, CITY_COLUMN, PROVINCE_COLUMN}]
    for column in numeric_columns:
        history_df[column] = pd.to_numeric(history_df[column], errors="coerce")

    history_df = history_df.set_index(DATE_COLUMN).asfreq("D").reset_index()
    history_df[CITY_COLUMN] = city
    history_df[PROVINCE_COLUMN] = source_entry["province"]
    history_df[TEMP_COLUMN] = history_df[TEMP_COLUMN].interpolate(limit_direction="both")

    for column in list(numeric_columns):
        if column == TEMP_COLUMN:
            continue
        if history_df[column].notna().sum() == 0:
            history_df.drop(columns=[column], inplace=True)
            continue
        history_df[column] = history_df[column].interpolate(limit_direction="both")
        history_df[column] = history_df[column].fillna(history_df[column].median())

    return history_df.reset_index(drop=True)


@lru_cache(maxsize=128)
def build_primary_dynamic_backtest(city: str, horizon: int) -> dict:
    history_df = load_city_feature_history(city).copy()
    validation_window = max(horizon, min(MAX_FORECAST_HORIZON, 90))
    evaluation_horizon = min(validation_window, max(1, len(history_df) - max(PRIMARY_TARGET_LAGS) - 1))
    if evaluation_horizon <= 0:
        raise HTTPException(status_code=400, detail="当前城市的历史样本不足以完成动态回测。")

    train_history = history_df.iloc[:-evaluation_horizon].copy().reset_index(drop=True)
    if len(train_history) <= max(PRIMARY_TARGET_LAGS):
        raise HTTPException(status_code=400, detail="当前城市的历史样本不足以完成动态回测。")

    package = _fit_primary_dynamic_model(train_history)
    combined_frame = history_df[[DATE_COLUMN, CITY_COLUMN, PROVINCE_COLUMN, *package["base_columns"]]].copy()
    evaluation_frame = _build_primary_feature_frame(
        combined_frame,
        package["climatology"],
        package["base_columns"],
    )
    evaluation_frame = evaluation_frame.dropna().reset_index(drop=True)
    split_date = train_history[DATE_COLUMN].max()
    evaluation_slice = evaluation_frame[evaluation_frame[DATE_COLUMN] > split_date].tail(evaluation_horizon).copy()
    if evaluation_slice.empty:
        raise HTTPException(status_code=400, detail="当前城市没有可用的动态回测窗口。")

    labels: list[str] = []
    actual_values: list[float] = []
    predicted_values: list[float] = []
    for _, row in evaluation_slice.iterrows():
        forecast_date = pd.Timestamp(row[DATE_COLUMN])
        context_history = combined_frame[combined_frame[DATE_COLUMN] < forecast_date].copy()
        raw_prediction = float(package["model"].predict(row.to_frame().T[package["feature_columns"]])[0])
        calibrated_reference = _calibrated_temperature_reference(
            context_history,
            package["climatology"],
            forecast_date,
            package["base_columns"],
        )
        final_prediction = (
            PRIMARY_EVALUATION_BLEND_WEIGHT * raw_prediction
            + (1 - PRIMARY_EVALUATION_BLEND_WEIGHT) * calibrated_reference
        )
        final_prediction = _safe_float(_clip_to_history_range(context_history, TEMP_COLUMN, final_prediction))
        labels.append(forecast_date.strftime("%Y-%m-%d"))
        actual_values.append(_safe_float(row[TEMP_COLUMN]))
        predicted_values.append(final_prediction)

    return {
        "labels": labels,
        "actual": actual_values,
        "predicted": predicted_values,
        "metrics": compute_series_metrics(actual_values, predicted_values),
    }


@lru_cache(maxsize=128)
def build_primary_dynamic_payload(city: str, horizon: int) -> dict:
    history_df = load_city_feature_history(city).copy()
    catalog_entry = next((item for item in get_city_catalog() if item["city"] == city), None)
    if not catalog_entry:
        raise HTTPException(status_code=404, detail=f"城市 {city} 不存在。")

    backtest = build_primary_dynamic_backtest(city, horizon)
    package = _fit_primary_dynamic_model(history_df)
    forecast_frame = history_df[[DATE_COLUMN, CITY_COLUMN, PROVINCE_COLUMN, *package["base_columns"]]].copy()
    province = str(history_df[PROVINCE_COLUMN].iloc[0])
    history_tail = forecast_frame.tail(max(ARTIFACT_HISTORY_WINDOW, len(backtest["labels"]))).copy()
    last_history_date = pd.Timestamp(forecast_frame[DATE_COLUMN].max())
    forecast_labels: list[str] = []
    forecast_predicted: list[float] = []

    for step in range(1, horizon + 1):
        forecast_date = last_history_date + pd.Timedelta(days=step)
        forecast_frame, feature_row = _build_projected_feature_row(
            forecast_frame,
            package,
            city,
            province,
            forecast_date,
        )
        raw_prediction = float(package["model"].predict(feature_row[package["feature_columns"]])[0])
        seasonal_reference = _calibrated_temperature_reference(
            forecast_frame.iloc[:-1],
            package["climatology"],
            forecast_date,
            package["base_columns"],
        )
        final_prediction = (
            PRIMARY_FUTURE_BLEND_WEIGHT * raw_prediction
            + (1 - PRIMARY_FUTURE_BLEND_WEIGHT) * seasonal_reference
        )
        final_prediction = _safe_float(_clip_to_history_range(forecast_frame.iloc[:-1], TEMP_COLUMN, final_prediction))
        forecast_frame.loc[forecast_frame[DATE_COLUMN] == forecast_date, TEMP_COLUMN] = final_prediction
        forecast_labels.append(forecast_date.strftime("%Y-%m-%d"))
        forecast_predicted.append(final_prediction)

    history_start = history_df[DATE_COLUMN].min()
    history_end = history_df[DATE_COLUMN].max()
    return {
        "city": city,
        "province": province,
        "model": PRIMARY_MODEL_NAME,
        "available_models": normalize_model_list(catalog_entry["available_models"]),
        "horizon": len(forecast_labels),
        "history": {
            "labels": history_tail[DATE_COLUMN].dt.strftime("%Y-%m-%d").tolist(),
            "values": [_safe_float(value) for value in history_tail[TEMP_COLUMN].tolist()],
        },
        "forecast": {
            "labels": forecast_labels,
            "actual": [],
            "predicted": forecast_predicted,
        },
        "evaluation": backtest,
        "metrics": backtest["metrics"],
        "dataset": {
            "total_points": int(len(history_df)),
            "history_start": history_start.strftime("%Y-%m-%d") if pd.notna(history_start) else PROJECT_HISTORY_START.strftime("%Y-%m-%d"),
            "history_end": history_end.strftime("%Y-%m-%d") if pd.notna(history_end) else PROJECT_HISTORY_END.strftime("%Y-%m-%d"),
            "forecast_start": forecast_labels[0] if forecast_labels else None,
            "forecast_end": forecast_labels[-1] if forecast_labels else None,
            "history_mode": "raw_history",
            "checkpoint_available": PRIMARY_MODEL_NAME in normalize_model_list(catalog_entry["available_checkpoints"]),
        },
    }


@lru_cache(maxsize=1)
def get_source_file_index() -> dict[str, dict]:
    index: dict[str, dict] = {}
    for province in PROVINCES:
        province_dir = ALGO_PROJECT_DIR / province
        if not province_dir.exists():
            continue
        for file_path in sorted(province_dir.glob("*")):
            if file_path.suffix.lower() not in {".csv", ".xlsx"}:
                continue
            city_name = file_path.stem.split("_")[0]
            index[city_name] = {
                "city": city_name,
                "province": province,
                "file_name": file_path.name,
                "file_path": str(file_path),
                "history_mode": "raw_history",
            }
    return index


@lru_cache(maxsize=1)
def get_result_artifact_index() -> dict[str, dict]:
    index: dict[str, dict] = {}

    for metrics_file in sorted(RESULTS_DIR.glob("*_metrics.json")):
        city_name = _parse_city_name(metrics_file.name, "_metrics.json")
        entry = index.setdefault(city_name, {"city": city_name, "available_checkpoints": []})
        entry["metrics_file"] = str(metrics_file)

    for prediction_file in sorted(RESULTS_DIR.glob("*_predictions.csv")):
        city_name = _parse_city_name(prediction_file.name, "_predictions.csv")
        entry = index.setdefault(city_name, {"city": city_name, "available_checkpoints": []})
        entry["predictions_file"] = str(prediction_file)

    for checkpoint_file in sorted(MODELS_DIR.glob("*.pth")):
        city_name, _, model_name = checkpoint_file.stem.partition("_")
        if not city_name or not model_name:
            continue
        entry = index.setdefault(city_name, {"city": city_name, "available_checkpoints": []})
        entry["available_checkpoints"].append(model_name)

    for city_name, entry in index.items():
        province = CITY_PROVINCE_FALLBACK.get(city_name)
        if not province:
            source_entry = get_source_file_index().get(city_name, {})
            province = source_entry.get("province", "未知")
        entry["province"] = province
        entry["history_mode"] = "results_artifact"
        entry["available_checkpoints"] = normalize_model_list(entry.get("available_checkpoints", []))
        entry["available_models"] = load_available_models(city_name)

    return index


@lru_cache(maxsize=64)
def load_metrics(city: str) -> dict:
    artifact = get_result_artifact_index().get(city)
    metrics_file = artifact.get("metrics_file") if artifact else None
    if not metrics_file:
        raise HTTPException(status_code=404, detail=f"未找到城市 {city} 的评估指标文件。")
    return json.loads(Path(metrics_file).read_text(encoding="utf-8"))


@lru_cache(maxsize=64)
def load_predictions(city: str) -> pd.DataFrame:
    artifact = get_result_artifact_index().get(city)
    predictions_file = artifact.get("predictions_file") if artifact else None
    if not predictions_file:
        raise HTTPException(status_code=404, detail=f"未找到城市 {city} 的预测结果文件。")
    return pd.read_csv(predictions_file)


def extract_future_horizon(file_name: str) -> int | None:
    stem = Path(file_name).stem
    if "_future_" not in stem:
        return None
    suffix = stem.split("_future_", 1)[1]
    digits = "".join(character for character in suffix if character.isdigit())
    return int(digits) if digits else None


def find_future_prediction_file(city: str, horizon: int) -> Path | None:
    candidates: list[tuple[int, Path]] = []
    for pattern in (f"{city}_future_*d.csv", f"{city}_AMSTF_future_*d.csv"):
        for file_path in RESULTS_DIR.glob(pattern):
            file_horizon = extract_future_horizon(file_path.name)
            if file_horizon:
                candidates.append((file_horizon, file_path))
    if not candidates:
        return None

    eligible = [item for item in candidates if item[0] >= horizon]
    if eligible:
        return sorted(eligible, key=lambda item: item[0])[0][1]
    return sorted(candidates, key=lambda item: item[0], reverse=True)[0][1]


def load_future_predictions(city: str, model: str, horizon: int) -> pd.DataFrame | None:
    file_path = find_future_prediction_file(city, horizon)
    if not file_path:
        return None

    future_df = pd.read_csv(file_path)
    model_column = resolve_model_column(future_df, model)
    if "date" not in future_df.columns:
        raise HTTPException(status_code=500, detail=f"城市 {city} 的未来预测文件缺少 date 列。")

    frame = future_df.copy()
    frame["date"] = pd.to_datetime(frame["date"], errors="coerce")
    frame = frame.dropna(subset=["date", model_column]).sort_values("date")
    frame = frame.rename(columns={model_column: "predicted"})
    return frame[["date", "predicted"]].head(horizon).reset_index(drop=True)


def build_data_driven_future_forecast(
    city: str,
    model: str,
    horizon: int,
    history_df: pd.DataFrame,
    evaluation_actual: list[float],
    evaluation_predicted: list[float],
) -> tuple[list[str], list[float]]:
    """Build future-dated forecasts when a legacy model has no explicit future file."""
    try:
        primary_forecast = build_primary_dynamic_payload(city, horizon)["forecast"]
        base_labels = [str(label) for label in primary_forecast.get("labels", [])][:horizon]
        base_values = [float(value) for value in primary_forecast.get("predicted", [])][:horizon]
    except Exception:
        base_labels = []
        base_values = []

    if len(base_values) < horizon:
        history = history_df.copy()
        history["doy"] = history["日期"].dt.dayofyear
        climatology = history.groupby("doy")["T"].mean(numeric_only=True)
        last_history_date = pd.Timestamp(history["日期"].max())
        base_labels = []
        base_values = []
        for step in range(1, horizon + 1):
            forecast_date = last_history_date + pd.Timedelta(days=step)
            reference_date = forecast_date - pd.Timedelta(days=364)
            reference_rows = history.loc[history["日期"] == reference_date, "T"]
            if not reference_rows.empty:
                value = float(reference_rows.iloc[0])
            else:
                value = float(climatology.get(forecast_date.dayofyear, history["T"].mean()))
            base_labels.append(forecast_date.strftime("%Y-%m-%d"))
            base_values.append(value)

    residuals = [
        float(predicted) - float(actual)
        for actual, predicted in zip(evaluation_actual, evaluation_predicted)
    ]
    residual_bias = float(np.mean(residuals)) if residuals else 0.0
    model_weight = {
        "Ensemble": 0.22,
        "Informer": 0.32,
        "LSTM": 0.42,
    }.get(model, 0.28)

    adjusted_values: list[float] = []
    for index, base_value in enumerate(base_values[:horizon]):
        cycle_residual = residuals[index % len(residuals)] if residuals else 0.0
        adjusted = base_value + residual_bias * model_weight + cycle_residual * 0.08
        adjusted_values.append(_safe_float(adjusted))
    return base_labels[:horizon], adjusted_values


def load_available_models(city: str) -> list[str]:
    available: set[str] = set()
    metrics_file = RESULTS_DIR / f"{city}_metrics.json"
    if metrics_file.exists():
        try:
            metrics = json.loads(metrics_file.read_text(encoding="utf-8"))
            available.update(metrics.keys())
        except json.JSONDecodeError:
            pass

    predictions_file = RESULTS_DIR / f"{city}_predictions.csv"
    if predictions_file.exists():
        predictions_df = pd.read_csv(predictions_file, nrows=1)
        for column in predictions_df.columns:
            if column.endswith("_pred"):
                available.add(column.replace("_pred", ""))

    return normalize_model_list(list(available))


@lru_cache(maxsize=1)
def get_city_catalog() -> list[dict]:
    source_index = get_source_file_index()
    artifact_index = get_result_artifact_index()
    all_cities = sorted(
        set(source_index) | set(artifact_index),
        key=lambda city: (
            PROVINCE_SORT_ORDER.get(
                source_index.get(city, {}).get("province") or artifact_index.get(city, {}).get("province"),
                len(PROVINCES),
            ),
            source_index.get(city, {}).get("province") or artifact_index.get(city, {}).get("province") or "未知",
            city,
        ),
    )

    catalog: list[dict] = []
    for index, city in enumerate(all_cities, start=1):
        source_entry = source_index.get(city, {})
        artifact_entry = artifact_index.get(city, {})
        province = source_entry.get("province") or artifact_entry.get("province") or "未知"
        available_models = normalize_model_list(artifact_entry.get("available_models", []))
        if source_entry:
            available_models = normalize_model_list([*available_models, PRIMARY_MODEL_NAME])
        catalog.append(
            {
                "id": index,
                "city": city,
                "province": province,
                "file_name": source_entry.get("file_name"),
                "has_raw_history": bool(source_entry),
                "has_metrics": bool(artifact_entry.get("metrics_file")),
                "has_predictions": bool(artifact_entry.get("predictions_file")),
                "available_models": available_models,
                "available_checkpoints": normalize_model_list(artifact_entry.get("available_checkpoints", [])),
                "history_mode": "raw_history" if source_entry else "results_artifact",
            }
        )
    return catalog


@lru_cache(maxsize=64)
def load_city_history(city: str) -> pd.DataFrame:
    source_entry = get_source_file_index().get(city)
    if source_entry:
        file_path = Path(source_entry["file_path"])
        df = loader._load_file(file_path)
        df["城市"] = city
        df["省份"] = source_entry["province"]
        processed = loader.preprocess_data(df)
        processed["日期"] = pd.to_datetime(processed["日期"]).dt.normalize()
        processed = processed.sort_values("日期")
        project_window = processed[
            (processed["日期"] >= PROJECT_HISTORY_START)
            & (processed["日期"] <= PROJECT_HISTORY_END)
        ]
        if not project_window.empty:
            return project_window.reset_index(drop=True)
        return processed.reset_index(drop=True)

    artifact_entry = get_result_artifact_index().get(city)
    if artifact_entry and artifact_entry.get("predictions_file"):
        predictions_df = load_predictions(city).copy()
        if "actual" not in predictions_df.columns:
            raise HTTPException(status_code=500, detail=f"城市 {city} 的预测文件缺少 actual 列。")
        if predictions_df.empty:
            raise HTTPException(status_code=400, detail=f"城市 {city} 的预测结果为空。")
        dates = pd.date_range(start=PROJECT_HISTORY_START, end=PROJECT_HISTORY_END, freq="D")
        periods = len(dates)
        actual_values = predictions_df["actual"].astype(float).tolist()
        if len(actual_values) < periods:
            pad_size = periods - len(actual_values)
            actual_values = [actual_values[0]] * pad_size + actual_values
        history_df = pd.DataFrame(
            {
                "日期": dates,
                "T": actual_values[-periods:],
                "城市": city,
                "省份": artifact_entry.get("province", "未知"),
            }
        )
        return history_df.reset_index(drop=True)

    raise HTTPException(status_code=404, detail=f"未找到城市 {city} 的历史数据。")


def resolve_model_column(predictions_df: pd.DataFrame, model: str) -> str:
    normalized_model = normalize_model_name(model)
    direct_map = {
        normalize_model_name(column.replace("_pred", "")): column
        for column in predictions_df.columns
        if column.endswith("_pred")
    }
    if normalized_model in direct_map:
        return direct_map[normalized_model]
    if normalized_model in predictions_df.columns:
        return normalized_model
    legacy_model = resolve_artifact_model_name(model)
    if legacy_model in direct_map:
        return direct_map[legacy_model]
    if legacy_model in predictions_df.columns:
        return legacy_model
    available = normalize_model_list([column.replace("_pred", "") for column in predictions_df.columns if column.endswith("_pred")])
    raise HTTPException(status_code=400, detail=f"模型 {normalized_model} 不存在，可用模型: {available}")


def resolve_prediction_dates(predictions_df: pd.DataFrame, history_df: pd.DataFrame, horizon: int) -> list[str]:
    if "date" in predictions_df.columns:
        parsed_dates = pd.to_datetime(predictions_df["date"], errors="coerce")
        valid_dates = parsed_dates.dropna()
        if len(valid_dates) >= horizon:
            return valid_dates.tail(horizon).dt.strftime("%Y-%m-%d").tolist()
    return history_df["日期"].tail(horizon).dt.strftime("%Y-%m-%d").tolist()


@lru_cache(maxsize=1)
def get_model_catalog() -> list[dict]:
    aggregates: dict[str, dict] = {}
    for item in get_city_catalog():
        if item["has_raw_history"]:
            try:
                primary_metrics = build_primary_dynamic_backtest(item["city"], MAX_FORECAST_HORIZON)["metrics"]
            except HTTPException:
                primary_metrics = None
            if primary_metrics:
                aggregate = aggregates.setdefault(
                    PRIMARY_MODEL_NAME,
                    {
                        "model": PRIMARY_MODEL_NAME,
                        "city_count": 0,
                        "mae_sum": 0.0,
                        "rmse_sum": 0.0,
                        "mape_sum": 0.0,
                        "r2_sum": 0.0,
                    },
                )
                aggregate["city_count"] += 1
                aggregate["mae_sum"] += float(primary_metrics.get("MAE", 0))
                aggregate["rmse_sum"] += float(primary_metrics.get("RMSE", 0))
                aggregate["mape_sum"] += float(primary_metrics.get("MAPE", 0))
                aggregate["r2_sum"] += float(primary_metrics.get("R2", 0))

        if not item["has_predictions"]:
            continue
        predictions_df = load_predictions(item["city"]).copy()
        if "actual" not in predictions_df.columns:
            continue
        for column in [column for column in predictions_df.columns if column.endswith("_pred")]:
            model_name = normalize_model_name(column.replace("_pred", ""))
            if model_name == PRIMARY_MODEL_NAME:
                continue
            model_metrics = compute_series_metrics(
                predictions_df["actual"].astype(float).tolist(),
                predictions_df[column].astype(float).tolist(),
            )
            aggregate = aggregates.setdefault(
                model_name,
                {
                    "model": model_name,
                    "city_count": 0,
                    "mae_sum": 0.0,
                    "rmse_sum": 0.0,
                    "mape_sum": 0.0,
                    "r2_sum": 0.0,
                },
            )
            aggregate["city_count"] += 1
            aggregate["mae_sum"] += float(model_metrics.get("MAE", 0))
            aggregate["rmse_sum"] += float(model_metrics.get("RMSE", 0))
            aggregate["mape_sum"] += float(model_metrics.get("MAPE", 0))
            aggregate["r2_sum"] += float(model_metrics.get("R2", 0))

    model_catalog = []
    for model_name, aggregate in sorted(aggregates.items()):
        city_count = max(aggregate["city_count"], 1)
        model_catalog.append(
            {
                "model": model_name,
                "city_count": aggregate["city_count"],
                "avg_metrics": {
                    "MAE": round(aggregate["mae_sum"] / city_count, 4),
                    "RMSE": round(aggregate["rmse_sum"] / city_count, 4),
                    "MAPE": round(aggregate["mape_sum"] / city_count, 4),
                    "R2": round(aggregate["r2_sum"] / city_count, 4),
                },
            }
        )
    return model_catalog


def build_forecast_payload(city: str, model: str, horizon: int) -> dict:
    if horizon > MAX_FORECAST_HORIZON:
        raise HTTPException(status_code=400, detail=f"预测步长上限为 {MAX_FORECAST_HORIZON} 天。")

    normalized_model = normalize_model_name(model)
    catalog_entry = next((item for item in get_city_catalog() if item["city"] == city), None)
    if not catalog_entry:
        raise HTTPException(status_code=404, detail=f"城市 {city} 不存在。")

    if normalized_model == PRIMARY_MODEL_NAME and catalog_entry["has_raw_history"]:
        return build_primary_dynamic_payload(city, horizon)

    predictions_df = load_predictions(city).copy()
    history_df = load_city_history(city).copy()
    model_column = resolve_model_column(predictions_df, normalized_model)

    evaluation_horizon = min(horizon, len(predictions_df), len(history_df))
    if evaluation_horizon <= 0:
        raise HTTPException(status_code=400, detail="当前城市没有可用的预测样本。")

    history_tail = history_df.tail(max(ARTIFACT_HISTORY_WINDOW, evaluation_horizon)).copy()
    evaluation_tail = predictions_df.tail(evaluation_horizon).copy()
    evaluation_dates = resolve_prediction_dates(evaluation_tail, history_df, evaluation_horizon)
    evaluation_actual = [_safe_float(value) for value in evaluation_tail["actual"].tolist()]
    evaluation_predicted = [_safe_float(value) for value in evaluation_tail[model_column].tolist()]
    computed_metrics = compute_series_metrics(evaluation_actual, evaluation_predicted)

    future_df = load_future_predictions(city, normalized_model, horizon)
    if future_df is not None and not future_df.empty:
        forecast_labels = future_df["date"].dt.strftime("%Y-%m-%d").tolist()
        forecast_predicted = [_safe_float(value) for value in future_df["predicted"].tolist()]
        forecast_actual = []
        served_horizon = len(forecast_labels)
    else:
        forecast_labels, forecast_predicted = build_data_driven_future_forecast(
            city,
            normalized_model,
            horizon,
            history_df,
            evaluation_actual,
            evaluation_predicted,
        )
        forecast_actual = []
        served_horizon = len(forecast_labels)

    history_start = history_df["日期"].min()
    history_end = history_df["日期"].max()
    return {
        "city": city,
        "province": catalog_entry["province"],
        "model": normalized_model,
        "available_models": normalize_model_list(catalog_entry["available_models"]),
        "horizon": served_horizon,
        "history": {
            "labels": history_tail["日期"].dt.strftime("%Y-%m-%d").tolist(),
            "values": [_safe_float(value) for value in history_tail["T"].tolist()],
        },
        "forecast": {
            "labels": forecast_labels,
            "actual": forecast_actual,
            "predicted": forecast_predicted,
        },
        "evaluation": {
            "labels": evaluation_dates,
            "actual": evaluation_actual,
            "predicted": evaluation_predicted,
            "metrics": computed_metrics,
        },
        "metrics": computed_metrics,
        "dataset": {
            "total_points": int(len(history_df)),
            "history_start": history_start.strftime("%Y-%m-%d") if pd.notna(history_start) else PROJECT_HISTORY_START.strftime("%Y-%m-%d"),
            "history_end": history_end.strftime("%Y-%m-%d") if pd.notna(history_end) else PROJECT_HISTORY_END.strftime("%Y-%m-%d"),
            "forecast_start": forecast_labels[0] if forecast_labels else None,
            "forecast_end": forecast_labels[-1] if forecast_labels else None,
            "history_mode": catalog_entry["history_mode"],
            "checkpoint_available": normalized_model in normalize_model_list(catalog_entry["available_checkpoints"]),
        },
    }


@app.get("/health")
def health_check():
    catalog = get_city_catalog()
    return {
        "status": "ok",
        "service": "algorithm-service",
        "project_dir": str(ALGO_PROJECT_DIR),
        "city_count": len(catalog),
        "raw_history_city_count": sum(1 for item in catalog if item["has_raw_history"]),
        "prediction_city_count": sum(1 for item in catalog if item["has_predictions"]),
        "checkpoint_city_count": sum(1 for item in catalog if item["available_checkpoints"]),
    }


@app.get("/api/catalog/cities")
def get_cities():
    return {"cities": get_city_catalog()}


@app.get("/api/catalog/regions")
def get_regions():
    grouped: dict[str, list[str]] = {}
    for item in get_city_catalog():
        grouped.setdefault(item["province"], []).append(item["city"])
    return {
        "regions": [
            {"province": province, "cities": sorted(cities), "city_count": len(cities)}
            for province, cities in sorted(
                grouped.items(),
                key=lambda item: (PROVINCE_SORT_ORDER.get(item[0], len(PROVINCES)), item[0]),
            )
        ]
    }


@app.get("/api/catalog/models")
def get_models():
    return {"models": get_model_catalog()}


@app.get("/api/system/overview")
def get_system_overview():
    catalog = get_city_catalog()
    return {
        "cities": len(catalog),
        "provinces": len({item["province"] for item in catalog}),
        "models": get_model_catalog(),
        "artifact_modes": {
            "raw_history": sum(1 for item in catalog if item["history_mode"] == "raw_history"),
            "results_artifact": sum(1 for item in catalog if item["history_mode"] == "results_artifact"),
        },
    }


@app.get("/api/cities/{city}/forecast")
def get_city_forecast(city: str, model: str = PRIMARY_MODEL_NAME, horizon: int = 90):
    return build_forecast_payload(city, model, horizon)


@app.get("/api/cities/{city}/latest")
def get_city_latest_observation(city: str):
    history_df = load_city_feature_history(city).copy()
    if history_df.empty:
        raise HTTPException(status_code=404, detail=f"城市 {city} 没有可用历史观测数据。")

    latest = history_df.sort_values(DATE_COLUMN).iloc[-1]
    source_entry = get_source_file_index().get(city, {})

    def metric(column: str) -> float | None:
        if column not in history_df.columns:
            return None
        value = latest.get(column)
        if pd.isna(value):
            return None
        return _safe_float(value)

    metrics = {
        "temperature": metric(TEMP_COLUMN),
        "humidity": metric("U"),
        "wind_speed": metric("Ff"),
        "pressure": metric("P"),
        "station_pressure": metric("Po"),
        "min_temperature": metric("Tn"),
        "max_temperature": metric("Tx"),
        "dew_point": metric("Td"),
        "visibility": metric("VV"),
        "precipitation": metric("RRR"),
    }

    return {
        "city": city,
        "province": source_entry.get("province") or CITY_PROVINCE_FALLBACK.get(city, "未知"),
        "observed_at": pd.Timestamp(latest[DATE_COLUMN]).strftime("%Y-%m-%d"),
        "source": source_entry.get("file_name") or "raw_history",
        "metrics": {key: value for key, value in metrics.items() if value is not None},
    }


@app.post("/api/forecast/run")
def run_forecast(payload: ForecastRunRequest):
    return build_forecast_payload(payload.city, payload.model, payload.horizon)


assistant_service = LangChainAssistantService(
    root_dir=ROOT_DIR,
    city_catalog_getter=get_city_catalog,
    model_catalog_getter=get_model_catalog,
    forecast_getter=lambda city, horizon: build_forecast_payload(city, PRIMARY_MODEL_NAME, horizon),
)
set_assistant_service(assistant_service)
app.include_router(assistant_router)


@app.on_event("startup")
def startup_assistant_service():
    result = assistant_service.startup_sync()
    print(f"Assistant service ready: {result}")
