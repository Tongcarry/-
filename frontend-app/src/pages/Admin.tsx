import React, { useEffect, useState } from 'react';
import { 
  Settings, 
  Users, 
  Database, 
  Cpu, 
  CheckCircle2, 
  AlertCircle, 
  Loader2,
  Server,
  Globe,
  RefreshCw,
  LogOut,
  User
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';

export default function Admin() {
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [statusRes, usersRes] = await Promise.all([
        api.getSystemStatus(),
        api.getAdminUsers()
      ]);
      setStatus(statusRes);
      setUsers(usersRes.users);
      setError(null);
    } catch (err: any) {
      console.error('Failed to load admin data:', err);
      setError(err.message || '系统管理数据加载失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] gap-4 text-slate/40">
        <Loader2 className="w-12 h-12 animate-spin" />
        <p className="font-serif italic text-lg">正在巡检平台运行状态与资源分布...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="glass-panel p-12 flex flex-col items-center justify-center text-center gap-4 border-red-100 bg-red-50/30">
        <AlertCircle className="w-12 h-12 text-red-400" />
        <h3 className="text-xl font-serif font-bold text-slate">巡检中断</h3>
        <p className="text-slate/60 max-w-md">{error}</p>
        <button onClick={fetchData} className="btn-primary mt-2">重新尝试</button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-2">
          <h1 className="text-4xl font-serif font-bold text-slate flex items-center gap-3">
            <Settings className="w-8 h-8 text-sandstone" />
            系统管理与监控
          </h1>
          <p className="text-slate/50">平台运行状态、核心服务连接及用户权限清单</p>
        </div>
        <button onClick={fetchData} className="btn-secondary flex items-center gap-2">
          <RefreshCw className="w-4 h-4" />
          刷新状态
        </button>
      </div>

      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-6">
        {[
          { label: "业务后端", value: status.backend.status, note: `端口 ${status.backend.port}`, icon: Server },
          { label: "算法服务", value: status.algorithm.status, note: `城市 ${status.algorithm.city_count || 0}`, icon: Cpu },
          { label: "任务总数", value: status.database.task_count, note: status.database.name, icon: Database },
          { label: "报告总数", value: status.database.report_count, note: `用户 ${status.database.user_count}`, icon: Globe },
          { label: "原始历史接入", value: status.overview.artifact_modes.raw_history, note: "直接读取原始文件", icon: CheckCircle2 },
          { label: "结果回退接入", value: status.overview.artifact_modes.results_artifact, note: "使用 results 产物回退", icon: CheckCircle2 },
        ].map((item, i) => (
          <div key={i} className="stat-card">
            <div className="flex items-center gap-3 mb-2">
              <item.icon className="w-4 h-4 text-sandstone" />
              <span className="stat-label">{item.label}</span>
            </div>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="stat-value">{item.value}</span>
            </div>
            <div className="text-[10px] font-bold text-slate/30 uppercase tracking-widest mt-2">{item.note}</div>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        <section className="glass-panel p-8 flex flex-col gap-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-slate/10 flex items-center justify-center border border-slate/20">
              <Users className="text-slate w-6 h-6" />
            </div>
            <div>
              <h3 className="text-2xl font-serif font-bold text-slate">用户与角色</h3>
              <p className="text-sm text-slate/50">当前已注册用户及其对应的业务权限等级</p>
            </div>
          </div>
          <div className="overflow-x-auto rounded-2xl border border-mist bg-white/30">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate/5">
                  <th className="px-6 py-4 text-xs font-bold text-slate/40 uppercase tracking-widest">ID</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate/40 uppercase tracking-widest">用户名</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate/40 uppercase tracking-widest">姓名</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate/40 uppercase tracking-widest">角色</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate/40 uppercase tracking-widest text-right">状态</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-mist">
                {users.map((user) => (
                  <tr key={user.id} className="hover:bg-slate/5 transition-colors group">
                    <td className="px-6 py-4 text-sm font-mono text-slate/60">{user.id}</td>
                    <td className="px-6 py-4 text-sm font-bold text-slate">{user.username}</td>
                    <td className="px-6 py-4 text-sm text-slate/60">{user.display_name}</td>
                    <td className="px-6 py-4">
                      <div className="flex flex-wrap gap-2">
                        {user.roles.split(',').map((role: string, i: number) => (
                          <span key={i} className="px-2 py-0.5 rounded-full bg-sandstone/10 text-sandstone text-[10px] font-bold uppercase tracking-widest border border-sandstone/10">
                            {role.trim()}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <span className={cn(
                        "inline-flex items-center gap-1.5 text-xs font-bold",
                        user.status === 'ACTIVE' ? "text-emerald-500" : "text-rose-500"
                      )}>
                        <div className={cn("w-1.5 h-1.5 rounded-full", user.status === 'ACTIVE' ? "bg-emerald-500" : "bg-rose-500")} />
                        {user.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="glass-panel p-8 flex flex-col gap-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-sandstone/10 flex items-center justify-center border border-sandstone/20">
              <Cpu className="text-sandstone w-6 h-6" />
            </div>
            <div>
              <h3 className="text-2xl font-serif font-bold text-slate">模型覆盖汇总</h3>
              <p className="text-sm text-slate/50">来自算法服务 (algorithm-service) 的核心模型性能均值</p>
            </div>
          </div>
          <div className="overflow-x-auto rounded-2xl border border-mist bg-white/30">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate/5">
                  <th className="px-6 py-4 text-xs font-bold text-slate/40 uppercase tracking-widest">模型</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate/40 uppercase tracking-widest">覆盖城市</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate/40 uppercase tracking-widest">MAE</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate/40 uppercase tracking-widest">RMSE</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate/40 uppercase tracking-widest text-right">MAPE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-mist">
                {status.overview.models.map((item: any, i: number) => (
                  <tr key={i} className="hover:bg-slate/5 transition-colors">
                    <td className="px-6 py-4 text-sm font-bold text-slate">{item.model}</td>
                    <td className="px-6 py-4 text-sm text-slate/60">{item.city_count}</td>
                    <td className="px-6 py-4 text-sm font-mono text-slate/60">{item.avg_metrics.MAE}</td>
                    <td className="px-6 py-4 text-sm font-mono text-slate/60">{item.avg_metrics.RMSE}</td>
                    <td className="px-6 py-4 text-sm font-mono text-slate/60 text-right">{item.avg_metrics.MAPE}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
