import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  TrendingUp, 
  AlertTriangle, 
  Loader2, 
  Activity, 
  Info,
  Lightbulb,
  Target,
  FileCheck
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';
import StatCard from '@/components/StatCard';

export default function Insights() {
  const [searchParams] = useSearchParams();
  const taskCode = searchParams.get('task');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        const result = await api.getAnalysis(taskCode || undefined);
        setData(result);
        setError(null);
      } catch (err: any) {
        console.error('Failed to load insight data:', err);
        setError(err.message || '研判数据加载失败');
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
        <p className="font-serif italic text-lg">正在同步算法结果并生成深度研判视图...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="glass-panel p-12 flex flex-col items-center justify-center text-center gap-4 border-red-100 bg-red-50/30">
        <AlertTriangle className="w-12 h-12 text-red-400" />
        <h3 className="text-xl font-serif font-bold text-slate">未找到关联任务</h3>
        <p className="text-slate/60 max-w-md">{error || '深度研判需要基于一个已完成的预测任务。请先在任务管理中创建一个任务。'}</p>
        <button onClick={() => window.location.reload()} className="btn-primary mt-2">刷新重试</button>
      </div>
    );
  }

  const metrics = {
    MAE: data.metrics.MAE ?? data.metrics.mae,
    RMSE: data.metrics.RMSE ?? data.metrics.rmse,
    R2: data.metrics.R2 ?? data.metrics.r2,
    MAPE: data.metrics.MAPE ?? data.metrics.mape,
  };

  return (
    <div className="flex flex-col gap-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-2">
          <h1 className="text-4xl font-serif font-bold text-slate">深度业务研判</h1>
          <p className="text-slate/50">
            基于任务 <span className="font-mono font-bold text-slate">{data.task.code}</span> 的多维特征解释与业务含义提取
          </p>
        </div>
      </div>

      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard 
          label="MAE (平均绝对误差)" 
          value={metrics.MAE} 
          trend="当前任务指标" 
          trendType="neutral" 
        />
        <StatCard 
          label="RMSE (均方根误差)" 
          value={metrics.RMSE} 
          trend="波动率评估" 
          trendType="neutral" 
        />
        <StatCard 
          label="R² (拟合优度)" 
          value={metrics.R2} 
          trend="高度相关" 
          trendType="up" 
        />
        <StatCard 
          label="MAPE (平均百分比误差)" 
          value={metrics.MAPE} 
          suffix="%" 
          trend="符合业务要求" 
          trendType="up" 
        />
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
        <div className="xl:col-span-2 flex flex-col gap-8">
          <section className="glass-panel p-8 flex flex-col gap-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-sandstone/10 flex items-center justify-center border border-sandstone/20">
                  <Target className="text-sandstone w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-2xl font-serif font-bold text-slate">变量影响度分析</h3>
                  <p className="text-sm text-slate/50">聚焦本次预测窗口中贡献度最高的驱动变量</p>
                </div>
              </div>
            </div>
            
            <div className="flex flex-col gap-4">
              {data.influences.map((item: any, i: number) => (
                <div key={i} className="flex flex-col gap-2 p-6 rounded-2xl bg-slate/5 border border-slate/5 hover:border-sandstone/20 transition-all group">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate group-hover:text-sandstone transition-colors">{item.title}</span>
                  </div>
                  <p className="text-sm text-slate/60 leading-relaxed">{item.content}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="glass-panel p-8 flex flex-col gap-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-slate/10 flex items-center justify-center border border-slate/20">
                <Lightbulb className="text-slate w-6 h-6" />
              </div>
              <div>
                <h3 className="text-2xl font-serif font-bold text-slate">核心研判结论</h3>
                <p className="text-sm text-slate/50">适合直接复述或写入汇报场景的专业建议</p>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4">
              {data.findings.map((item: any, i: number) => (
                <div key={i} className="p-6 rounded-2xl bg-sandstone/5 border border-sandstone/10 flex gap-6">
                  <div className="w-12 h-12 rounded-xl bg-cyan-300/10 border border-cyan-300/20 flex items-center justify-center shadow-sm shrink-0">
                    <span className="font-serif font-bold text-cyan-100 text-xl">{i + 1}</span>
                  </div>
                  <div className="flex flex-col gap-2">
                    <h4 className="font-bold text-slate text-lg">{item.title}</h4>
                    <p className="text-slate/60 leading-relaxed">{item.content}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="flex flex-col gap-8">
          <section className="glass-panel p-8 flex flex-col gap-6">
            <div className="flex items-center gap-3 mb-2">
              <Activity className="w-5 h-5 text-sandstone" />
              <h3 className="font-serif font-bold text-slate text-xl">任务执行快照</h3>
            </div>
            <div className="flex flex-col gap-6">
              <div className="flex flex-col gap-1 border-b border-mist pb-4">
                <span className="text-xs uppercase tracking-widest text-slate/40 font-bold">任务创建时间</span>
                <span className="font-medium text-slate">{data.task.created_at}</span>
              </div>
              <div className="flex flex-col gap-1 border-b border-mist pb-4">
                <span className="text-xs uppercase tracking-widest text-slate/40 font-bold">模型版本与步长</span>
                <span className="font-medium text-slate">{data.task.model} / {data.task.horizon_days}天</span>
                <span className="text-xs text-slate/40 italic">实际运行耗时: {data.task.duration_seconds}s</span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs uppercase tracking-widest text-slate/40 font-bold">关联报告状态</span>
                <div className="flex items-center gap-2 mt-1">
                  <FileCheck className="w-4 h-4 text-emerald-500" />
                  <span className="font-medium text-slate">{data.task.report_code || '已生成待预览'}</span>
                </div>
              </div>
            </div>
          </section>

          <div className="p-8 rounded-[32px] bg-slate text-white flex flex-col gap-6 relative overflow-hidden shadow-2xl">
            <Activity className="absolute -top-10 -right-10 w-40 h-40 text-white/5 rotate-12" />
            <h3 className="text-xl font-serif font-bold relative z-10">Agent 研判提要</h3>
            <p className="text-white/60 text-sm leading-loose italic relative z-10">
              "本页围绕误差、趋势和变量贡献度，形成了面向汇报场景的研判摘要。重点关注模型对极端值的捕捉能力与当前季节性趋势的拟合程度。"
            </p>
            <div className="pt-4 border-t border-white/10 flex items-center justify-between relative z-10">
              <span className="text-[10px] uppercase tracking-widest font-bold text-white/40">Northwest Insights</span>
              <div className="w-2 h-2 rounded-full bg-sandstone animate-pulse" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
