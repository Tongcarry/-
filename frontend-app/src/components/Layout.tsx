import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  CircleDot,
  Command,
  Cpu,
  Eye,
  FileText,
  History,
  LayoutDashboard,
  Lightbulb,
  LogOut,
  Map as MapIcon,
  MessageSquareText,
  PanelLeftClose,
  PanelLeftOpen,
  PlusCircle,
  Search,
  Settings,
  Sparkles,
  Moon,
  Sun,
  User,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import FloatingAssistant from '@/components/FloatingAssistant';
import { InteractiveBackground } from '@/components/InteractiveBackground';
import { useTheme } from '@/lib/theme';

const navItems = [
  { group: '态势感知', items: [
    { name: '平台总览', path: '/', icon: LayoutDashboard, desc: '任务中枢与关键指标', signal: 'LIVE' },
    { name: '区域监测', path: '/monitoring', icon: Activity, desc: '站点、格点与告警流', signal: '12' },
    { name: '城市地图', path: '/map', icon: MapIcon, desc: '省会节点与空间分布', signal: 'MAP' },
  ]},
  { group: '任务编排', items: [
    { name: '新建任务', path: '/tasks/new', icon: PlusCircle, desc: '配置预测窗口与数据源', signal: 'NEW' },
    { name: '任务列表', path: '/tasks', icon: History, desc: '运行记录与验证产物', signal: '32' },
  ]},
  { group: '智能研判', items: [
    { name: '结果总览', path: '/analysis', icon: BarChart3, desc: '趋势、残差与置信度', signal: 'AI' },
    { name: '深度研判', path: '/insights', icon: Lightbulb, desc: '因子贡献与专家建议', signal: 'HOT' },
  ]},
  { group: '报告中心', items: [
    { name: '报告列表', path: '/reports', icon: FileText, desc: '专题、周报与技术评估', signal: 'DOC' },
    { name: '报告预览', path: '/reports/preview', icon: Eye, desc: '最新报告审核视图', signal: 'PDF' },
  ]},
  { group: '智能辅助', items: [
    { name: '智能助手', path: '/assistant', icon: MessageSquareText, desc: '对话式检索与研判生成', signal: 'BOT' },
  ]},
];

interface LayoutProps {
  user: {
    id: number;
    username: string;
    display_name: string;
    roles: string[];
    capabilities?: {
      pages: string[];
      actions: string[];
    };
  };
  onLogout: () => void;
}

export default function Layout({ user, onLogout }: LayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const [isExpanded, setIsExpanded] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const { isDark, toggleTheme } = useTheme('dark');

  const handleLogout = () => {
    onLogout();
    window.location.href = '/login';
  };

  const flatNavItems = useMemo(
    () => navItems.flatMap((group) => group.items),
    []
  );

  const searchResults = useMemo(() => {
    const keyword = globalSearch.trim().toLowerCase();
    if (!keyword) return [];
    return flatNavItems
      .filter((item) => `${item.name} ${item.desc} ${item.signal}`.toLowerCase().includes(keyword))
      .slice(0, 6);
  }, [flatNavItems, globalSearch]);

  const activeItem = flatNavItems.find((item) => item.path === location.pathname)
    ?? flatNavItems[0];

  const goToSearchResult = (path: string) => {
    navigate(path);
    setGlobalSearch('');
    setIsSearchFocused(false);
  };

  return (
    <div
      className={cn(
        "platform-shell relative h-screen overflow-hidden transition-colors duration-500",
        isDark ? "dark-shell bg-[#07090f] text-slate-100" : "light-shell bg-[#f4efe4] text-slate-900"
      )}
    >
      <InteractiveBackground isDark={isDark} />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,rgba(67,215,197,0.10),transparent_28%,rgba(248,210,106,0.08)_58%,transparent_82%)]" />
      <div className="pointer-events-none absolute inset-0 opacity-[0.18] [background-image:linear-gradient(rgba(255,255,255,0.08)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.08)_1px,transparent_1px)] [background-size:48px_48px]" />

      <motion.aside
        initial={{ x: -28, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        className="absolute bottom-4 left-4 top-4 z-40 flex gap-3"
      >
        <nav className="flex w-[76px] flex-col items-center rounded-lg border border-white/10 bg-white/[0.055] px-3 py-4 shadow-2xl shadow-black/35 backdrop-blur-2xl">
          <Link
            to="/"
            className="mb-5 flex size-11 items-center justify-center rounded-lg border border-cyan-300/25 bg-cyan-300/10 text-cyan-100 shadow-[0_0_24px_rgba(67,215,197,0.22)]"
            title="MSTF-Informer"
          >
            <Activity className="size-5" />
          </Link>

          <div className="flex flex-1 flex-col items-center gap-2">
            {flatNavItems.map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  title={item.name}
                  className={cn(
                    "group relative flex size-11 items-center justify-center rounded-lg border transition-all duration-300",
                    isActive
                      ? "border-cyan-300/40 bg-cyan-300/15 text-cyan-100 shadow-[0_0_24px_rgba(67,215,197,0.18)]"
                      : "border-transparent text-slate-500 hover:border-white/10 hover:bg-white/[0.07] hover:text-slate-100"
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId="activeRailGlow"
                      className="absolute -left-3 h-7 w-1 rounded-r bg-cyan-300"
                    />
                  )}
                  <item.icon className="size-4 transition-transform duration-300 group-hover:scale-110" />
                </Link>
              );
            })}
          </div>

          <div className="mt-5 flex flex-col items-center gap-2">
            <Link
              to="/admin"
              title="系统管理"
              className={cn(
                "flex size-11 items-center justify-center rounded-lg border transition-all",
                location.pathname === '/admin'
                  ? "border-amber-300/40 bg-amber-300/15 text-amber-100"
                  : "border-transparent text-slate-500 hover:border-white/10 hover:bg-white/[0.07] hover:text-slate-100"
              )}
            >
              <Settings className="size-4" />
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="flex size-11 items-center justify-center rounded-lg border border-transparent text-slate-500 transition-all hover:border-red-300/20 hover:bg-red-400/10 hover:text-red-200"
              title="退出登录"
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </nav>

        <motion.div
          initial={false}
          animate={{ width: isExpanded ? 276 : 0, opacity: isExpanded ? 1 : 0 }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          className="overflow-hidden"
        >
          <div className="flex h-full w-[276px] flex-col rounded-lg border border-white/10 bg-[#0b0f18]/88 shadow-2xl shadow-black/35 backdrop-blur-2xl">
            <div className="border-b border-white/10 p-4">
              <div className="mb-4 flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs uppercase tracking-[0.28em] text-cyan-200/70">
                    <Command className="size-3.5" />
                    Control
                  </div>
                  <h1 className="mt-2 text-lg font-semibold tracking-tight text-white">
                    MSTF-Informer
                  </h1>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setIsExpanded(false)}
                  className="size-8 text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <PanelLeftClose className="size-4" />
                </Button>
              </div>

              <div className="rounded-lg border border-cyan-300/15 bg-cyan-300/[0.06] p-3">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>当前工作面</span>
                  <span className="text-cyan-200">{activeItem.signal}</span>
                </div>
                <div className="mt-2 flex items-center gap-2 text-sm font-medium text-white">
                  <activeItem.icon className="size-4 text-cyan-200" />
                  {activeItem.name}
                </div>
                <p className="mt-1 text-xs leading-5 text-slate-400">{activeItem.desc}</p>
              </div>
            </div>

            <ScrollArea className="flex-1 px-3 py-4">
              <div className="space-y-5">
            {navItems.map((group) => (
                <div key={group.group}>
                  <div className="mb-2 flex items-center gap-2 px-2 text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-500">
                    <CircleDot className="size-3 text-cyan-300/70" />
                    {group.group}
                  </div>
                  <div className="space-y-1.5">
                    {group.items.map((item) => {
                      const isActive = location.pathname === item.path;
                      return (
                        <Link
                          key={item.path}
                          to={item.path}
                          className={cn(
                            "group relative flex items-center gap-3 rounded-lg border px-3 py-2.5 transition-all duration-300",
                            isActive
                              ? "border-cyan-300/25 bg-cyan-300/[0.09] text-white"
                              : "border-transparent text-slate-400 hover:border-white/10 hover:bg-white/[0.055] hover:text-white"
                          )}
                        >
                          {isActive && (
                            <motion.span
                              layoutId="activeNavPanel"
                              className="absolute inset-y-2 left-0 w-1 rounded-r bg-cyan-300"
                            />
                          )}
                          <item.icon className={cn("size-4", isActive ? "text-cyan-200" : "text-slate-500 group-hover:text-cyan-200")} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate text-sm font-medium">{item.name}</span>
                              <span className={cn("text-[10px]", isActive ? "text-cyan-200" : "text-slate-600")}>
                                {item.signal}
                              </span>
                            </div>
                            <p className="mt-0.5 truncate text-xs text-slate-500">{item.desc}</p>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
            ))}
              </div>
            </ScrollArea>

            <div className="border-t border-white/10 p-4">
              <div className="flex items-center gap-3 rounded-lg border border-amber-300/15 bg-amber-300/[0.06] p-3">
                <Sparkles className="size-4 text-amber-200" />
                <div>
                  <p className="text-sm font-medium text-white">研判任务队列</p>
                  <p className="text-xs text-slate-400">4 个任务正在等待校验</p>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </motion.aside>

      {!isExpanded && (
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setIsExpanded(true)}
          className="absolute left-[104px] top-6 z-50 size-9 border border-white/10 bg-white/[0.07] text-slate-300 backdrop-blur-xl hover:bg-white/10 hover:text-white"
        >
          <PanelLeftOpen className="size-4" />
        </Button>
      )}

      <main
        className={cn(
          "relative z-10 flex h-screen flex-col overflow-hidden transition-[padding] duration-300",
          isExpanded ? "pl-[384px]" : "pl-[112px]"
        )}
      >
        <header
          className={cn(
            "relative z-[80] mx-4 mt-4 flex h-16 items-center justify-between rounded-lg border px-4 shadow-2xl backdrop-blur-2xl",
            isDark
              ? "border-white/10 bg-white/[0.055] shadow-black/20"
              : "border-slate-900/10 bg-white/70 shadow-slate-900/10"
          )}
        >
          <div className="flex min-w-0 items-center gap-4">
            <div className="hidden items-center gap-2 rounded-lg border border-cyan-300/20 bg-cyan-300/[0.07] px-3 py-2 text-xs text-cyan-100 md:flex">
              <Cpu className="size-4" />
              MSTF Core Online
            </div>
            <div className="relative w-[min(440px,38vw)] min-w-[260px]">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                placeholder="搜索气候数据、任务、报告..."
                value={globalSearch}
                onChange={(event) => setGlobalSearch(event.target.value)}
                onFocus={() => setIsSearchFocused(true)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && searchResults[0]) {
                    goToSearchResult(searchResults[0].path);
                  }
                  if (event.key === 'Escape') {
                    setGlobalSearch('');
                    setIsSearchFocused(false);
                  }
                }}
                className={cn(
                  "h-10 w-full rounded-lg border pl-10 pr-4 text-sm outline-none transition-colors",
                  isDark
                    ? "border-white/10 bg-black/25 text-slate-100 placeholder:text-slate-600 focus:border-cyan-300/45"
                    : "border-slate-900/10 bg-white/80 text-slate-900 placeholder:text-slate-500 focus:border-teal-600/45"
                )}
              />
              {isSearchFocused && globalSearch.trim() && (
                <div
                  className={cn(
                    "absolute left-0 right-0 top-12 z-50 overflow-hidden rounded-lg border p-2 shadow-2xl backdrop-blur-xl",
                    isDark
                      ? "border-white/10 bg-[#0b0f18]/95 shadow-black/35"
                      : "border-slate-900/10 bg-white/95 shadow-slate-900/15"
                  )}
                >
                  {searchResults.length > 0 ? (
                    searchResults.map((item) => (
                      <button
                        key={item.path}
                        type="button"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => goToSearchResult(item.path)}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-md px-3 py-2 text-left transition-colors",
                          isDark ? "hover:bg-white/10" : "hover:bg-teal-50"
                        )}
                      >
                        <item.icon className={cn("size-4", isDark ? "text-cyan-200" : "text-teal-700")} />
                        <span className="min-w-0 flex-1">
                          <span className={cn("block text-sm font-semibold", isDark ? "text-white" : "text-slate-900")}>
                            {item.name}
                          </span>
                          <span className={cn("block truncate text-xs", isDark ? "text-slate-500" : "text-slate-500")}>
                            {item.desc}
                          </span>
                        </span>
                        <span className={cn("text-[10px] font-bold", isDark ? "text-cyan-200" : "text-teal-700")}>
                          {item.signal}
                        </span>
                      </button>
                    ))
                  ) : (
                    <div className={cn("px-3 py-3 text-sm", isDark ? "text-slate-400" : "text-slate-500")}>
                      没有匹配的页面，试试“报告”“任务”“地图”。
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 rounded-lg border border-emerald-300/15 bg-emerald-300/[0.06] px-3 py-2 text-xs text-emerald-100 lg:flex">
              <span className="size-1.5 rounded-full bg-emerald-300 shadow-[0_0_12px_rgba(110,231,183,0.8)]" />
              数据链路稳定
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              className={cn(
                "size-9 border",
                isDark
                  ? "border-white/10 bg-white/[0.04] text-slate-400 hover:bg-white/10 hover:text-white"
                  : "border-slate-900/10 bg-white/75 text-slate-600 hover:bg-teal-50 hover:text-teal-700"
              )}
              title={isDark ? '切换亮色主题' : '切换暗色主题'}
            >
              {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </Button>
            <div className="relative">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setNotificationsOpen((value) => !value)}
                className={cn(
                  "relative size-9 border",
                  isDark
                    ? "border-white/10 bg-white/[0.04] text-slate-400 hover:bg-white/10 hover:text-white"
                    : "border-slate-900/10 bg-white/75 text-slate-600 hover:bg-amber-50 hover:text-amber-700"
                )}
                title="消息通知"
              >
                <Bell className="size-4" />
                <span className="absolute right-2 top-2 size-2 rounded-full bg-amber-300" />
              </Button>
              {notificationsOpen && (
                <div
                  className={cn(
                    "absolute right-0 top-12 z-50 w-80 rounded-lg border p-3 shadow-2xl backdrop-blur-xl",
                    isDark
                      ? "border-white/10 bg-[#0b0f18]/95 shadow-black/35"
                      : "border-slate-900/10 bg-white/95 shadow-slate-900/15"
                  )}
                >
                  <div className={cn("mb-2 text-sm font-semibold", isDark ? "text-white" : "text-slate-900")}>
                    消息中心
                  </div>
                  {[
                    '算法服务正常，预测任务可提交。',
                    '最新预测报告已生成，可进入报告预览导出。',
                    '城市覆盖 22 个站点，数据链路稳定。',
                  ].map((item) => (
                    <div
                      key={item}
                      className={cn(
                        "mb-2 rounded-md border px-3 py-2 text-xs leading-5",
                        isDark
                          ? "border-white/10 bg-white/[0.05] text-slate-300"
                          : "border-slate-900/10 bg-slate-50 text-slate-600"
                      )}
                    >
                      {item}
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => setNotificationsOpen(false)}
                    className={cn("mt-1 text-xs font-semibold", isDark ? "text-cyan-200" : "text-teal-700")}
                  >
                    全部已读
                  </button>
                </div>
              )}
            </div>
            <Separator orientation="vertical" className="h-7 bg-white/10" />
            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-sm font-medium text-white">管理员</p>
                <p className="text-[10px] uppercase tracking-[0.18em] text-slate-500">NW Center</p>
              </div>
              <div className="flex size-9 items-center justify-center rounded-lg border border-amber-300/25 bg-amber-300/[0.08] text-amber-100">
                <User className="size-4" />
              </div>
            </div>
          </div>
        </header>

        <div className="relative flex-1 overflow-auto">
          <Outlet />
        </div>
      </main>

      <FloatingAssistant />
    </div>
  );
}
