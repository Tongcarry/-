import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Plus, 
  Settings2, 
  Database, 
  Globe, 
  Calendar, 
  Cpu, 
  Zap,
  CheckCircle2,
  Info,
  Loader2,
  AlertCircle
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';

export default function Tasks() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [config, setConfig] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    data_source_id: 0,
    region_id: 0,
    model_id: 0,
    start_period: '',
    end_period: '',
    horizon_days: 30,
    variable_ids: [] as number[],
    priority: '标准'
  });

  useEffect(() => {
    const loadConfig = async () => {
      try {
        setLoading(true);
        const result = await api.getTaskBuilder();
        setConfig(result);
        setFormData({
          data_source_id: result.defaults.data_source_id,
          region_id: result.defaults.region_id,
          model_id: result.defaults.model_id,
          start_period: result.defaults.start_period,
          end_period: result.defaults.end_period,
          horizon_days: result.defaults.horizon_days,
          variable_ids: result.defaults.variable_ids,
          priority: result.defaults.priority
        });
        setError(null);
      } catch (err: any) {
        console.error('Failed to load task builder config:', err);
        setError(err.message || '加载配置失败');
      } finally {
        setLoading(false);
      }
    };
    loadConfig();
  }, []);

  const toggleVar = (id: number) => {
    setFormData(prev => ({
      ...prev,
      variable_ids: prev.variable_ids.includes(id) 
        ? prev.variable_ids.filter(v => v !== id) 
        : [...prev.variable_ids, id]
    }));
  };

  const handleSubmit = async () => {
    try {
      setSubmitting(true);
      const result = await api.createTask(formData);
      // 后端返回结构: { task: { code: "TASK-xxx" }, report: {...} }
      const taskCode = result.task?.code;
      console.log('Task created:', result, 'Task code:', taskCode);
      if (taskCode) {
        navigate(`/analysis?task=${taskCode}`);
      } else {
        throw new Error('未获取到任务代码');
      }
    } catch (err: any) {
      console.error('Failed to create task:', err);
      alert(err.message || '任务创建失败，请检查算法服务状态。');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] gap-4 text-slate/40">
        <Loader2 className="w-12 h-12 animate-spin" />
        <p className="font-serif italic text-lg">正在同步区域数据集与模型权重配置...</p>
      </div>
    );
  }

  if (error || !config) {
    return (
      <div className="glass-panel p-12 flex flex-col items-center justify-center text-center gap-4 border-red-100 bg-red-50/30">
        <AlertCircle className="w-12 h-12 text-red-400" />
        <h3 className="text-xl font-serif font-bold text-slate">配置同步失败</h3>
        <p className="text-slate/60 max-w-md">{error || '无法从业务后端获取任务配置模板。'}</p>
        <button 
          onClick={() => window.location.reload()}
          className="btn-primary mt-2"
        >
          重试连接
        </button>
      </div>
    );
  }

  const selectedRegion = config.regions.find((r: any) => r.id === Number(formData.region_id));
  const selectedModel = config.models.find((m: any) => m.id === Number(formData.model_id));
  const runtimeSamples = (config.recent_tasks || [])
    .filter((task: any) => !selectedModel || task.model === selectedModel.name)
    .map((task: any) => Number(task.duration_seconds))
    .filter((value: number) => Number.isFinite(value) && value >= 0);
  const actualRuntimeSeconds = runtimeSamples.length
    ? runtimeSamples.reduce((sum: number, value: number) => sum + value, 0) / runtimeSamples.length
    : null;

  return (
    <div className="flex flex-col gap-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex flex-col gap-2">
        <h1 className="text-4xl font-serif font-bold text-slate">新建预测任务</h1>
        <p className="text-slate/50">配置数据源、区域范围及模型参数，启动高精度时间序列推演</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        {/* Form Section */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          <div className="glass-panel p-8 flex flex-col gap-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="flex flex-col gap-2">
                <label className="text-xs font-bold uppercase tracking-widest text-slate/40 flex items-center gap-2">
                  <Database className="w-3 h-3" />
                  数据源
                </label>
                <select 
                  className="input"
                  value={formData.data_source_id}
                  onChange={(e) => setFormData(prev => ({ ...prev, data_source_id: Number(e.target.value) }))}
                >
                  {config.sources.map((s: any) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-xs font-bold uppercase tracking-widest text-slate/40 flex items-center gap-2">
                  <Globe className="w-3 h-3" />
                  区域范围
                </label>
                <select 
                  className="input"
                  value={formData.region_id}
                  onChange={(e) => setFormData(prev => ({ ...prev, region_id: Number(e.target.value) }))}
                >
                  {config.regions.map((r: any) => (
                    <option key={r.id} value={r.id}>{r.province}{r.name}</option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-xs font-bold uppercase tracking-widest text-slate/40 flex items-center gap-2">
                  <Calendar className="w-3 h-3" />
                  起始周期 (月度)
                </label>
                <input 
                  type="month" 
                  className="input" 
                  value={formData.start_period}
                  onChange={(e) => setFormData(prev => ({ ...prev, start_period: e.target.value }))}
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-xs font-bold uppercase tracking-widest text-slate/40 flex items-center gap-2">
                  <Cpu className="w-3 h-3" />
                  模型版本
                </label>
                <select 
                  className="input"
                  value={formData.model_id}
                  onChange={(e) => setFormData(prev => ({ ...prev, model_id: Number(e.target.value) }))}
                >
                  {config.models.map((m: any) => (
                    <option key={m.id} value={m.id}>{m.name} {m.is_active ? '(活跃)' : ''}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-widest text-slate/40 flex items-center gap-2">
                  <Zap className="w-3 h-3" />
                  预测步长 (Horizon)
                </label>
                <span className="text-sm font-serif font-bold text-sandstone">{formData.horizon_days} 天</span>
              </div>
              <input 
                type="range" 
                min="1" 
                max="90" 
                step="1" 
                value={formData.horizon_days}
                onChange={(e) => setFormData(prev => ({ ...prev, horizon_days: Number(e.target.value) }))}
                className="range-input" 
              />
              <div className="flex justify-between text-[10px] font-bold text-slate/30 uppercase tracking-tighter">
                <span>短期 (1天)</span>
                <span>中期 (30天)</span>
                <span>长期 (90天)</span>
              </div>
            </div>

            <div className="flex flex-col gap-4">
              <label className="text-xs font-bold uppercase tracking-widest text-slate/40">输入变量选择</label>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {config.variables.map((v: any) => (
                  <button
                    key={v.id}
                    onClick={() => toggleVar(v.id)}
                    className={cn(
                      "p-4 rounded-2xl border transition-all text-left group",
                      formData.variable_ids.includes(v.id) 
                        ? "bg-cyan-300/12 border-cyan-300/35 text-white shadow-lg shadow-cyan-950/20" 
                        : "bg-white/[0.055] border-white/10 text-slate-100 hover:border-cyan-300/30 hover:bg-white/[0.08]"
                    )}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-bold">{v.name}</span>
                      {formData.variable_ids.includes(v.id) && <CheckCircle2 className="w-4 h-4" />}
                    </div>
                    <p className={cn(
                      "text-[10px] uppercase tracking-wider font-medium",
                      formData.variable_ids.includes(v.id) ? "text-cyan-100/70" : "text-slate-300"
                    )}>
                      {v.category} · 重要度 {v.importance_score}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-mist flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs text-slate/40 italic">
                <Info className="w-4 h-4" />
                历史实际耗时: {actualRuntimeSeconds == null ? '暂无同模型记录' : `约 ${actualRuntimeSeconds.toFixed(1)} 秒`}
              </div>
              <div className="flex gap-4">
                <button 
                  className="btn-secondary"
                  onClick={() => window.location.reload()}
                >
                  恢复默认
                </button>
                <button 
                  className="btn-primary flex items-center gap-2 disabled:opacity-50"
                  onClick={handleSubmit}
                  disabled={submitting}
                >
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  {submitting ? '算法正在推演中...' : '提交预测任务'}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Sidebar Info */}
        <div className="flex flex-col gap-6">
          <div className="glass-panel p-6 bg-sandstone text-white border-none shadow-xl shadow-sandstone/20">
            <h3 className="text-xl font-serif font-bold mb-4 flex items-center gap-2">
              <Settings2 className="w-5 h-5" />
              任务摘要
            </h3>
            <div className="flex flex-col gap-4">
              {[
                { label: '区域', value: selectedRegion ? `${selectedRegion.province}${selectedRegion.name}` : '-' },
                { label: '模型', value: selectedModel?.name || '-' },
                { label: '步长', value: `${formData.horizon_days} 天` },
                { label: '变量', value: `${formData.variable_ids.length} 项` },
              ].map((item, i) => (
                <div key={i} className="flex items-center justify-between py-2 border-b border-white/10 last:border-none">
                  <span className="text-xs uppercase tracking-widest text-white/50 font-bold">{item.label}</span>
                  <span className="text-sm font-bold">{item.value}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="glass-panel p-6 flex flex-col gap-4">
            <h3 className="text-lg font-serif font-bold text-slate">最近任务记录</h3>
            <div className="flex flex-col gap-3">
              {config.recent_tasks.slice(0, 5).map((task: any, i: number) => (
                <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-slate/5">
                  <div className="flex flex-col">
                    <span className="text-xs font-mono font-bold text-slate">{task.code}</span>
                    <span className="text-[10px] text-slate/40">{task.region} · {task.created_at}</span>
                  </div>
                  <span className={cn(
                    "text-[10px] font-bold px-2 py-1 rounded-full uppercase tracking-wider",
                    task.status === '已完成' ? "bg-emerald-100 text-emerald-700" : "bg-blue-100 text-blue-700 animate-pulse"
                  )}>
                    {task.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
