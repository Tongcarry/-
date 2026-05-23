import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Legend,
  ReferenceLine
} from 'recharts';
import { 
  Download, 
  Share2, 
  FileCheck, 
  TrendingUp, 
  TrendingDown,
  AlertTriangle,
  Loader2
} from 'lucide-react';
import StatCard from '@/components/StatCard';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';
import { copyToClipboard, downloadTextFile, safeFilename } from '@/lib/download';
import { useTheme } from '@/lib/theme';

export default function Analysis() {
  const [searchParams] = useSearchParams();
  const { isDark } = useTheme();
  const taskCode = searchParams.get('task');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        const result = await api.getAnalysis(taskCode || undefined);
        setData(result);
        setError(null);
      } catch (err: any) {
        console.error('Failed to load analysis data:', err);
        setError(err.message || '分析数据加载失败');
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [taskCode]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] gap-4 text-slate/40">
        <Loader2 className="w-12 h-12 animate-spin" />
        <p className="font-serif italic text-lg">正在调取任务结果并生成对比视图...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="glass-panel p-12 flex flex-col items-center justify-center text-center gap-4 border-red-100 bg-red-50/30">
        <AlertTriangle className="w-12 h-12 text-red-400" />
        <h3 className="text-xl font-serif font-bold text-slate">未找到任务结果</h3>
        <p className="text-slate/60 max-w-md">{error || '请先在任务管理中创建一个预测任务。'}</p>
        <button 
          onClick={() => window.location.reload()}
          className="btn-primary mt-2"
        >
          重新尝试
        </button>
      </div>
    );
  }

  // Transform chart data
  const chartData: any[] = [];
  const { actual, current, baseline } = data.comparison_chart;
  
  actual.labels.forEach((label: string, i: number) => {
    chartData.push({
      time: label.slice(5),
      date: label,
      actual: actual.values[i],
      forecast: current.values[i] ?? null,
      baseline: baseline.values[i],
    });
  });

  const showNotice = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(null), 1800);
  };

  const exportAnalysis = () => {
    const rows = [
      'date,actual,current_model,baseline_model',
      ...chartData.map((item) => [
        item.date,
        Number(item.actual ?? 0).toFixed(4),
        Number(item.forecast ?? 0).toFixed(4),
        Number(item.baseline ?? 0).toFixed(4),
      ].join(',')),
    ];
    const summary = [
      `# ${data.task.code} 预测结果分析`,
      '',
      `区域：${data.task.province}${data.task.region}`,
      `模型：${data.task.model}`,
      `MAE：${data.metrics.mae.toFixed(4)}`,
      `RMSE：${data.metrics.rmse.toFixed(4)}`,
      `R2：${data.metrics.r2.toFixed(4)}`,
      `MAPE：${data.metrics.mape.toFixed(4)}%`,
      '',
      '## 曲线数据 CSV',
      '```csv',
      rows.join('\n'),
      '```',
    ].join('\n');
    downloadTextFile(`${safeFilename(data.task.code)}-analysis.md`, summary, 'text/markdown;charset=utf-8');
  };

  const shareAnalysis = async () => {
    try {
      await copyToClipboard(window.location.href);
      showNotice('分析链接已复制');
    } catch {
      showNotice('复制失败，请检查浏览器权限');
    }
  };

  return (
    <div className="flex flex-col gap-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-2">
          <h1 className="text-4xl font-serif font-bold text-slate">预测结果分析</h1>
          <p className="text-slate/50">
            任务编号: <span className="font-mono font-bold text-slate">{data.task.code}</span> · 
            区域: {data.task.province}{data.task.region} · 
            模型: {data.task.model}
          </p>
        </div>
        <div className="flex gap-3">
          <button className="btn-secondary flex items-center gap-2" onClick={shareAnalysis}>
            <Share2 className="w-4 h-4" />
            分享结果
          </button>
          <button className="btn-primary flex items-center gap-2" onClick={exportAnalysis}>
            <Download className="w-4 h-4" />
            导出报告
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-lg border border-cyan-300/20 bg-cyan-300/10 px-4 py-2 text-sm font-semibold text-cyan-100">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="MAE (平均绝对误差)" value={data.metrics.mae.toFixed(2)} trend="当前任务指标" trendType="neutral" />
        <StatCard label="RMSE (均方根误差)" value={data.metrics.rmse.toFixed(2)} trend="波动率评估" trendType="neutral" />
        <StatCard label="R² (拟合优度)" value={data.metrics.r2.toFixed(4)} trend={data.metrics.r2 > 0.9 ? "高度相关" : "中度相关"} trendType="up" />
        <StatCard label="MAPE (平均百分比误差)" value={data.metrics.mape.toFixed(1)} suffix="%" trend="符合业务要求" trendType="up" />
      </div>

      <section className="glass-panel p-8 flex flex-col gap-8">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-2xl font-serif font-bold text-slate">多维拟合曲线对比</h3>
            <p className="text-sm text-slate/50">真实观测值、当前模型预测值与基准模型对比</p>
          </div>
        </div>

        <div className="h-[450px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="4 6" vertical={false} stroke={isDark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.14)'} />
              <XAxis 
                dataKey="time" 
                axisLine={false} 
                tickLine={false} 
                tick={{ fill: isDark ? 'rgba(226,232,240,0.76)' : '#334155', fontSize: 12, fontWeight: 700 }}
                dy={10}
              />
              <YAxis 
                axisLine={false} 
                tickLine={false} 
                tick={{ fill: isDark ? 'rgba(226,232,240,0.76)' : '#475569', fontSize: 12, fontWeight: 700 }}
                dx={-10}
              />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: isDark ? 'rgba(8, 13, 22, 0.94)' : 'rgba(255,253,240,0.96)',
                  borderRadius: '12px',
                  border: isDark ? '1px solid rgba(255,255,255,0.16)' : '1px solid rgba(15,23,42,0.14)',
                  boxShadow: isDark ? '0 16px 40px rgba(0,0,0,0.35)' : '0 16px 40px rgba(80,55,25,0.16)',
                  color: isDark ? '#e5edf5' : '#172033',
                  backdropFilter: 'blur(10px)',
                }}
              />
              <Legend 
                verticalAlign="top" 
                align="right" 
                iconType="circle"
                wrapperStyle={{ paddingBottom: '20px', color: isDark ? '#e2e8f0' : '#334155' }}
              />
              <Line 
                name="真实观测" 
                type="monotone" 
                dataKey="actual" 
                stroke="#7dd3fc" 
                strokeWidth={3} 
                dot={{ r: 3, fill: '#7dd3fc' }} 
                activeDot={{ r: 6 }}
              />
              <Line 
                name="当前模型" 
                type="monotone" 
                dataKey="forecast" 
                stroke="#f59e42" 
                strokeWidth={3} 
                dot={{ r: 3, fill: '#f59e42' }} 
              />
              <Line 
                name="基准模型" 
                type="monotone" 
                dataKey="baseline" 
                stroke="#94A3B8" 
                strokeWidth={2} 
                strokeDasharray="5 5" 
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 glass-panel p-8">
          <h3 className="text-xl font-serif font-bold text-slate mb-6 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-emerald-600" />
            关键变量贡献度 (Feature Importance)
          </h3>
          <div className="flex flex-col gap-6">
            {data.influences.map((item: any, i: number) => (
              <div key={i} className="flex flex-col gap-2">
                <div className="flex justify-between text-sm font-bold text-slate">
                  <span>{item.name}</span>
                  <span>{(item.score * 100).toFixed(0)}%</span>
                </div>
                <div className="h-2 w-full bg-mist rounded-full overflow-hidden">
                  <div className={cn("h-full rounded-full bg-slate")} style={{ width: `${item.score * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-panel p-8 flex flex-col gap-6">
          <h3 className="text-xl font-serif font-bold text-slate flex items-center gap-2">
            <FileCheck className="w-5 h-5 text-sandstone" />
            研判结论摘要
          </h3>
          <div className="flex flex-col gap-4">
            {data.findings.map((finding: any, i: number) => (
              <div key={i} className={cn(
                "p-4 rounded-2xl border",
                i === 0 ? "bg-emerald-50 border-emerald-100" : "bg-amber-50 border-amber-100"
              )}>
                <div className={cn(
                  "flex items-center gap-2 font-bold text-sm mb-1",
                  i === 0 ? "text-emerald-700" : "text-amber-700"
                )}>
                  {i === 0 ? <TrendingUp className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                  {finding.title}
                </div>
                <p className={cn(
                  "text-xs leading-relaxed",
                  i === 0 ? "text-emerald-800/70" : "text-amber-800/70"
                )}>
                  {finding.content}
                </p>
              </div>
            ))}
          </div>
          <button className="mt-auto btn-primary w-full">查看深度研判报告</button>
        </div>
      </div>
    </div>
  );
}

