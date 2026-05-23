import React, { useEffect, useState } from 'react';
import { 
  History, 
  Search, 
  Filter, 
  Eye, 
  BarChart3, 
  Clock,
  CheckCircle2,
  Loader2,
  AlertCircle,
  ChevronRight
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';
import { useNavigate } from 'react-router-dom';

export default function TaskList() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [tasks, setTasks] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadTasks = async () => {
      try {
        setLoading(true);
        const result = await api.getTasks();
        setTasks(result);
        setError(null);
      } catch (err: any) {
        console.error('Failed to load tasks:', err);
        setError(err.message || '任务列表加载失败');
      } finally {
        setLoading(false);
      }
    };
    loadTasks();
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] gap-4 text-slate/40">
        <Loader2 className="w-12 h-12 animate-spin" />
        <p className="font-serif italic text-lg">正在调取历史任务推演记录...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-4xl font-serif font-bold text-slate flex items-center gap-3">
            <History className="w-10 h-10 text-sandstone" />
            预测任务历史
          </h1>
          <p className="text-slate/50">管理、追踪并回溯所有已提交的算法推演任务</p>
        </div>
        <button 
          onClick={() => navigate('/tasks/new')}
          className="btn-primary flex items-center gap-2"
        >
          新建预测任务
        </button>
      </div>

      <div className="flex gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate/30" />
          <input 
            type="text" 
            placeholder="搜索任务编号、区域或模型..." 
            className="input pl-11 w-full"
          />
        </div>
        <button className="btn-secondary flex items-center gap-2">
          <Filter className="w-4 h-4" />
          筛选
        </button>
      </div>

      {error ? (
        <div className="glass-panel p-12 flex flex-col items-center justify-center text-center gap-4 border-red-100 bg-red-50/30">
          <AlertCircle className="w-12 h-12 text-red-400" />
          <h3 className="text-xl font-serif font-bold text-slate">数据同步失败</h3>
          <p className="text-slate/60 max-w-md">{error}</p>
          <button onClick={() => window.location.reload()} className="btn-primary mt-2">重试连接</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {tasks.map((task) => (
            <div 
              key={task.code} 
              className="glass-panel p-6 hover:border-sandstone/30 transition-all group cursor-pointer"
              onClick={() => navigate(`/analysis?task=${task.code}`)}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-6">
                  <div className="w-12 h-12 rounded-2xl bg-slate/5 flex items-center justify-center border border-slate/5 group-hover:bg-sandstone/10 group-hover:border-sandstone/20 transition-all">
                    <BarChart3 className="w-6 h-6 text-slate/40 group-hover:text-sandstone transition-all" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-bold text-slate text-lg">{task.code}</span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold uppercase tracking-widest border border-emerald-100">
                        已完成
                      </span>
                    </div>
                    <p className="text-sm text-slate/50">
                      区域: <span className="font-bold text-slate/70">{task.region}</span> · 
                      模型: <span className="font-bold text-slate/70">{task.model}</span> · 
                      步长: <span className="font-bold text-slate/70">{task.horizon_days}天</span>
                    </p>
                  </div>
                </div>
                
                <div className="flex items-center gap-12">
                  <div className="hidden md:flex flex-col items-end gap-1">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate/40 uppercase tracking-widest">
                      <Clock className="w-3 h-3" />
                      创建时间
                    </div>
                    <span className="text-sm font-medium text-slate/60">{task.created_at}</span>
                  </div>
                  
                  <div className="flex items-center gap-2 text-slate/20 group-hover:text-sandstone transition-all">
                    <span className="text-xs font-bold uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-all">查看分析</span>
                    <ChevronRight className="w-5 h-5" />
                  </div>
                </div>
              </div>
            </div>
          ))}
          
          {tasks.length === 0 && (
            <div className="glass-panel p-20 flex flex-col items-center justify-center text-slate/30 gap-4 border-dashed">
              <History className="w-12 h-12 opacity-20" />
              <p className="font-serif italic text-lg">当前尚无任务记录，请先提交预测任务。</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
