import { useEffect, useState } from 'react';
import { AnimatePresence, motion, type Variants } from 'motion/react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  CloudRain,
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
import { useTheme } from '@/lib/theme';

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

function GoldenRiverBackground({ active }: { active: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-x-[-12vw] top-[190px] z-0 h-[560px] overflow-hidden md:top-[210px]">
      <svg
        viewBox="0 0 1440 560"
        className="absolute inset-0 h-full w-full"
        role="img"
        aria-label="丝绸之路流金曲河背景与五省气候节点"
      >
        <defs>
          <filter id="silkRiverGlow" x="-18%" y="-55%" width="136%" height="210%">
            <feGaussianBlur stdDeviation="14" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="silkFeather" x="-12%" y="-52%" width="124%" height="204%">
            <feGaussianBlur stdDeviation="14" result="soft" />
            <feColorMatrix
              in="soft"
              type="matrix"
              values="1 0 0 0 0  0 0.84 0 0 0  0 0 0.34 0 0  0 0 0 0.66 0"
            />
          </filter>
          <filter id="sandGlow" x="-260%" y="-260%" width="620%" height="620%">
            <feGaussianBlur stdDeviation="2.1" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="nodeGlow" x="-120%" y="-120%" width="340%" height="340%">
            <feGaussianBlur stdDeviation="5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <linearGradient id="riverGold" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#8b5d09" stopOpacity="0.2" />
            <stop offset="16%" stopColor="#f8d26a" stopOpacity="0.98" />
            <stop offset="38%" stopColor="#fff6be" stopOpacity="1" />
            <stop offset="58%" stopColor="#f2b83a" stopOpacity="0.78" />
            <stop offset="76%" stopColor="#43d7c5" stopOpacity="0.46" />
            <stop offset="88%" stopColor="#f8d26a" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#8b5d09" stopOpacity="0.25" />
          </linearGradient>
          <linearGradient id="silkBody" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#f8d26a" stopOpacity="0" />
            <stop offset="18%" stopColor="#b47b12" stopOpacity="0.18" />
            <stop offset="38%" stopColor="#ffe9a2" stopOpacity="0.54" />
            <stop offset="56%" stopColor="#f1bd41" stopOpacity="0.36" />
            <stop offset="74%" stopColor="#36d6c8" stopOpacity="0.2" />
            <stop offset="90%" stopColor="#d19a20" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#f8d26a" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="silkSand" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#f8d26a" stopOpacity="0" />
            <stop offset="22%" stopColor="#f8d26a" stopOpacity="0.28" />
            <stop offset="46%" stopColor="#fff4bf" stopOpacity="0.72" />
            <stop offset="66%" stopColor="#e0a42a" stopOpacity="0.36" />
            <stop offset="100%" stopColor="#f8d26a" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="silkVerticalFade" x1="0" y1="130" x2="0" y2="530" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="black" />
            <stop offset="25%" stopColor="white" />
            <stop offset="62%" stopColor="white" />
            <stop offset="100%" stopColor="black" />
          </linearGradient>
          <linearGradient id="riverRibbon" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#f8d26a" stopOpacity="0" />
            <stop offset="24%" stopColor="#f8d26a" stopOpacity="0.22" />
            <stop offset="52%" stopColor="#fff0ad" stopOpacity="0.46" />
            <stop offset="78%" stopColor="#d9941a" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#f8d26a" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="silkNodeFill" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fff9d8" />
            <stop offset="52%" stopColor="#f8d26a" />
            <stop offset="100%" stopColor="#a56c08" />
          </radialGradient>
        </defs>

        <mask id="silkReveal" maskUnits="userSpaceOnUse">
          <motion.rect
            x="-160"
            y="-30"
            height="640"
            fill="white"
            initial={{ width: 0 }}
            animate={active ? { width: 1760 } : { width: 0 }}
            transition={{ duration: 1.45, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
          />
        </mask>
        <mask id="silkSoftMask" maskUnits="userSpaceOnUse">
          <rect x="-180" y="90" width="1800" height="470" fill="url(#silkVerticalFade)" />
        </mask>

        <g mask="url(#silkReveal)">
          <motion.path
            d={riverPaths.primary}
            fill="none"
            stroke="url(#silkBody)"
            strokeWidth="74"
            strokeLinecap="butt"
            strokeLinejoin="round"
            filter="url(#silkFeather)"
            style={{ mixBlendMode: 'screen' }}
            initial={{ opacity: 0, x: -42 }}
            animate={active ? { opacity: [0.12, 0.36, 0.18], x: 0 } : { opacity: 0, x: -42 }}
            transition={{ duration: 5.2, repeat: active ? Infinity : 0, ease: 'easeInOut' }}
          />
          <motion.path
            d={riverPaths.lower}
            fill="none"
            stroke="url(#silkSand)"
            strokeWidth="46"
            strokeLinecap="butt"
            strokeLinejoin="round"
            filter="url(#silkFeather)"
            style={{ mixBlendMode: 'screen' }}
            initial={{ opacity: 0, x: -62 }}
            animate={active ? { opacity: [0.08, 0.34, 0.14], x: 0 } : { opacity: 0, x: -62 }}
            transition={{ duration: 4.8, repeat: active ? Infinity : 0, ease: 'easeInOut', delay: 0.24 }}
          />
          <motion.path
            d={riverPaths.upper}
            fill="none"
            stroke="url(#silkBody)"
            strokeWidth="32"
            strokeLinecap="butt"
            strokeLinejoin="round"
            filter="url(#silkFeather)"
            style={{ mixBlendMode: 'screen' }}
            initial={{ opacity: 0, x: -38 }}
            animate={active ? { opacity: [0.06, 0.22, 0.1], x: 0 } : { opacity: 0, x: -38 }}
            transition={{ duration: 5.6, repeat: active ? Infinity : 0, ease: 'easeInOut', delay: 0.34 }}
          />

          {riverParticles.map((dot, index) => (
            <motion.circle
              key={`river-dot-${index}`}
              cx={dot.x}
              cy={dot.y}
              r={dot.r}
              fill={index % 9 === 0 ? '#fff3ba' : '#f8d26a'}
              filter={index % 7 === 0 ? 'url(#sandGlow)' : undefined}
              initial={{ opacity: 0, x: -10, y: 10 }}
              animate={
                active
                  ? { opacity: [0, dot.opacity, dot.opacity * 0.24], x: [-10, 16, 34], y: [10, -8, 2] }
                  : { opacity: 0, x: -10, y: 10 }
              }
              transition={{
                duration: 3.2 + (index % 7) * 0.22,
                delay: 0.36 + (index % 42) * 0.014,
                repeat: active ? Infinity : 0,
                repeatDelay: 0.45,
                ease: 'easeInOut',
              }}
            />
          ))}

          {silkThreads.map((thread, index) => (
            <motion.path
              key={`silk-thread-${index}`}
              d={thread.d}
              fill="none"
              stroke={index === 3 ? 'rgba(248,210,106,0.34)' : 'url(#riverGold)'}
              strokeWidth={thread.width}
              strokeLinecap="butt"
              strokeLinejoin="round"
              strokeDasharray="120 260"
              filter="url(#silkRiverGlow)"
              initial={{ opacity: 0, pathLength: 0 }}
              animate={
                active
                  ? { opacity: [0.18, 0.64, 0.22], pathLength: 1, strokeDashoffset: [260, -260] }
                  : { opacity: 0, pathLength: 0 }
              }
              transition={{
                duration: 4.6 + index * 0.5,
                delay: thread.delay,
                repeat: active ? Infinity : 0,
                ease: 'easeInOut',
              }}
            />
          ))}

          <motion.path
            d={riverPaths.glint}
            fill="none"
            stroke="#fff6c8"
            strokeWidth="2"
            strokeLinecap="butt"
            strokeDasharray="70 320"
            filter="url(#silkRiverGlow)"
            initial={{ opacity: 0 }}
            animate={active ? { opacity: 0.82, strokeDashoffset: [360, -360] } : { opacity: 0 }}
            transition={{ duration: 4.2, repeat: active ? Infinity : 0, ease: 'linear', delay: 1.05 }}
          />
        </g>

        {silkRoadNodes.map((node, index) => {
          return (
            <g key={node.province}>
              <motion.line
                x1={node.x}
                y1={node.y}
                x2={node.labelX + 92}
                y2={node.labelY + 78}
                stroke="#f8d26a"
                strokeWidth="1"
                strokeDasharray="5 9"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={active ? { pathLength: 1, opacity: 0.14 } : { pathLength: 0, opacity: 0 }}
                transition={{ duration: 0.65, delay: 1.05 + index * 0.14 }}
              />
              <motion.circle
                cx={node.x}
                cy={node.y}
                r="24"
                fill="#f8d26a"
                filter="url(#nodeGlow)"
                initial={{ scale: 0.2, opacity: 0 }}
                animate={active ? { scale: [0.85, 1.35, 0.85], opacity: [0.1, 0.34, 0.1] } : { scale: 0.2, opacity: 0 }}
                transition={{ duration: 2.6, repeat: active ? Infinity : 0, delay: 0.9 + index * 0.18 }}
              />
              <motion.circle
                cx={node.x}
                cy={node.y}
                r="8"
                fill="url(#silkNodeFill)"
                filter="url(#nodeGlow)"
                initial={{ scale: 0 }}
                animate={active ? { scale: 1 } : { scale: 0 }}
                transition={{ duration: 0.45, delay: 0.95 + index * 0.14, ease: 'backOut' }}
              />
              <motion.foreignObject
                x={node.labelX}
                y={node.labelY}
                width="230"
                height="122"
                initial={{ opacity: 0, y: 16 }}
                animate={active ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
                transition={{ duration: 0.65, delay: 1.18 + index * 0.13 }}
              >
                <div className="dashboard-flow-node-label h-full p-2 text-left [text-shadow:0_2px_20px_rgba(0,0,0,0.95)]">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="size-1.5 rounded-full bg-amber-200 shadow-[0_0_14px_rgba(248,210,106,0.95)]" />
                        <span className="text-lg font-semibold leading-none text-white">{node.province}</span>
                      </div>
                      <div className="mt-1 pl-3.5 text-[10px] uppercase tracking-[0.18em] text-amber-100/75">{node.city}</div>
                    </div>
                    <div className="font-mono text-base text-amber-100">{node.value}</div>
                  </div>
                  <div className="mt-3 pl-3.5 text-sm leading-5 text-slate-200">{node.climate}</div>
                  <div className="mt-1 pl-3.5 text-xs text-cyan-100/80">{node.signal}</div>
                </div>
              </motion.foreignObject>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function DashboardFlow() {
  const [isBooting, setIsBooting] = useState(true);
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [analysisData, setAnalysisData] = useState<any>(null);
  const [dataError, setDataError] = useState<string | null>(null);
  const { isDark } = useTheme('dark');

  useEffect(() => {
    const timer = window.setTimeout(() => setIsBooting(false), 1600);
    Promise.all([api.getDashboard(), api.getAnalysis()])
      .then(([dashboard, analysis]) => {
        setDashboardData(dashboard);
        setAnalysisData(analysis);
        setDataError(null);
      })
      .catch((error) => {
        console.error('Failed to load dashboard flow data:', error);
        setDataError(error?.message || '实时业务数据加载失败');
      });
    return () => window.clearTimeout(timer);
  }, []);

  const activeTask = analysisData?.task;
  const forecastSeries = analysisData?.comparison_chart?.future ?? analysisData?.comparison_chart?.current ?? {};
  const forecastLabels: string[] = forecastSeries.labels ?? [];
  const forecastValues: number[] = forecastSeries.values ?? [];
  const liveForecastData = forecastLabels.length
    ? forecastLabels.slice(0, Math.min(90, forecastLabels.length)).map((label, index) => ({
        name: String(label).slice(5),
        temp: Number(forecastValues[index] ?? 0),
      }))
    : forecastData.map(({ name, temp }) => ({ name, temp }));

  const metricCards = analysisData
    ? [
        { label: 'MAE 平均绝对误差', value: Number(analysisData.metrics?.mae ?? 0).toFixed(2), delta: '越低越好', icon: TrendingUp, tone: 'text-emerald-200' },
        { label: 'RMSE 均方根误差', value: Number(analysisData.metrics?.rmse ?? 0).toFixed(2), delta: '波动误差', icon: BarChart3, tone: 'text-cyan-200' },
        { label: 'R² 拟合优度', value: Number(analysisData.metrics?.r2 ?? 0).toFixed(3), delta: '越高越好', icon: RadioTower, tone: 'text-sky-200' },
        { label: 'MAPE 平均百分比误差', value: `${Number(analysisData.metrics?.mape ?? 0).toFixed(1)}%`, delta: '业务精度', icon: Zap, tone: 'text-amber-200' },
      ]
    : metrics;

  const missionCards = activeTask
    ? [
        {
          label: '预测时间窗口',
          value: `${forecastLabels[0] ?? '2025-12-27'} 至 ${forecastLabels[forecastLabels.length - 1] ?? '2026-03-26'}`,
          icon: Activity,
        },
        {
          label: '重点区域',
          value: `${activeTask.province ?? ''}${activeTask.region ?? activeTask.city ?? ''}`,
          icon: MapPin,
        },
        {
          label: '最新任务',
          value: `${activeTask.code ?? '-'} / ${activeTask.model ?? 'MSTF-Informer'}`,
          icon: Cpu,
        },
      ]
    : missionRows;

  const dashboardTitle = dashboardData?.header?.title ?? '气候预测业务平台';
  const dashboardSubtitle = dashboardData?.header?.subtitle
    ?? '基于 2005-02 至 2025-12 历史样本，展示 MSTF-Informer 未来 90 天预测结果。';

  return (
    <div
      className={cn(
        "dashboard-flow-page relative min-h-full overflow-hidden p-6 transition-colors duration-500",
        isDark ? "bg-[#07090f] text-slate-100" : "bg-background text-foreground"
      )}
    >
      <InteractiveBackground isDark={isDark} />
      <div className="dashboard-flow-grid-overlay pointer-events-none absolute inset-0 opacity-25 [background-image:linear-gradient(rgba(67,215,197,0.16)_1px,transparent_1px),linear-gradient(90deg,rgba(248,210,106,0.10)_1px,transparent_1px)] [background-size:44px_44px]" />
      <div className="dashboard-flow-tint-overlay pointer-events-none absolute inset-0 bg-[linear-gradient(135deg,rgba(67,215,197,0.10),transparent_34%,rgba(248,210,106,0.08)_72%,transparent)]" />

      <AnimatePresence>
        {isBooting && (
          <motion.div
            className={cn(
              "fixed inset-0 z-[100] flex items-center justify-center",
              isDark ? "bg-[#07090f]" : "bg-background"
            )}
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, filter: 'blur(12px)' }}
            transition={{ duration: 0.45 }}
          >
            <div className="w-[360px] max-w-[80vw]">
              <div className="mb-5 flex items-center justify-center">
                <motion.div
                  className="flex size-14 items-center justify-center rounded-lg border border-cyan-300/30 bg-cyan-300/10 text-cyan-100"
                  animate={{ boxShadow: ['0 0 0 rgba(67,215,197,0)', '0 0 32px rgba(67,215,197,0.45)', '0 0 0 rgba(67,215,197,0)'] }}
                  transition={{ duration: 1.2, repeat: Infinity }}
                >
                  <Activity className="size-6" />
                </motion.div>
              </div>
              <div className="text-center">
                <p className="text-xs uppercase tracking-[0.34em] text-cyan-200/80">MSTF Workspace</p>
                <h2 className={cn("mt-2 text-xl font-semibold", isDark ? "text-white" : "text-foreground")}>
                  正在装载气候智能中枢
                </h2>
              </div>
              <div className="mt-6 h-1 overflow-hidden rounded bg-white/10">
                <motion.div
                  className="h-full bg-[linear-gradient(90deg,#43d7c5,#f8d26a)]"
                  initial={{ width: '0%' }}
                  animate={{ width: '100%' }}
                  transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="relative z-10 mx-auto flex max-w-[1480px] flex-col">
        <motion.section
          className="dashboard-flow-hero relative isolate flex min-h-[calc(100vh-96px)] flex-col justify-between overflow-hidden rounded-xl px-8 py-8"
          initial={{ opacity: 0, y: 26 }}
          animate={{ opacity: isBooting ? 0 : 1, y: isBooting ? 26 : 0 }}
          transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
        >
          <GoldenRiverBackground active={!isBooting} />

          <div className="relative z-10 grid gap-8 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
            <div>
              <div className="mb-4 flex items-center gap-3 text-xs uppercase tracking-[0.32em] text-cyan-200/75">
                <span className="h-px w-14 bg-cyan-300/70" />
                Manager Surface
              </div>
              <h1 className="max-w-4xl text-5xl font-semibold tracking-tight text-white md:text-6xl">
                {dashboardTitle}
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-7 text-slate-400">
                {dashboardSubtitle}
              </p>
            </div>

            <Card className="dashboard-flow-card rounded-lg border-cyan-300/15 bg-white/[0.055] backdrop-blur-xl">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-lg text-white">
                  <Sparkles className="size-5 text-cyan-200" />
                  当前任务
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 p-4">
                {missionCards.map((row) => (
                  <div key={row.label} className="dashboard-flow-subcard flex items-center gap-3 rounded-lg border border-white/10 bg-black/20 p-3">
                    <row.icon className="size-4 text-cyan-200" />
                    <div>
                      <div className="text-xs text-slate-500">{row.label}</div>
                      <div className="mt-1 text-sm font-medium text-white">{row.value}</div>
                    </div>
                  </div>
                ))}
                </CardContent>
              </Card>
            </div>

        </motion.section>

        <motion.section
          className="py-14"
          variants={revealContainer}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.28 }}
        >
          <motion.div variants={revealItem} className="mb-6 flex items-end justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.28em] text-amber-200/70">Signal Modules</p>
              <h2 className="mt-2 text-3xl font-semibold text-white">运行指标</h2>
            </div>
            <Button variant="ghost" className="text-cyan-100 hover:bg-cyan-300/10">
              打开监测面板 <ArrowUpRight className="size-4" />
            </Button>
          </motion.div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {metricCards.map((metric) => (
              <motion.div key={metric.label} variants={revealItem}>
                <Card className="dashboard-flow-card rounded-lg border-white/10 bg-white/[0.055] backdrop-blur-xl">
                  <CardContent className="p-5">
                    <div className="mb-6 flex items-center justify-between">
                      <metric.icon className={cn("size-5", metric.tone)} />
                      <span className="text-xs text-slate-500">{metric.delta}</span>
                    </div>
                    <div className="text-4xl font-semibold text-white">{metric.value}</div>
                    <div className="mt-2 text-sm text-slate-500">{metric.label}</div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </motion.section>

        <motion.section
          className="grid gap-5 py-10 xl:grid-cols-[minmax(0,1fr)_420px]"
          variants={revealContainer}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.22 }}
        >
          <motion.div variants={revealItem}>
            <Card className="dashboard-flow-card rounded-lg border-amber-300/15 bg-white/[0.055] backdrop-blur-xl">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg text-white">
                  <Activity className="size-5 text-amber-200" />
                  模型链路
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 p-4 md:grid-cols-3">
                {agentPipeline.map((agent) => (
                  <div key={agent.name} className="dashboard-flow-subcard rounded-lg border border-white/10 bg-black/20 p-4">
                    <div className="mb-5 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <agent.icon className="size-4 text-cyan-200" />
                        <span className="font-medium text-white">{agent.name}</span>
                      </div>
                      <span className="text-xs text-amber-200">{agent.status}</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded bg-white/10">
                      <motion.div
                        className="h-full bg-[linear-gradient(90deg,#43d7c5,#f8d26a)]"
                        initial={{ width: 0 }}
                        whileInView={{ width: `${agent.progress}%` }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                      />
                    </div>
                    <p className="mt-3 text-xs leading-5 text-slate-500">{agent.detail}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          </motion.div>

          <motion.div variants={revealItem}>
            <Card className="dashboard-flow-card rounded-lg border-white/10 bg-white/[0.045] backdrop-blur-xl">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-lg text-white">Artifacts</CardTitle>
                <Button variant="ghost" size="sm" className="text-cyan-100 hover:bg-cyan-300/10">
                  查看全部 <ArrowUpRight className="size-3.5" />
                </Button>
              </CardHeader>
              <CardContent className="space-y-2 p-4">
                {artifacts.map((item) => (
                  <div key={item.title} className="dashboard-flow-subcard flex items-center gap-3 rounded-lg border border-white/10 bg-black/20 p-3">
                    <div className="flex size-9 items-center justify-center rounded-lg border border-cyan-300/20 bg-cyan-300/10 text-cyan-100">
                      <item.icon className="size-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-amber-200">{item.type}</span>
                        <span className="text-[10px] text-slate-600">{item.time}</span>
                      </div>
                      <p className="truncate text-sm text-white">{item.title}</p>
                    </div>
                    <CheckCircle2 className="size-4 text-emerald-200" />
                  </div>
                ))}
              </CardContent>
            </Card>
          </motion.div>
        </motion.section>

        <motion.section
          className="grid gap-5 py-14 xl:grid-cols-[minmax(0,1fr)_360px]"
          variants={revealContainer}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.22 }}
        >
          <motion.div variants={revealItem}>
            <Card className="dashboard-flow-card dashboard-flow-chart rounded-lg border-white/10 bg-white/[0.045] backdrop-blur-xl">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-lg text-white">
                  <TrendingUp className="size-5 text-cyan-200" />
                  未来预测趋势
                </CardTitle>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="size-2 rounded-full bg-cyan-300" />
                  日平均气温
                </div>
              </CardHeader>
              <CardContent className="h-[340px] p-4">
                <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                  <AreaChart data={liveForecastData}>
                    <defs>
                      <linearGradient id="tempFlow" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#43d7c5" stopOpacity={0.36} />
                        <stop offset="100%" stopColor="#43d7c5" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="rainFlow" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#f8d26a" stopOpacity={0.32} />
                        <stop offset="100%" stopColor="#f8d26a" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke={isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.14)'} vertical={false} />
                    <XAxis
                      dataKey="name"
                      stroke={isDark ? 'rgba(255,255,255,0.34)' : '#475569'}
                      fontSize={12}
                      tick={{ fill: isDark ? 'rgba(226,232,240,0.74)' : '#334155', fontSize: 12, fontWeight: 700 }}
                      tickMargin={12}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      stroke={isDark ? 'rgba(255,255,255,0.28)' : '#64748b'}
                      fontSize={12}
                      tick={{ fill: isDark ? 'rgba(226,232,240,0.7)' : '#475569', fontSize: 12, fontWeight: 700 }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: isDark ? '#0b0f18' : 'rgba(255,253,240,0.96)',
                        border: isDark ? '1px solid rgba(255,255,255,0.12)' : '1px solid rgba(15,23,42,0.14)',
                        borderRadius: 8,
                        color: isDark ? '#e5e7eb' : '#172033',
                      }}
                    />
                    <Area name="未来日平均气温(°C)" type="monotone" dataKey="temp" stroke="#43d7c5" strokeWidth={2.5} fill="url(#tempFlow)" />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div variants={revealItem}>
            <Card className="dashboard-flow-card rounded-lg border-emerald-300/15 bg-white/[0.055] backdrop-blur-xl">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg text-white">
                  <CloudRain className="size-5 text-emerald-200" />
                  关键扰动
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 p-4">
                {[
                  { label: '西风急流', value: '偏强', icon: Wind },
                  { label: '水汽通量', value: '+18%', icon: CloudRain },
                  { label: '地表温差', value: '3.6℃', icon: Thermometer },
                ].map((factor) => (
                  <div key={factor.label} className="dashboard-flow-subcard flex items-center justify-between rounded-lg border border-white/10 bg-black/20 p-3">
                    <div className="flex items-center gap-2 text-slate-300">
                      <factor.icon className="size-4 text-emerald-200" />
                      {factor.label}
                    </div>
                    <span className="font-mono text-sm text-white">{factor.value}</span>
                  </div>
                ))}
                <div className="rounded-lg border border-amber-300/20 bg-amber-300/[0.07] p-4">
                  <div className="mb-2 flex items-center gap-2 text-sm font-medium text-amber-100">
                    <AlertTriangle className="size-4" />
                    研判提示
                  </div>
                  <p className="text-xs leading-5 text-slate-400">
                    未来 24 小时甘肃东部与陕西北部需关注短时降水和大风叠加影响，建议提高站点数据刷新频率。
                  </p>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </motion.section>
      </div>
    </div>
  );
}
