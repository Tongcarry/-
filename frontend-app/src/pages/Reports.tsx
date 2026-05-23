import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Filter,
  FileText,
  Eye,
  Download,
  MoreVertical,
  Calendar,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';
import { copyToClipboard, downloadTextFile, safeFilename } from '@/lib/download';

type ReportFilter = 'all' | 'signed' | 'mstf' | 'recent';

export default function Reports() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [reports, setReports] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<ReportFilter>('all');
  const [openActionId, setOpenActionId] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const loadReports = async () => {
      try {
        setLoading(true);
        const result = await api.getReports();
        setReports(result.reports || []);
        setError(null);
      } catch (err: any) {
        console.error('Failed to load reports:', err);
        setError(err.message || '报告加载失败');
      } finally {
        setLoading(false);
      }
    };
    loadReports();
  }, []);

  const filteredReports = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    const now = Date.now();

    return reports.filter((report) => {
      const haystack = `${report.code} ${report.region} ${report.model} ${report.created_at}`.toLowerCase();
      const matchesKeyword = !keyword || haystack.includes(keyword);
      const createdAt = new Date(report.created_at).getTime();
      const matchesFilter =
        statusFilter === 'all'
        || (statusFilter === 'signed' && (report.status || 'signed') !== 'draft')
        || (statusFilter === 'mstf' && String(report.model || '').toLowerCase().includes('mstf'))
        || (statusFilter === 'recent' && Number.isFinite(createdAt) && now - createdAt <= 24 * 60 * 60 * 1000);

      return matchesKeyword && matchesFilter;
    });
  }, [query, reports, statusFilter]);

  const showNotice = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(null), 1800);
  };

  const exportReportSummary = (report: any) => {
    const content = [
      `# ${report.code}`,
      '',
      `- 预测区域：${report.region}`,
      `- 模型版本：${report.model}`,
      `- 生成日期：${report.created_at}`,
      `- 报告状态：已签发`,
      '',
      '该文件由业务报告中心导出，详细图表请进入报告预览页面查看。',
    ].join('\n');
    downloadTextFile(`${safeFilename(report.code)}-${safeFilename(report.region)}.md`, content, 'text/markdown;charset=utf-8');
  };

  const copyReportCode = async (report: any) => {
    try {
      await copyToClipboard(report.code);
      showNotice(`已复制 ${report.code}`);
    } catch {
      showNotice('复制失败，请检查浏览器权限');
    }
  };

  if (loading) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center gap-4 text-slate/40">
        <Loader2 className="h-12 w-12 animate-spin" />
        <p className="font-serif text-lg italic">正在检索业务报告库与历史记录...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-2">
          <h1 className="text-4xl font-serif font-bold text-slate">业务报告中心</h1>
          <p className="text-slate/50">管理并查阅所有已生成的预测研判报告与技术文档</p>
        </div>
        <button className="btn-primary flex items-center gap-2" onClick={() => navigate('/tasks/new')}>
          <FileText className="h-4 w-4" />
          生成新报告
        </button>
      </div>

      <div className="flex gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate/30" />
          <input
            type="text"
            placeholder="搜索报告编号、区域或模型..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="input w-full pl-11"
          />
        </div>
        <div className="relative">
          <button className="btn-secondary flex items-center gap-2" onClick={() => setFilterOpen((value) => !value)}>
            <Filter className="h-4 w-4" />
            筛选
          </button>
          {filterOpen && (
            <div className="absolute right-0 top-14 z-30 w-44 rounded-lg border border-white/10 bg-[#0b111c]/95 p-2 shadow-2xl backdrop-blur-xl">
              {[
                ['all', '全部报告'],
                ['signed', '已签发'],
                ['mstf', 'MSTF-Informer'],
                ['recent', '近 24 小时'],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    setStatusFilter(value as ReportFilter);
                    setFilterOpen(false);
                  }}
                  className={cn(
                    'w-full rounded-md px-3 py-2 text-left text-sm transition-colors',
                    statusFilter === value ? 'bg-cyan-300/15 text-cyan-100' : 'text-slate-300 hover:bg-white/10'
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {notice && (
        <div className="rounded-lg border border-cyan-300/20 bg-cyan-300/10 px-4 py-2 text-sm font-semibold text-cyan-100">
          {notice}
        </div>
      )}

      {error ? (
        <div className="glass-panel flex flex-col items-center justify-center gap-4 border-red-100 bg-red-50/30 p-12 text-center">
          <AlertCircle className="h-12 w-12 text-red-400" />
          <h3 className="text-xl font-serif font-bold text-slate">报告同步失败</h3>
          <p className="max-w-md text-slate/60">{error}</p>
          <button onClick={() => window.location.reload()} className="btn-primary mt-2">
            重试连接
          </button>
        </div>
      ) : (
        <div className="glass-panel overflow-hidden">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-mist bg-slate/5">
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-widest text-slate/40">报告编号</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-widest text-slate/40">预测区域</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-widest text-slate/40">模型版本</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-widest text-slate/40">生成日期</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-widest text-slate/40">状态</th>
                <th className="px-6 py-4 text-right text-xs font-bold uppercase tracking-widest text-slate/40">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-mist">
              {filteredReports.map((report) => (
                <tr key={report.id} className="group transition-colors hover:bg-slate/5">
                  <td className="px-6 py-5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sandstone/10">
                        <FileText className="h-4 w-4 text-sandstone" />
                      </div>
                      <span className="font-mono font-bold text-slate">{report.code}</span>
                    </div>
                  </td>
                  <td className="px-6 py-5 text-sm font-medium text-slate/70">{report.region}</td>
                  <td className="px-6 py-5 text-sm font-medium text-slate/70">{report.model}</td>
                  <td className="px-6 py-5">
                    <div className="flex items-center gap-2 text-sm text-slate/50">
                      <Calendar className="h-3.5 w-3.5" />
                      {report.created_at}
                    </div>
                  </td>
                  <td className="px-6 py-5">
                    <span className="rounded-full bg-emerald-100 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                      已签发
                    </span>
                  </td>
                  <td className="px-6 py-5 text-right">
                    <div className="flex items-center justify-end gap-2 opacity-100 transition-opacity">
                      <button
                        className="rounded-lg p-2 text-slate/40 transition-all hover:bg-slate/10 hover:text-slate"
                        title="预览"
                        onClick={() => navigate(`/reports/preview?id=${report.id}`)}
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        className="rounded-lg p-2 text-slate/40 transition-all hover:bg-slate/10 hover:text-slate"
                        title="下载"
                        onClick={() => exportReportSummary(report)}
                      >
                        <Download className="h-4 w-4" />
                      </button>
                      <div className="relative">
                        <button
                          className="rounded-lg p-2 text-slate/40 transition-all hover:bg-slate/10 hover:text-slate"
                          title="更多操作"
                          onClick={() => setOpenActionId((value) => (value === report.id ? null : report.id))}
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>
                        {openActionId === report.id && (
                          <div className="absolute right-0 top-10 z-20 w-36 rounded-lg border border-white/10 bg-[#0b111c]/95 p-2 text-left shadow-2xl backdrop-blur-xl">
                            <button className="w-full rounded-md px-3 py-2 text-xs text-slate-300 hover:bg-white/10" onClick={() => copyReportCode(report)}>
                              复制编号
                            </button>
                            <button className="w-full rounded-md px-3 py-2 text-xs text-slate-300 hover:bg-white/10" onClick={() => navigate(`/analysis?task=${report.task_code || ''}`)}>
                              打开分析
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredReports.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-20 text-center font-serif italic text-slate/30">
                    当前没有匹配的业务报告，请调整搜索或筛选条件。
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
