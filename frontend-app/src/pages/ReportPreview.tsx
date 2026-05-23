import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  ReferenceLine,
} from 'recharts';
import {
  ArrowLeft,
  CalendarDays,
  Download,
  FileText,
  Loader2,
  Printer,
  Thermometer,
  TrendingUp,
} from 'lucide-react';
import { api } from '@/lib/api';
import { downloadTextFile, safeFilename } from '@/lib/download';
import { useTheme } from '@/lib/theme';

function formatNumber(value: number, digits = 1) {
  return Number.isFinite(value) ? value.toFixed(digits) : '-';
}

function formatDate(label: string) {
  if (!label) return '-';
  const [year, month, day] = label.split('-');
  return `${year}年${month}月${day}日`;
}

export default function ReportPreview() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isDark } = useTheme();
  const [reports, setReports] = useState<any[]>([]);
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const list = await api.getReports();
        const nextReports = list.reports || [];
        setReports(nextReports);
        const targetId = searchParams.get('id') || String(nextReports[0]?.id || '');
        if (!targetId) {
          setReport(null);
          setError(null);
          return;
        }
        const detail = await api.getReport(targetId);
        setReport(detail);
        setError(null);
      } catch (err: any) {
        setError(err.message || '报告预览加载失败');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [searchParams]);

  const chartData = useMemo(() => {
    const future = report?.analysis?.comparison_chart?.future || report?.analysis?.comparison_chart?.current || {};
    const labels: string[] = future.labels || [];
    const values: number[] = future.values || [];
    return labels.map((label, index) => ({
      date: label,
      axis: label.slice(0, 7),
      day: label.slice(5),
      value: Number(values[index] ?? 0),
    }));
  }, [report]);

  const stats = useMemo(() => {
    if (!chartData.length) {
      return { start: '-', end: '-', avg: 0, max: 0, min: 0, delta: 0 };
    }
    const values = chartData.map((item) => item.value);
    const avg = values.reduce((sum, item) => sum + item, 0) / values.length;
    return {
      start: chartData[0].date,
      end: chartData[chartData.length - 1].date,
      avg,
      max: Math.max(...values),
      min: Math.min(...values),
      delta: values[values.length - 1] - values[0],
    };
  }, [chartData]);

  const yDomain = useMemo<[number, number]>(() => {
    if (!chartData.length) {
      return [-10, 40];
    }
    const values = chartData.map((item) => item.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const padding = Math.max(1.5, (max - min) * 0.22);
    return [
      Math.floor((min - padding) * 10) / 10,
      Math.ceil((max + padding) * 10) / 10,
    ];
  }, [chartData]);

  const metricItems = [
    { label: '报告编号', value: report?.code || '-', note: report?.created_at || '-' },
    { label: '预测区域', value: report?.region || '-', note: `任务 ${report?.task_code || '-'}` },
    { label: '模型版本', value: report?.model || '-', note: 'MSTF-Informer 优先展示' },
    { label: '预测窗口', value: `${chartData.length || 0} 天`, note: `${formatDate(stats.start)} 至 ${formatDate(stats.end)}` },
  ];

  const exportReport = () => {
    if (!report) return;
    const metrics = Object.entries(report.analysis?.metrics || {})
      .map(([key, value]) => `- ${key.toUpperCase()}：${typeof value === 'number' ? value.toFixed(key === 'r2' ? 4 : 2) : String(value)}${key === 'mape' ? '%' : ''}`)
      .join('\n');
    const series = chartData
      .map((item) => `${formatDate(item.date)}，日平均气温 ${item.value.toFixed(2)}°C`)
      .join('\n');
    const content = [
      `# ${report.code} 预测业务报告`,
      '',
      `- 预测区域：${report.region}`,
      `- 任务编号：${report.task_code || '-'}`,
      `- 模型版本：${report.model}`,
      `- 生成时间：${report.created_at || '-'}`,
      `- 预测窗口：${formatDate(stats.start)} 至 ${formatDate(stats.end)}，共 ${chartData.length} 天`,
      '',
      '## 指标摘要',
      metrics || '暂无指标',
      '',
      '## 报告摘要',
      report.summary || '暂无摘要',
      '',
      '## 趋势数据',
      series || '暂无趋势数据',
    ].join('\n');
    downloadTextFile(`${safeFilename(report.code)}-${safeFilename(report.region)}-preview.md`, content, 'text/markdown;charset=utf-8');
  };

  if (loading) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center gap-4 text-slate-400">
        <Loader2 className="h-10 w-10 animate-spin text-cyan-200" />
        <p>正在生成报告预览视图...</p>
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="glass-panel m-8 flex flex-col items-center justify-center gap-4 p-12 text-center">
        <FileText className="h-12 w-12 text-amber-200" />
        <h1 className="text-2xl font-semibold text-white">暂无可预览报告</h1>
        <p className="text-sm text-slate-400">{error || '请先创建预测任务生成报告。'}</p>
        <button className="btn-primary" onClick={() => navigate('/reports')}>返回报告列表</button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 p-6 text-slate-100 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={() => navigate('/reports')}
            className="mb-4 inline-flex items-center gap-2 text-sm text-slate-400 transition-colors hover:text-cyan-100"
          >
            <ArrowLeft className="h-4 w-4" />
            返回报告列表
          </button>
          <h1 className="text-4xl font-semibold tracking-tight text-white">报告预览</h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">
            本图展示的是未来窗口内逐日“日平均气温”预测值，不是日最高温或日最低温。历史数据截止 2025年12月，预测从 2025年12月27日之后开始。
          </p>
        </div>
        <div className="flex items-center gap-3">
          <select
            className="input min-w-[320px]"
            value={String(report.id)}
            onChange={(event) => setSearchParams({ id: event.target.value })}
          >
            {reports.map((item) => (
              <option key={item.id} value={item.id}>
                {item.code} / {item.region} / {item.model}
              </option>
            ))}
          </select>
          <button className="btn-secondary flex items-center gap-2" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            打印
          </button>
          <button className="btn-primary flex items-center gap-2" onClick={exportReport}>
            <Download className="h-4 w-4" />
            导出
          </button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {metricItems.map((item) => (
          <article key={item.label} className="glass-panel p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">{item.label}</p>
            <strong className="mt-3 block truncate text-2xl font-semibold text-white">{item.value}</strong>
            <span className="mt-2 block text-xs text-slate-500">{item.note}</span>
          </article>
        ))}
      </div>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="glass-panel p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="flex items-center gap-2 text-2xl font-semibold text-white">
                <TrendingUp className="h-5 w-5 text-cyan-200" />
                趋势摘要图
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                指标：未来日平均气温 / 单位：°C / 时间：{formatDate(stats.start)} 至 {formatDate(stats.end)}
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-400">
              <span className="inline-flex items-center gap-2"><i className="h-2 w-2 rounded-full bg-cyan-300" />预测曲线</span>
              <span className="inline-flex items-center gap-2"><i className="h-px w-5 bg-amber-300" />窗口均值</span>
            </div>
          </div>

          <div className="h-[460px] min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 20, right: 24, left: 10, bottom: 54 }}>
                <defs>
                  <linearGradient id="reportPreviewTemp" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#67fff0" stopOpacity={0.48} />
                    <stop offset="100%" stopColor="#67fff0" stopOpacity={0.07} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.14)'} vertical={false} />
                <XAxis
                  dataKey="date"
                  interval={chartData.length > 60 ? 9 : chartData.length > 30 ? 6 : 4}
                  minTickGap={42}
                  stroke={isDark ? 'rgba(255,255,255,0.36)' : '#475569'}
                  tickFormatter={(value) => String(value).replace(/-/g, '/')}
                  tick={{ fill: isDark ? 'rgba(226,232,240,0.74)' : '#334155', fontSize: 11, fontWeight: 700 }}
                  tickLine={false}
                  axisLine={false}
                  angle={-24}
                  textAnchor="end"
                  height={62}
                />
                <YAxis
                  width={74}
                  stroke={isDark ? 'rgba(255,255,255,0.32)' : '#64748b'}
                  tickFormatter={(value) => `${formatNumber(Number(value), 1)}°C`}
                  tick={{ fill: isDark ? 'rgba(226,232,240,0.74)' : '#475569', fontSize: 12, fontWeight: 700 }}
                  tickMargin={10}
                  tickLine={false}
                  axisLine={false}
                  domain={yDomain}
                />
                <Tooltip
                  formatter={(value: any) => [`${Number(value).toFixed(2)}°C`, '日平均气温']}
                  labelFormatter={(label) => formatDate(String(label))}
                  contentStyle={{
                    background: isDark ? '#0b0f18' : 'rgba(255,253,240,0.96)',
                    border: isDark ? '1px solid rgba(255,255,255,0.14)' : '1px solid rgba(15,23,42,0.14)',
                    borderRadius: 8,
                    color: isDark ? '#e2e8f0' : '#172033',
                  }}
                />
                <ReferenceLine
                  y={stats.avg}
                  stroke="#f8d26a"
                  strokeDasharray="6 7"
                  label={{ value: `均值 ${formatNumber(stats.avg)}°C`, fill: '#f8d26a', fontSize: 12 }}
                />
                <Area
                  name="未来日平均气温"
                  type="monotone"
                  dataKey="value"
                  stroke="#67fff0"
                  strokeWidth={5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="url(#reportPreviewTemp)"
                  dot={{ r: 2.5, fill: '#67fff0', stroke: '#06111a', strokeWidth: 1 }}
                  activeDot={{ r: 6, fill: '#67fff0', stroke: '#f8d26a', strokeWidth: 2 }}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <aside className="flex flex-col gap-4">
          {[
            { label: '窗口均值', value: `${formatNumber(stats.avg)}°C`, icon: Thermometer, note: '未来窗口日平均气温均值' },
            { label: '最高日均温', value: `${formatNumber(stats.max)}°C`, icon: TrendingUp, note: '窗口内最高预测日均温' },
            { label: '最低日均温', value: `${formatNumber(stats.min)}°C`, icon: CalendarDays, note: '窗口内最低预测日均温' },
            { label: '首尾变化', value: `${stats.delta >= 0 ? '+' : ''}${formatNumber(stats.delta)}°C`, icon: TrendingUp, note: '窗口起点到终点变化' },
          ].map((item) => (
            <article key={item.label} className="glass-panel p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-cyan-300/20 bg-cyan-300/10 text-cyan-100">
                  <item.icon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs text-slate-500">{item.label}</p>
                  <strong className="text-2xl font-semibold text-white">{item.value}</strong>
                </div>
              </div>
              <p className="mt-3 text-xs leading-5 text-slate-500">{item.note}</p>
            </article>
          ))}
        </aside>
      </section>

      <section className="glass-panel p-6">
        <h2 className="text-xl font-semibold text-white">报告摘要</h2>
        <p className="mt-3 text-sm leading-7 text-slate-400">{report.summary}</p>
        <div className="mt-5 grid gap-3 md:grid-cols-4">
          {Object.entries(report.analysis?.metrics || {}).map(([key, value]) => (
            <div key={key} className="rounded-lg border border-white/10 bg-black/20 p-4">
              <span className="text-xs uppercase tracking-[0.22em] text-slate-500">{key}</span>
              <strong className="mt-2 block text-xl text-white">
                {typeof value === 'number' ? value.toFixed(key === 'r2' ? 4 : 2) : String(value)}
                {key === 'mape' ? '%' : ''}
              </strong>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
