import React, { useEffect, useState, useRef } from 'react';
import { 
  MapPin, 
  Search, 
  Wind, 
  Droplets, 
  Sun, 
  Activity,
  ChevronRight,
  Loader2,
  AlertCircle,
  Navigation,
  BarChart3,
  TrendingUp,
  Info
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';
import { useTheme } from '@/lib/theme';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Legend 
} from 'recharts';

declare global {
  interface Window {
    AMap: any;
    _AMapSecurityConfig: any;
  }
}

export default function Map() {
  const { isDark } = useTheme('dark');
  const [loading, setLoading] = useState(true);
  const [cities, setCities] = useState<any[]>([]);
  const [config, setConfig] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedCity, setSelectedCity] = useState<any>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [cityDetail, setCityDetail] = useState<any>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<any>(null);

  useEffect(() => {
    const initData = async () => {
      try {
        setLoading(true);
        const [citiesRes, configRes] = await Promise.all([
          api.getMapCities(),
          api.getMapConfig()
        ]);
        const amapKey = configRes.key || import.meta.env.VITE_AMAP_KEY || '';
        const normalizedConfig = {
          ...configRes,
          key: amapKey,
          securityCode: configRes.securityCode || import.meta.env.VITE_AMAP_SECURITY_CODE || '',
          enabled: Boolean(amapKey),
        };
        setCities(citiesRes.cities);
        setConfig(normalizedConfig);
        
        if (normalizedConfig.enabled) {
          loadAMap(normalizedConfig, citiesRes.cities);
        }
      } catch (err: any) {
        console.error('Failed to load map data:', err);
        setError(err.message || '地图数据加载失败');
      } finally {
        setLoading(false);
      }
    };
    initData();
  }, []);

  const loadAMap = (mapConfig: any, cityData: any[]) => {
    if (!mapConfig.key) return;

    if (mapConfig.securityCode) {
      window._AMapSecurityConfig = {
        securityJsCode: mapConfig.securityCode,
      };
    }

    const initMap = () => {
      if (!mapRef.current || mapInstance.current || !window.AMap) return;

      mapInstance.current = new window.AMap.Map(mapRef.current, {
        resizeEnable: true,
        zoom: mapConfig.zoom || 4.4,
        zooms: [3, 18],
        center: [mapConfig.center.lng, mapConfig.center.lat],
        viewMode: '3D',
        pitch: 62,
        rotation: -18,
        terrain: true,
        skyColor: '#152334',
        showBuildingBlock: true,
        buildingAnimation: true,
        mapStyle: isDark ? 'amap://styles/darkblue' : 'amap://styles/whitesmoke',
        features: ['bg', 'road', 'building', 'point'],
      });

      if (window.AMap.ControlBar) {
        mapInstance.current.addControl(new window.AMap.ControlBar({ position: { right: '18px', top: '18px' } }));
      }
      if (window.AMap.Scale) {
        mapInstance.current.addControl(new window.AMap.Scale());
      }

      cityData.forEach(city => {
        const marker = new window.AMap.Marker({
          position: [city.longitude, city.latitude],
          title: city.city,
          content: `<div class="city-pulse-marker" aria-label="${city.city}"></div>`,
          offset: new window.AMap.Pixel(-9, -9),
          map: mapInstance.current,
        });
        marker.setLabel({
          direction: 'top',
          offset: new window.AMap.Pixel(0, -8),
          content: `<div class="amap-city-label">${city.city}</div>`,
        });
        marker.on('click', () => handleCityClick(city));
      });
    };

    if (window.AMap) {
      initMap();
      return;
    }

    const script = document.createElement('script');
    script.src = `https://webapi.amap.com/maps?v=2.0&key=${mapConfig.key}&plugin=AMap.ControlBar,AMap.Scale`;
    script.async = true;
    script.onload = initMap;
    script.onerror = () => setError('高德地图脚本加载失败，请检查 AMAP_KEY 与网络状态。');
    document.head.appendChild(script);
  };

  useEffect(() => {
    if (mapInstance.current) {
      mapInstance.current.setMapStyle(isDark ? 'amap://styles/darkblue' : 'amap://styles/whitesmoke');
    }
  }, [isDark]);

  const handleCityClick = async (city: any) => {
    setSelectedCity(city);
    try {
      setDetailLoading(true);
      const detail = await api.getCityDetail(city.city);
      setCityDetail(detail);
      if (detail.categories && detail.categories.length > 0) {
        setSelectedCategory(detail.categories[0].code);
      }
      if (mapInstance.current) {
        mapInstance.current.setZoomAndCenter(10, [city.longitude, city.latitude]);
      }
    } catch (err) {
      console.error('Failed to load city detail:', err);
    } finally {
      setDetailLoading(false);
    }
  };

  const currentCategory = cityDetail?.categories?.find((c: any) => c.code === selectedCategory);
  const cityPointStyle = (city: any): React.CSSProperties => {
    const x = Math.min(88, Math.max(8, ((city.longitude - 73) / 40) * 80 + 8));
    const y = Math.min(82, Math.max(10, ((49 - city.latitude) / 19) * 72 + 8));
    return { left: `${x}%`, top: `${y}%` };
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] gap-4 text-slate/40">
        <Loader2 className="w-12 h-12 animate-spin" />
        <p className="font-serif italic text-lg">正在加载城市气候网格数据...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="glass-panel p-12 flex flex-col items-center justify-center text-center gap-4 border-red-100 bg-red-50/30">
        <AlertCircle className="w-12 h-12 text-red-400" />
        <h3 className="text-xl font-serif font-bold text-slate">地图同步失败</h3>
        <p className="text-slate/60 max-w-md">{error}</p>
        <button onClick={() => window.location.reload()} className="btn-primary mt-2">重试</button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-2">
          <h1 className="text-4xl font-serif font-bold text-slate">西北城市气象网格地图</h1>
          <p className="text-slate/50">当前用户：平台管理员 / 系统巡检员</p>
        </div>
        <div className="flex items-center gap-3">
          {['最新预报', '显著异常提取', '研判助手', '运行报告'].map((btn) => (
            <button key={btn} className="px-4 py-2 rounded-xl border border-white/10 bg-white/[0.06] text-xs font-bold text-slate-200 hover:border-cyan-300/30 hover:text-cyan-100 transition-all">
              {btn}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 items-stretch gap-8 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="flex min-h-0 flex-col gap-6">
          <div className="glass-panel flex h-full min-h-[860px] flex-col p-8">
             <div className="flex items-center justify-between mb-6">
               <h2 className="text-xl font-serif font-bold text-slate">西北城市网格专题</h2>
               <div className="flex items-center gap-4">
                 <button className="btn-secondary text-xs px-4 py-2">智能助手</button>
                 <div className="flex bg-slate/5 p-1 rounded-xl">
                   {['业务场景 22', '关键指标 482', '模型 MSTF-Informer'].map((tag) => (
                     <span key={tag} className="px-3 py-1 text-[10px] font-bold text-slate/40">{tag}</span>
                   ))}
                 </div>
               </div>
             </div>

            <div className="amap-container-3d glass-panel group relative min-h-[720px] flex-1 overflow-hidden border-mist/50">
              <div ref={mapRef} className="h-full min-h-[720px] w-full" />
              {!config?.enabled && (
                <div className="absolute inset-0 z-10 overflow-hidden bg-[#172638]">
                  <div className="absolute inset-0 opacity-70">
                    <div className="absolute left-1/2 top-1/2 h-[520px] w-[820px] -translate-x-1/2 -translate-y-1/2 border border-ochre/20 bg-gradient-to-br from-white/8 via-dunhuang/10 to-sandstone/12 shadow-[0_50px_120px_rgba(0,0,0,.28)]"
                      style={{ transform: 'translate(-50%, -50%) perspective(980px) rotateX(58deg) rotateZ(-8deg)' }}
                    >
                      <div className="absolute inset-0 bg-[linear-gradient(rgba(217,164,65,.16)_1px,transparent_1px),linear-gradient(90deg,rgba(217,164,65,.12)_1px,transparent_1px)] bg-[size:42px_42px]" />
                      <div className="absolute inset-x-20 top-1/2 h-12 -translate-y-1/2 bg-dunhuang/18 blur-2xl" />
                    </div>
                  </div>

                  <div className="absolute left-6 top-6 z-20 border border-white/10 bg-white/10 px-4 py-3 text-white backdrop-blur-md">
                    <p className="text-xs font-black uppercase tracking-[0.25em] text-ochre">3D Business Layer</p>
                    <p className="mt-1 text-sm text-white/70">配置高德 Key 后自动切换为高德 3D 底图</p>
                  </div>

                  {cities.map((city) => (
                    <button
                      key={city.city}
                      type="button"
                      onClick={() => handleCityClick(city)}
                      className={cn(
                        "absolute z-30 -translate-x-1/2 -translate-y-1/2 text-left transition-all hover:scale-110",
                        selectedCity?.city === city.city && "scale-110"
                      )}
                      style={cityPointStyle(city)}
                    >
                      <span className="city-pulse-marker block" />
                      <span className="mt-2 block whitespace-nowrap border border-white/12 bg-slate/70 px-2 py-1 text-[10px] font-black text-white shadow-xl backdrop-blur">
                        {city.city}
                      </span>
                    </button>
                  ))}
                </div>
              )}
              {!selectedCity && (
                <div className="absolute inset-0 z-20 bg-slate/10 backdrop-blur-[2px] flex items-center justify-center pointer-events-none transition-opacity group-hover:opacity-0">
                  <div className="bg-[#0b111c]/80 backdrop-blur-md px-6 py-3 rounded-full shadow-xl border border-white/10 flex items-center gap-3">
                    <Navigation className="w-5 h-5 text-sandstone animate-pulse" />
                    <span className="font-serif font-bold text-slate-100">请在地图上选择观测城市</span>
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-4 gap-4 mt-6">
               {selectedCity && cityDetail ? (
                 cityDetail.snapshot.slice(0, 4).map((item: any, i: number) => (
                   <div key={i} className="p-4 rounded-2xl bg-slate/5 border border-slate/5">
                     <p className="text-[10px] uppercase tracking-wider text-slate/40 font-bold mb-1">{item.label}</p>
                     <p className="text-xl font-serif font-bold text-slate">{item.value}</p>
                   </div>
                 ))
               ) : (
                 [1,2,3,4].map(i => (
                  <div key={i} className="p-4 rounded-2xl bg-slate/5 border border-slate/5 animate-pulse h-20" />
                 ))
               )}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <div className="glass-panel p-6 flex flex-col gap-4">
            <h3 className="font-serif font-bold text-slate text-lg">快速定位城市</h3>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate/30" />
              <input 
                type="text" 
                placeholder="搜索观测城市..." 
                className="w-full pl-10 pr-4 py-3 rounded-xl bg-white/[0.055] border border-white/10 focus:border-cyan-300/30 focus:bg-white/[0.08] transition-all text-sm outline-none text-slate-100 placeholder:text-slate-500"
              />
            </div>
            <div className="flex flex-col gap-2 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
              {cities.map((city) => (
                <button
                  key={city.city}
                  onClick={() => handleCityClick(city)}
                  className={cn(
                    "flex items-center justify-between p-3 rounded-xl transition-all text-left",
                    selectedCity?.city === city.city 
                      ? "bg-slate text-white shadow-lg shadow-slate/20" 
                      : "bg-slate/5 text-slate/60 hover:bg-slate/10"
                  )}
                >
                  <div className="flex flex-col">
                    <span className="text-sm font-bold">{city.city}</span>
                    <span className="text-[10px] opacity-60">{city.province}</span>
                  </div>
                  <ChevronRight className={cn("w-4 h-4", selectedCity?.city === city.city ? "text-sandstone" : "text-slate/20")} />
                </button>
              ))}
            </div>
          </div>

          {detailLoading ? (
            <div className="glass-panel p-12 flex flex-col items-center justify-center h-full text-slate/30 gap-4">
              <Loader2 className="w-10 h-10 animate-spin" />
              <p className="font-serif italic">正在调取站点指标...</p>
            </div>
          ) : cityDetail ? (
            <div className="flex flex-col gap-6 animate-in fade-in slide-in-from-right-4 duration-500">
              <div className="glass-panel p-8 flex flex-col gap-4 border-sandstone/20">
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="text-3xl font-serif font-bold text-slate">{cityDetail.city} / {cityDetail.province}</h2>
                    <p className="text-xs text-slate/50 mt-1">西北业务区 气象基准站 · 最新同步 {cityDetail.summary.updated_at}</p>
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-4 mt-2">
                  {cityDetail.snapshot.map((item: any, i: number) => (
                    <div key={i} className="p-4 rounded-2xl bg-white/[0.06] border border-white/10 shadow-sm">
                      <p className="text-[10px] uppercase tracking-wider text-slate/40 font-bold mb-1">{item.label}</p>
                      <p className="text-xl font-serif font-bold text-slate">{item.value}</p>
                      <p className="text-[10px] text-slate/30 mt-1 truncate">{item.note}</p>
                    </div>
                  ))}
                </div>

                <div className="flex flex-col gap-4 mt-4 pt-4 border-t border-mist">
                  <h3 className="font-serif font-bold text-slate flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-sandstone" />
                    站点研判结论
                  </h3>
                  {cityDetail.narrative.map((item: any, i: number) => (
                    <div key={i} className="flex flex-col gap-1">
                      <p className="text-sm font-bold text-slate">{item.title}</p>
                      <p className="text-xs text-slate/60 leading-relaxed">{item.content}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="glass-panel p-12 flex flex-col items-center justify-center h-full text-slate/20 text-center gap-4">
              <MapPin className="w-16 h-16 opacity-20" />
              <div className="flex flex-col gap-1">
                <p className="font-serif font-bold text-lg">待选择城市</p>
                <p className="text-sm">请从上方列表或地图中选择<br/>查看该地区的详细气象与生态指标</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {cityDetail && (
        <div className="flex flex-col gap-8 animate-in fade-in slide-in-from-bottom-8 duration-1000">
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="glass-panel p-8 flex flex-col gap-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-2xl font-serif font-bold text-slate">温度预测趋势</h3>
                  <p className="text-sm text-slate/50">当前城市的历史观测与未来推演对比</p>
                </div>
              </div>
              <div className="h-[350px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={cityDetail.charts.forecast.labels.map((l: string, i: number) => ({
                    time: l,
                    actual: cityDetail.charts.forecast.actual[i],
                    forecast: cityDetail.charts.forecast.predicted[i]
                  }))}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.10)" />
                    <XAxis dataKey="time" hide />
                    <YAxis axisLine={false} tickLine={false} tick={{fill: 'rgba(226,232,240,0.72)', fontSize: 12}} />
                    <Tooltip contentStyle={{ background: '#0b111c', border: '1px solid rgba(255,255,255,0.14)', color: '#e5edf5' }} />
                    <Legend />
                    <Line type="monotone" dataKey="actual" name="真实值" stroke="#7dd3fc" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="forecast" name="预测值" stroke="#43d7c5" strokeWidth={2} strokeDasharray="5 5" dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-panel p-8 flex flex-col gap-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-2xl font-serif font-bold text-slate">气象参数明细</h3>
                  <p className="text-sm text-slate/50">多指标联合趋势刻画站点特征</p>
                </div>
              </div>
              <div className="h-[350px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={currentCategory?.chart.labels.map((l: string, i: number) => {
                    const obj: any = { time: l };
                    currentCategory?.chart.series.forEach((s: any) => {
                      obj[s.name] = s.values[i];
                    });
                    return obj;
                  }) || []}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.10)" />
                    <XAxis dataKey="time" hide />
                    <YAxis axisLine={false} tickLine={false} tick={{fill: 'rgba(226,232,240,0.72)', fontSize: 12}} />
                    <Tooltip contentStyle={{ background: '#0b111c', border: '1px solid rgba(255,255,255,0.14)', color: '#e5edf5' }} />
                    <Legend />
                    {currentCategory?.chart.series.map((s: any, i: number) => (
                      <Line 
                        key={i} 
                        type="monotone" 
                        dataKey={s.name} 
                        stroke={['#43d7c5', '#f8d26a', '#7dd3fc', '#fb923c'][i % 4]} 
                        strokeWidth={2} 
                        dot={false} 
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          <section className="glass-panel p-8 flex flex-col gap-8">
            <div className="flex flex-col gap-2">
              <h3 className="text-2xl font-serif font-bold text-slate">指标查询</h3>
              <p className="text-sm text-slate/50">当前仅展示单个选定站点的指标明细，部分结果为未来推演值。</p>
            </div>
            
            <div className="flex flex-wrap gap-2 pb-4 border-b border-mist">
              {cityDetail.categories.map((cat: any) => (
                <button
                  key={cat.code}
                  onClick={() => setSelectedCategory(cat.code)}
                  className={cn(
                    "px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all",
                    selectedCategory === cat.code 
                      ? "bg-sandstone text-white shadow-lg" 
                      : "bg-slate/5 text-slate/40 hover:bg-slate/10"
                  )}
                >
                  {cat.title}
                </button>
              ))}
            </div>

            {currentCategory && (
              <div className="flex flex-col gap-4">
                 <h4 className="text-xl font-serif font-bold text-slate">{currentCategory.title}</h4>
                 <p className="text-sm text-slate/50 -mt-2">{currentCategory.description}</p>
                 <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
                  {currentCategory.metrics.map((metric: any, i: number) => (
                    <div key={i} className="p-6 rounded-3xl bg-white/[0.06] border border-white/10 shadow-sm flex flex-col gap-2 hover:border-cyan-300/30 transition-all group">
                      <span className="text-[10px] font-bold text-slate/40 uppercase tracking-widest">{metric.name}</span>
                      <span className="text-2xl font-serif font-bold text-slate group-hover:text-sandstone transition-colors">{metric.display_value}</span>
                      <span className="text-[10px] text-slate/30 mt-1">{metric.trend}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
