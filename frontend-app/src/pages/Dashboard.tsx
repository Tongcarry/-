import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, type Variants } from 'motion/react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  CloudRain,
  CloudSun,
  Cpu,
  Database,
  FileText,
  MapPin,
  RadioTower,
  Sparkles,
  Thermometer,
  TrendingUp,
  Wind,
  Zap,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { InteractiveBackground } from '@/components/InteractiveBackground';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';

const metrics = [
  { label: '高风险格点', value: '18', delta: '+3', icon: AlertTriangle, tone: 'text-amber-200' },
  { label: '预测精度', value: '94.2%', delta: '+2.1%', icon: TrendingUp, tone: 'text-emerald-200' },
  { label: '平均延迟', value: '12.4ms', delta: '-4.8ms', icon: Zap, tone: 'text-cyan-200' },
  { label: '站点在线', value: '99.1%', delta: '稳定', icon: RadioTower, tone: 'text-sky-200' },
];

const missionRows = [
  { label: '下一预测窗口', value: '2026-04-17 18:00', icon: Activity },
  { label: '重点区域', value: '甘肃东部 / 陕西北部', icon: MapPin },
  { label: '推理队列', value: '4 个任务等待校验', icon: Cpu },
];

const agentPipeline = [
  { name: '资料摄取', status: '同步中', progress: 82, icon: Database, detail: 'ERA5、地面站、雷达回波' },
  { name: 'MSTF推理', status: '运行中', progress: 68, icon: Cpu, detail: '多尺度时空特征融合' },
  { name: '专家研判', status: '排队', progress: 44, icon: Sparkles, detail: '异常因子解释与建议生成' },
];

const artifacts = [
  { type: '风险图谱', title: '西北区域降水异常场', time: '2分钟前', icon: MapPin },
  { type: '模型产物', title: '未来72小时温度偏差矩阵', time: '8分钟前', icon: BarChart3 },
  { type: '研判报告', title: '丝路沿线冷空气过程简报', time: '18分钟前', icon: FileText },
];

const forecastData = [
  { name: '04/17', temp: 12, rain: 22 },
  { name: '04/18', temp: 15, rain: 31 },
  { name: '04/19', temp: 17, rain: 46 },
  { name: '04/20', temp: 14, rain: 58 },
  { name: '04/21', temp: 11, rain: 38 },
  { name: '04/22', temp: 16, rain: 29 },
  { name: '04/23', temp: 19, rain: 34 },
];

const silkRoadNodes = [
  {
    province: '新疆',
    city: '乌鲁木齐',
    x: 126,
    y: 360,
    labelX: 56,
    labelY: 220,
    climate: '干旱指数下降 12%',
    signal: '冷涡影响减弱',
    value: '-4.2℃',
  },
  {
    province: '青海',
    city: '西宁',
    x: 430,
    y: 300,
    labelX: 350,
    labelY: 150,
    climate: '积雪深度偏高',
    signal: '夜间降温显著',
    value: '2.8℃',
  },
  {
    province: '甘肃',
    city: '兰州',
    x: 710,
    y: 255,
    labelX: 626,
    labelY: 105,
    climate: '河西风速抬升',
    signal: '沙尘风险关注',
    value: '8.6℃',
  },
  {
    province: '宁夏',
    city: '银川',
    x: 1000,
    y: 305,
    labelX: 918,
    labelY: 160,
    climate: '湿度回升 9%',
    signal: '短时降水触发',
    value: '6.4℃',
  },
  {
    province: '陕西',
    city: '西安',
    x: 1300,
    y: 360,
    labelX: 1160,
    labelY: 218,
    climate: '秦岭北麓增湿',
    signal: '对流概率升高',
    value: '14.1℃',
  },
];

const provinces = [
  { name: '新疆', province: '新疆', city: '乌鲁木齐', x: '126px', y: '180px', value: '-4.2℃', desc: '干旱指数下降 12%' },
  { name: '青海', province: '青海', city: '西宁', x: '430px', y: '150px', value: '2.8℃', desc: '积雪深度偏高' },
  { name: '甘肃', province: '甘肃', city: '兰州', x: '710px', y: '127px', value: '8.6℃', desc: '河西风速抬升' },
  { name: '宁夏', province: '宁夏', city: '银川', x: '1000px', y: '152px', value: '6.4℃', desc: '湿度回升 9%' },
  { name: '陕西', province: '陕西', city: '西安', x: '1300px', y: '180px', value: '14.1℃', desc: '秦岭北麓增湿' },
];

const riverPaths = {
  primary: 'M -90 382 C 146 232, 330 494, 526 326 S 790 112, 958 286 S 1190 508, 1530 246',
  upper: 'M -100 292 C 156 438, 350 116, 542 248 S 806 456, 970 218 S 1180 42, 1536 282',
  lower: 'M -92 430 C 166 238, 370 548, 562 390 S 820 214, 994 366 S 1214 538, 1518 342',
  veil:
    'M -150 374 C 120 262, 292 496, 512 350 C 672 244, 802 126, 954 280 C 1128 456, 1234 552, 1588 292 L 1588 412 C 1278 620, 1104 522, 938 360 C 790 218, 684 292, 536 438 C 326 636, 92 448, -150 462 Z',
  sand:
    'M -150 404 C 124 326, 330 468, 526 360 C 686 272, 798 214, 958 314 C 1128 420, 1250 480, 1588 330 L 1588 392 C 1286 532, 1106 456, 960 370 C 802 278, 700 330, 536 424 C 344 536, 112 424, -150 444 Z',
  glint:
    'M -120 384 C 130 316, 322 460, 516 338 S 792 150, 958 286 S 1198 474, 1560 292',
};

const silkThreads = [
  { d: 'M -130 382 C 124 318, 330 462, 520 338 S 792 154, 958 286 S 1196 456, 1556 286', width: 7.2, delay: 0.62 },
  { d: 'M -128 414 C 138 350, 346 506, 544 394 S 812 220, 984 350 S 1212 498, 1544 322', width: 4.8, delay: 0.78 },
  { d: 'M -120 356 C 128 300, 330 432, 510 328 S 784 168, 958 288 S 1196 436, 1548 280', width: 2.4, delay: 0.7 },
  { d: 'M -110 408 C 146 350, 346 488, 536 386 S 800 236, 980 336 S 1208 492, 1540 326', width: 1.6, delay: 0.9 },
  { d: 'M -130 430 C 104 372, 330 548, 552 418 S 816 246, 982 378 S 1208 526, 1548 348', width: 1.1, delay: 1.1 },
  { d: 'M -140 318 C 132 402, 330 184, 540 258 S 792 446, 972 224 S 1184 74, 1550 286', width: 1.2, delay: 1.25 },
];

const riverParticles = Array.from({ length: 420 }, (_, index) => {
  const t = index / 419;
  const x = -48 + t * 1536;
  const lift = Math.sin(t * Math.PI * 3.6) * 78 + Math.sin(t * Math.PI * 8.4) * 24;
  const band = Math.sin(t * Math.PI * 12 + index * 0.37) * 42;
  const scatter = ((index * 37) % 86) - 43;

  return {
    x,
    y: 382 - lift * 0.56 + band + scatter * 0.52,
    r: 0.65 + ((index * 13) % 18) / 12,
    opacity: 0.1 + ((index * 19) % 48) / 100,
  };
});

const revealContainer: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.1, delayChildren: 0.08 },
  },
};

const revealItem: Variants = {
  hidden: { opacity: 0, y: 34, scale: 0.98 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.65, ease: 'easeOut' },
  },
};

const formatDate = (label: string) => label?.slice(5) || label;

export default function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        const result = await api.getDashboard();
        setData(result);
        setError(null);
      } catch (err: any) {
        console.error('Failed to load dashboard data:', err);
        setError(err.message || '数据加载失败');
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  const chartData = useMemo(() => {
    if (!data?.main_chart) return [];
    const actual = data.main_chart.actual;
    const forecast = data.main_chart.forecast;
    const labels = Array.from(new Set([...actual.labels, ...forecast.labels])).sort() as string[];
    return labels.map((label) => {
      const actualIndex = actual.labels.indexOf(label);
      const forecastIndex = forecast.labels.indexOf(label);
      return {
        time: formatDate(label),
        fullTime: label,
        actual: actualIndex >= 0 ? actual.values[actualIndex] : null,
        forecast: forecastIndex >= 0 ? forecast.values[forecastIndex] : null,
      };
    });
  }, [data]);

  if (error && !data) {
    return (
      <div className="glass-panel flex flex-col items-center justify-center gap-4 border-red-100 bg-red-50/40 p-12 text-center">
        <AlertTriangle className="h-12 w-12 text-red-400" />
        <h3 className="text-xl font-black text-slate">数据同步中断</h3>
        <p className="max-w-md text-slate/60">{error}</p>
        <button onClick={() => window.location.reload()} className="btn-primary mt-2">重试连接</button>
      </div>
    );
  }

  const metrics = [
    { label: 'MAE 平均绝对误差', value: '0.14', detail: '当前任务指标', icon: TrendingUp },
    { label: 'RMSE 均方根误差', value: '0.19', detail: '波动率评估', icon: BarChart3 },
    { label: 'R² 拟合优度', value: '0.997', detail: '高度相关', icon: CheckCircle2 },
    { label: 'MAPE 平均百分比误差', value: '1.6%', detail: '符合业务要求', icon: Activity },
  ];

  return (
    <div className="flex flex-col gap-8">
      <section className="dashboard-hero relative min-h-[580px] overflow-hidden border border-white/10 bg-[#101923] px-8 py-8 text-white shadow-[0_32px_90px_rgba(17,25,35,.28)]">
        <div className="dashboard-hero-gradient absolute inset-0 bg-[radial-gradient(circle_at_24%_12%,rgba(217,164,65,.22),transparent_34%),radial-gradient(circle_at_88%_28%,rgba(0,140,128,.18),transparent_30%),linear-gradient(145deg,#101923,#1e3146_50%,#111a24)]" />
        <div className="dashboard-hero-grid absolute inset-0 opacity-35 bg-[linear-gradient(rgba(255,255,255,.08)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.06)_1px,transparent_1px)] bg-[size:54px_54px]" />
        <div className="dashboard-hero-glow absolute -left-24 top-40 h-72 w-[115%] rotate-[-6deg] bg-gradient-to-r from-transparent via-ochre/18 to-transparent blur-2xl" />

        <div className="relative z-10 grid grid-cols-1 gap-7 xl:grid-cols-[1.35fr_.65fr]">
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
            className="flex min-h-[510px] flex-col justify-between"
          >
            <div>
              <div className="mb-5 inline-flex items-center gap-3 border border-ochre/30 bg-ochre/10 px-4 py-2 text-xs font-black uppercase tracking-[0.28em] text-ochre">
                <Zap className="h-4 w-4" />
                MSTF-Informer Command Flow
              </div>
              <h1 className="max-w-4xl font-serif text-6xl font-black leading-[1.05] text-white md:text-7xl">
                气候预测业务平台
              </h1>
              <p className="mt-5 max-w-3xl text-lg leading-relaxed text-white/62">
                2005-02 至 2025-12 多变量长序列监测，预测窗口从 2025-12-27 开始，最长 90 天。
              </p>
            </div>

            <div className="dashboard-flow-panel relative mt-8 h-[255px] overflow-hidden border border-white/10 bg-white/[0.04]">
              <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1200 280" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="riverGold" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="rgba(217,164,65,0)" />
                    <stop offset="45%" stopColor="rgba(217,164,65,.92)" />
                    <stop offset="100%" stopColor="rgba(0,140,128,.72)" />
                  </linearGradient>
                  <filter id="riverGlow">
                    <feGaussianBlur stdDeviation="8" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>
                <path d="M -80 190 C 150 70, 270 235, 430 138 S 675 40, 825 132 S 1010 260, 1280 105" stroke="url(#riverGold)" strokeWidth="18" fill="none" filter="url(#riverGlow)" strokeLinecap="round" />
                <path d="M -80 210 C 140 116, 290 250, 438 168 S 680 84, 828 156 S 1040 250, 1280 140" stroke="rgba(255,255,255,.22)" strokeWidth="2" fill="none" strokeDasharray="8 14" />
              </svg>

              {provinces.map((item, index) => (
                <motion.div
                  key={item.name}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.2 + index * 0.08 }}
                  className="absolute z-10 -translate-x-1/2 -translate-y-1/2"
                  style={{ left: item.x, top: item.y }}
                >
                  <div className="h-4 w-4 rounded-full border-2 border-white bg-ochre shadow-[0_0_0_10px_rgba(217,164,65,.18),0_0_36px_rgba(217,164,65,.8)]" />
                  <div className="dashboard-node-card mt-3 min-w-32 border border-white/10 bg-[#101923]/80 p-3 backdrop-blur-md">
                    <p className="text-xs font-black text-ochre">{item.province}</p>
                    <p className="font-serif text-lg font-black text-white">{item.city}</p>
                    <p className="text-sm font-bold text-white/80">{item.value}</p>
                    <p className="text-[11px] text-white/45">{item.desc}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>

          <div className="grid grid-cols-1 gap-4">
            {metrics.map((metric, index) => (
              <motion.div
                key={metric.label}
                initial={{ opacity: 0, x: 26 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.1 + index * 0.08 }}
                className="border border-white/10 bg-white/[0.07] p-5 backdrop-blur-xl"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-black uppercase tracking-[0.25em] text-white/42">{metric.label}</p>
                  <metric.icon className="h-5 w-5 text-ochre" />
                </div>
                <p className="mt-4 font-serif text-4xl font-black text-white">{metric.value}</p>
                <p className="mt-2 text-sm text-emerald-200">{metric.detail}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-8 xl:grid-cols-[1.45fr_.55fr]">
        <div className="glass-panel bg-white/90 p-7">
          <div className="mb-6 flex items-start justify-between gap-4">
            <div>
              <h2 className="text-3xl font-black text-slate">气候预测主趋势图</h2>
              <p className="mt-2 text-sm text-slate/50">历史观测与模型预测连续展示，横轴为月份-日期，预测从 2025-12-27 开始。</p>
            </div>
            <div className="flex items-center gap-4 text-xs font-bold text-slate/55">
              <span className="flex items-center gap-2"><i className="h-3 w-3 rounded-full bg-slate" />历史观测</span>
              <span className="flex items-center gap-2"><i className="h-3 w-3 rounded-full bg-sandstone" />模型预测</span>
            </div>
          </div>
          <div className="h-[390px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="actualFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#253443" stopOpacity={0.22} />
                    <stop offset="100%" stopColor="#253443" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="forecastFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#a85a2e" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="#a85a2e" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 6" stroke="rgba(37,52,67,.13)" vertical={false} />
                <XAxis dataKey="time" minTickGap={26} tick={{ fill: '#64748b', fontSize: 12 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fill: '#64748b', fontSize: 12 }} tickLine={false} axisLine={false} unit="°C" />
                <Tooltip
                  contentStyle={{
                    border: '1px solid rgba(37,52,67,.12)',
                    background: 'rgba(255,253,248,.96)',
                    borderRadius: 0,
                    boxShadow: '0 18px 45px rgba(37,52,67,.12)',
                  }}
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.fullTime || ''}
                />
                <Area type="monotone" dataKey="actual" name="历史观测均温" stroke="#253443" strokeWidth={3} fill="url(#actualFill)" connectNulls dot={false} />
                <Area type="monotone" dataKey="forecast" name="MSTF预测均温" stroke="#a85a2e" strokeWidth={3} fill="url(#forecastFill)" connectNulls dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="flex flex-col gap-5">
          <div className="glass-panel bg-[#101923] p-6 text-white">
            <div className="mb-5 flex items-center justify-between">
              <h3 className="text-xl font-black text-white">智能研判建议</h3>
              <Sparkles className="h-5 w-5 text-ochre" />
            </div>
            <p className="text-sm leading-relaxed text-white/68">
              {data?.insights?.[1]?.content || '正在根据当前气候场生成业务建议。'}
            </p>
          </div>

          <div className="glass-panel p-6">
            <h3 className="mb-5 flex items-center gap-2 text-xl font-black text-slate">
              <AlertTriangle className="h-5 w-5 text-sandstone" />
              区域风险提醒
            </h3>
            <div className="flex flex-col gap-3">
              {(data?.alerts || [
                { title: '预测窗口', content: '2025-12-27 至未来 90 天' },
                { title: '模型状态', content: loading ? '正在同步真实任务结果' : 'MSTF-Informer 已就绪' },
              ]).map((item: any, index: number) => (
                <div key={index} className="border border-slate/10 bg-slate/[0.035] p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="font-bold text-slate">{item.title}</p>
                    <ArrowUpRight className="h-4 w-4 text-sandstone" />
                  </div>
                  <p className="text-sm text-slate/55">{item.content}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {agentPipeline.map((item, index) => (
          <motion.div
            key={item.name}
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: index * 0.08 }}
            className="glass-panel p-6"
          >
            <div className="mb-5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center bg-dunhuang text-white">
                  <item.icon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate">{item.name}</h3>
                  <p className="text-xs text-slate/45">{item.detail}</p>
                </div>
              </div>
              <span className="font-mono text-sm font-black text-sandstone">{item.progress}%</span>
            </div>
            <div className="h-2 overflow-hidden bg-slate/8">
              <motion.div
                initial={{ width: 0 }}
                whileInView={{ width: `${item.progress}%` }}
                viewport={{ once: true }}
                transition={{ duration: 0.8, delay: 0.12 }}
                className="h-full bg-gradient-to-r from-dunhuang to-ochre"
              />
            </div>
          </motion.div>
        ))}
      </section>

      <section className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {[
          { type: '模型产物', title: '未来 90 天温度预测矩阵', icon: CloudSun },
          { type: '业务报告', title: '最新预测任务结果已同步', icon: FileText },
          { type: '站点状态', title: '西北城市网格持续在线', icon: RadioTower },
        ].map((item) => (
          <div key={item.title} className="glass-panel flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.22em] text-slate/38">{item.type}</p>
              <h3 className="mt-2 text-lg font-black text-slate">{item.title}</h3>
            </div>
            <item.icon className="h-8 w-8 text-sandstone" />
          </div>
        ))}
      </section>
    </div>
  );
}
