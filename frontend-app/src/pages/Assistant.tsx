import React, { useState, useRef, useEffect } from 'react';
import { 
  Send, 
  Bot, 
  User, 
  Sparkles, 
  Paperclip, 
  History,
  Lightbulb,
  Search,
  Loader2
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';

interface Message {
  role: 'assistant' | 'user';
  content: string;
  time: string;
}

export default function Assistant() {
  const [messages, setMessages] = useState<Message[]>([
    { 
      role: 'assistant', 
      content: '您好，我是西北气候预测平台的智能助手。我可以为您解读预测结果、分析变量相关性，或者协助您起草业务报告。请问有什么可以帮您？', 
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [meta, setMeta] = useState<any>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const loadMeta = async () => {
      try {
        const result = await api.getAssistantMeta();
        setMeta(result);
      } catch (err) {
        console.error('Failed to load assistant meta:', err);
      }
    };
    loadMeta();
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const handleSend = async () => {
    if (!input.trim() || loading) return;
    
    const userMsg: Message = { 
      role: 'user', 
      content: input, 
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
    };
    
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput('');
    setLoading(true);
    
    try {
      const response = await api.chat(newMessages.map(m => ({ role: m.role, content: m.content })));
      const assistantMsg: Message = {
        role: 'assistant',
        content: response.reply.content,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages(prev => [...prev, assistantMsg]);
    } catch (err: any) {
      console.error('Chat failed:', err);
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: `抱歉，助手响应失败：${err.message || '未知错误'}。请确保业务后端与算法服务已启动。`,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-160px)] gap-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-serif font-bold text-slate flex items-center gap-3">
            <Bot className="w-8 h-8 text-sandstone" />
            智能研判助手
          </h1>
          <p className="text-slate/50 text-sm">结合平台实时数据与专业知识库，为您提供深度业务洞察</p>
        </div>
        <button className="btn-secondary flex items-center gap-2 text-xs">
          <History className="w-3.5 h-3.5" />
          历史对话
        </button>
      </div>

      <div className="flex-1 flex gap-6 min-h-0">
        {/* Chat Area */}
        <div className="flex-1 flex flex-col glass-panel overflow-hidden">
          <div 
            ref={scrollRef}
            className="flex-1 overflow-y-auto p-8 flex flex-col gap-6 scroll-smooth"
          >
            {messages.map((msg, i) => (
              <div key={i} className={cn(
                "flex gap-4 max-w-[85%]",
                msg.role === 'user' ? "ml-auto flex-row-reverse" : ""
              )}>
                <div className={cn(
                  "w-10 h-10 rounded-2xl flex-shrink-0 flex items-center justify-center border shadow-sm",
                  msg.role === 'assistant' ? "bg-sandstone/10 border-sandstone/20 text-sandstone" : "bg-slate border-slate text-white"
                )}>
                  {msg.role === 'assistant' ? <Bot className="w-5 h-5" /> : <User className="w-5 h-5" />}
                </div>
                <div className="flex flex-col gap-1.5">
                  <div className={cn(
                    "p-5 rounded-3xl text-sm leading-relaxed shadow-sm",
                    msg.role === 'assistant' 
                      ? "bg-white/[0.07] border border-white/10 text-slate-100 rounded-tl-none" 
                      : "bg-slate text-white rounded-tr-none"
                  )}>
                    {msg.content}
                  </div>
                  <span className={cn(
                    "text-[10px] font-bold text-slate/30 uppercase tracking-widest",
                    msg.role === 'user' ? "text-right" : ""
                  )}>
                    {msg.time}
                  </span>
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex gap-4 max-w-[85%]">
                <div className="w-10 h-10 rounded-2xl flex-shrink-0 flex items-center justify-center border shadow-sm bg-sandstone/10 border-sandstone/20 text-sandstone">
                  <Bot className="w-5 h-5 animate-pulse" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <div className="p-5 rounded-3xl text-sm leading-relaxed shadow-sm bg-white/[0.07] border border-white/10 text-slate-100 rounded-tl-none flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-sandstone" />
                    <span>正在检索知识库并分析预测数据...</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="p-6 bg-slate/5 border-t border-mist">
            <div className="relative flex items-end gap-3">
              <div className="flex-1 relative">
                <textarea 
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), handleSend())}
                  placeholder="输入您的问题，例如：总结最新预测任务的结果..."
                  className="input w-full pr-12 py-4 min-h-[60px] max-h-[200px] resize-none overflow-hidden"
                  rows={1}
                  disabled={loading}
                />
                <button className="absolute right-3 bottom-3 p-2 text-slate/30 hover:text-slate transition-colors">
                  <Paperclip className="w-5 h-5" />
                </button>
              </div>
              <button 
                onClick={handleSend}
                disabled={loading}
                className={cn(
                  "btn-primary h-[52px] w-[52px] !p-0 flex items-center justify-center shadow-xl shadow-slate/20",
                  loading && "opacity-50 cursor-not-allowed"
                )}
              >
                <Send className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Sidebar Context */}
        <div className="w-80 flex flex-col gap-6">
          <div className="glass-panel p-6 flex flex-col gap-4">
            <h3 className="text-sm font-bold uppercase tracking-widest text-slate/40 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-sandstone" />
              推荐提问
            </h3>
            <div className="flex flex-col gap-2">
              {(meta?.suggestions || [
                '分析最新任务的精度表现',
                '对比 MSTF 与 LSTM 的差异',
                '河西走廊降温原因研判',
                '起草本月业务月报大纲',
              ]).map((q: string, i: number) => (
                <button 
                  key={i}
                  onClick={() => setInput(q)}
                  className="text-left p-3 rounded-xl bg-white/[0.06] border border-white/10 hover:border-cyan-300/30 hover:bg-cyan-300/10 transition-all text-xs font-medium text-slate-200"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div className="glass-panel p-6 flex flex-col gap-4">
            <h3 className="text-sm font-bold uppercase tracking-widest text-slate/40 flex items-center gap-2">
              <Lightbulb className="w-4 h-4 text-sandstone" />
              当前上下文
            </h3>
            <div className="p-4 rounded-2xl bg-slate/5 border border-mist/50 flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-emerald-500" />
                <span className="text-xs font-bold text-slate">知识库已挂载</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-blue-500" />
                <span className="text-xs font-bold text-slate">{meta?.rag?.documents || 0} 份业务文档</span>
              </div>
              <div className="pt-2 border-t border-mist">
                <p className="text-[10px] text-slate/40 leading-relaxed">
                  助手已自动关联最新任务数据，您可以直接针对该任务进行提问。
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

