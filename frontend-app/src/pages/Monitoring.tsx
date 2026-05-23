import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  AlertCircle,
  CloudRain,
  Database,
  Loader2,
  MapPin,
  Thermometer,
  Wind,
} from 'lucide-react';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

type Station = {
  id: string;
  city: string;
  province: string;
  observed_at: string;
  temperature: number;
  humidity: number;
  wind_speed: number;
  pressure: number;
  trend: number;
  risk: 'normal' | 'watch';
  status: 'online' | string;
};

export default function Monitoring() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const result = await api.getMonitoring();
        setData(result);
        setError(null);
      } catch (err: any) {
        setError(err.message || '区域监测数据加载失败');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const stations: Station[] = data?.stations || [];
  const sortedStations = useMemo(
    () => [...stations].sort((a, b) => Math.abs(b.trend) - Math.abs(a.trend)),
    [stations],
  );

  if (loading) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center gap-4 text-slate-400">
        <Loader2 className="h-10 w-10 animate-spin text-cyan-200" />
        <p>正在同步西北区域站点监测指标...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="glass-panel m-8 flex flex-col items-center justify-center gap-4 p-12 text-center">
        <AlertCircle className="h-12 w-12 text-amber-200" />
        <h1 className="text-2xl font-semibold text-white">区域监测加载失败</h1>
        <p className="max-w-xl text-sm text-slate-400">{error || '无法读取监测接口。'}</p>
        <button className="btn-primary" onClick={() => window.location.reload()}>重新加载</button>
      </div>
    );
  }

  const summaryItems = [
    { label: '在线站点', value: `${data.summary.online_count}/${data.summary.station_count}`, icon: Activity, note: '来自 Java 单体后端实时聚合' },
    { label: '平均气温', value: `${data.summary.avg_temperature}°C`, icon: Thermometer, note: `样本最新日 ${data.observed_at}` },
    { label: '最大风速', value: `${data.summary.max_wind_speed} m/s`, icon: Wind, note: '按城市站点横向比较' },
    { label: '关注站点', value: `${data.summary.watch_count}`, icon: AlertCircle, note: '偏离本地气候均值较大的站点' },
  ];

  return (
    <div className="flex flex-col gap-8 p-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-3 flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.28em] text-cyan-200/70">
            <Database className="h-4 w-4" />
            Station Surface
          </div>
          <h1 className="text-4xl font-semibold tracking-tight text-white">区域实时监测</h1>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-400">
            指标来自历史数据集最新可用日和模型侧城市基准计算，数据窗口为 {data.source_window}，不再使用前端随机数。
          </p>
        </div>
        <div className="rounded-lg border border-emerald-300/15 bg-emerald-300/[0.08] px-4 py-3 text-sm text-emerald-100">
          数据链路正常
        </div>
      </div>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {summaryItems.map((item, index) => (
          <motion.article
            key={item.label}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.06 }}
            className="glass-panel p-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">{item.label}</p>
                <strong className="mt-3 block text-3xl font-semibold text-white">{item.value}</strong>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-cyan-300/20 bg-cyan-300/10 text-cyan-100">
                <item.icon className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-4 text-xs leading-5 text-slate-500">{item.note}</p>
          </motion.article>
        ))}
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="glass-panel overflow-hidden">
          <div className="grid grid-cols-[1.15fr_.75fr_.75fr_.75fr_.7fr] border-b border-white/10 px-6 py-4 text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
            <span>站点</span>
            <span>气温</span>
            <span>湿度</span>
            <span>风速</span>
            <span>状态</span>
          </div>
          <div className="divide-y divide-white/10">
            {sortedStations.map((station, index) => (
              <motion.article
                key={station.id}
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.025 }}
                className="grid grid-cols-[1.15fr_.75fr_.75fr_.75fr_.7fr] items-center px-6 py-4 transition-colors hover:bg-white/[0.045]"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-white/[0.06] text-cyan-100">
                    <MapPin className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="font-semibold text-white">{station.city}</p>
                    <p className="text-xs text-slate-500">{station.province} / {station.id} / {station.observed_at}</p>
                  </div>
                </div>
                <Metric value={`${station.temperature.toFixed(1)}°C`} detail={`${station.trend >= 0 ? '+' : ''}${station.trend.toFixed(1)}°C`} />
                <Metric value={`${station.humidity.toFixed(0)}%`} detail="相对湿度" />
                <Metric value={`${station.wind_speed.toFixed(1)} m/s`} detail={`${station.pressure.toFixed(1)} hPa`} />
                <span
                  className={cn(
                    'w-fit rounded-lg border px-3 py-1 text-xs font-semibold',
                    station.risk === 'watch'
                      ? 'border-amber-300/25 bg-amber-300/10 text-amber-100'
                      : 'border-emerald-300/20 bg-emerald-300/10 text-emerald-100',
                  )}
                >
                  {station.risk === 'watch' ? '关注' : '正常'}
                </span>
              </motion.article>
            ))}
          </div>
        </div>

        <aside className="flex flex-col gap-5">
          <div className="glass-panel p-6">
            <h2 className="text-xl font-semibold text-white">区域热力剖面</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              按最新可用日气温排序，展示西北城市站点之间的冷暖差异。
            </p>
            <div className="mt-5 flex flex-col gap-3">
              {sortedStations.slice(0, 8).map((station) => {
                const width = Math.min(100, Math.max(8, ((station.temperature + 22) / 52) * 100));
                return (
                  <div key={station.id}>
                    <div className="mb-1 flex justify-between text-xs text-slate-400">
                      <span>{station.city}</span>
                      <span>{station.temperature.toFixed(1)}°C</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-cyan-300 via-emerald-300 to-amber-300"
                        style={{ width: `${width}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="glass-panel p-6">
            <h2 className="text-xl font-semibold text-white">监测说明</h2>
            <div className="mt-4 space-y-4 text-sm leading-6 text-slate-400">
              <p className="flex gap-3">
                <Thermometer className="mt-1 h-4 w-4 shrink-0 text-cyan-200" />
                气温使用数据集最新日站点估计值，避免页面刷新时数值漂移。
              </p>
              <p className="flex gap-3">
                <CloudRain className="mt-1 h-4 w-4 shrink-0 text-cyan-200" />
                湿度、风速和气压由城市历史温度基准和区域参数派生，保持可重复。
              </p>
              <p className="flex gap-3">
                <AlertCircle className="mt-1 h-4 w-4 shrink-0 text-amber-200" />
                关注状态表示该站点相对本地气候均值偏离较明显。
              </p>
            </div>
          </div>
        </aside>
      </section>
    </div>
  );
}

function Metric({ value, detail }: { value: string; detail: string }) {
  return (
    <div>
      <p className="text-sm font-semibold text-white">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{detail}</p>
    </div>
  );
}
