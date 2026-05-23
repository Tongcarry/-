import React, { useEffect, useRef, useState } from 'react';
import {
  Send,
  Bot,
  MessageSquare,
  X,
  Minimize2,
  Maximize2,
  Loader2,
  Sparkles,
  GripHorizontal,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';
import { useTheme } from '@/lib/theme';

interface Message {
  role: 'assistant' | 'user';
  content: string;
  time: string;
}

interface Position {
  x: number;
  y: number;
}

function nowTime() {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function defaultPosition(): Position {
  if (typeof window === 'undefined') return { x: 24, y: 24 };
  return {
    x: Math.max(24, window.innerWidth - 448),
    y: Math.max(24, window.innerHeight - 680),
  };
}

export default function FloatingAssistant() {
  const { isDark } = useTheme('dark');
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [position, setPosition] = useState<Position>(() => defaultPosition());
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: '您好，我是西北气候预测平台的智能助手。我可以为您解读预测结果、分析变量相关性，或者协助起草业务报告。请问有什么可以帮您？',
      time: nowTime(),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ offsetX: number; offsetY: number } | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading, isOpen]);

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      if (!dragRef.current) return;
      const rect = panelRef.current?.getBoundingClientRect();
      const width = rect?.width ?? 400;
      const height = rect?.height ?? (isMinimized ? 80 : 600);
      const nextX = Math.min(Math.max(16, event.clientX - dragRef.current.offsetX), window.innerWidth - width - 16);
      const nextY = Math.min(Math.max(16, event.clientY - dragRef.current.offsetY), window.innerHeight - height - 16);
      setPosition({ x: nextX, y: nextY });
    };

    const handlePointerUp = () => {
      dragRef.current = null;
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [isMinimized]);

  const startDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest('button')) return;
    const rect = panelRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragRef.current = {
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
    };
  };

  const handleSend = async () => {
    if (!input.trim() || loading) return;

    const userMsg: Message = {
      role: 'user',
      content: input,
      time: nowTime(),
    };

    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput('');
    setLoading(true);

    try {
      const response = await api.chat(newMessages.map((message) => ({ role: message.role, content: message.content })));
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: response.reply.content,
          time: nowTime(),
        },
      ]);
    } catch (err: any) {
      console.error('Chat failed:', err);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: `抱歉，助手响应失败：${err.message || '未知错误'}。`,
          time: nowTime(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) {
    return (
      <button
        onClick={() => {
          setPosition(defaultPosition());
          setIsOpen(true);
        }}
        className="group pointer-events-auto fixed bottom-8 right-8 z-[70] flex h-16 w-16 items-center justify-center rounded-[6px] bg-slate text-white shadow-2xl transition-transform hover:scale-105"
      >
        <MessageSquare className="h-8 w-8 group-hover:hidden" />
        <Sparkles className="hidden h-8 w-8 animate-pulse text-sandstone group-hover:block" />
        <div className="absolute -right-1 -top-1 h-4 w-4 animate-bounce rounded-full border-2 border-white bg-sandstone" />
      </button>
    );
  }

  return (
    <div
      ref={panelRef}
      className={cn(
        'pointer-events-auto fixed z-[70] flex w-[400px] flex-col overflow-hidden rounded-[6px] border shadow-2xl transition-[height,background-color,border-color] duration-300 backdrop-blur-2xl',
        isMinimized ? 'h-20' : 'h-[600px]',
        isDark
          ? 'border-white/10 bg-[#0b111c]/95 text-slate-100'
          : 'border-slate-900/10 bg-white/[0.96] text-slate-900 shadow-slate-900/15'
      )}
      style={{ left: position.x, top: position.y }}
    >
      <div
        onPointerDown={startDrag}
        className={cn(
          'flex cursor-move items-center justify-between p-5',
          isDark ? 'bg-slate' : 'bg-[#f4efe4] border-b border-slate-900/10'
        )}
      >
        <div className="flex items-center gap-3">
          <div className={cn('flex h-10 w-10 items-center justify-center rounded-xl', isDark ? 'bg-white/10' : 'bg-white')}>
            <Bot className={cn('h-6 w-6', isDark ? 'text-sandstone' : 'text-teal-700')} />
          </div>
          <div className="flex flex-col">
            <span className={cn('font-serif font-bold leading-none', isDark ? 'text-white' : 'text-slate-900')}>智能研判助手</span>
            <span className={cn('mt-1 text-[10px] uppercase tracking-widest', isDark ? 'text-white/40' : 'text-slate-500')}>
              AI Assistant · 可拖拽
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <GripHorizontal className={cn('h-4 w-4', isDark ? 'text-white/30' : 'text-slate-400')} />
          <button
            onClick={() => setIsMinimized(!isMinimized)}
            className={cn('rounded-lg p-2 transition-colors', isDark ? 'text-white/60 hover:bg-white/10' : 'text-slate-500 hover:bg-slate-900/5')}
          >
            {isMinimized ? <Maximize2 className="h-4 w-4" /> : <Minimize2 className="h-4 w-4" />}
          </button>
          <button
            onClick={() => setIsOpen(false)}
            className={cn('rounded-lg p-2 transition-colors', isDark ? 'text-white/60 hover:bg-white/10' : 'text-slate-500 hover:bg-slate-900/5')}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {!isMinimized && (
        <>
          <div ref={scrollRef} className={cn('flex flex-1 flex-col gap-6 overflow-y-auto p-6', isDark ? 'bg-black/15' : 'bg-slate-50/70')}>
            {messages.map((msg, index) => (
              <div
                key={`${msg.time}-${index}`}
                className={cn(
                  'flex max-w-[85%] flex-col animate-in fade-in slide-in-from-bottom-2 duration-300',
                  msg.role === 'user' ? 'ml-auto items-end' : 'mr-auto items-start'
                )}
              >
                <div
                  className={cn(
                    'rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm',
                    msg.role === 'user'
                      ? 'rounded-tr-none bg-slate text-white'
                      : isDark
                        ? 'rounded-tl-none border border-white/10 bg-white/[0.075] text-slate-100'
                        : 'rounded-tl-none border border-slate-900/10 bg-white text-slate-700'
                  )}
                >
                  {msg.content}
                </div>
                <span className={cn('mt-1 text-[10px] font-bold', isDark ? 'text-slate/30' : 'text-slate-400')}>{msg.time}</span>
              </div>
            ))}
            {loading && (
              <div className={cn('flex items-center gap-3 animate-pulse', isDark ? 'text-slate/30' : 'text-slate-500')}>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span className="font-serif text-xs italic">正在研判中...</span>
              </div>
            )}
          </div>

          <div className={cn('border-t p-5', isDark ? 'border-white/10 bg-white/[0.055]' : 'border-slate-900/10 bg-white')}>
            <div className="relative flex items-center">
              <input
                type="text"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => event.key === 'Enter' && handleSend()}
                placeholder="询问预测结论、变量影响或报告摘要..."
                className={cn(
                  'w-full rounded-2xl border py-4 pl-6 pr-14 text-sm font-medium outline-none transition-all',
                  isDark
                    ? 'border-white/10 bg-black/25 text-slate-100 placeholder:text-slate-500 focus:border-cyan-300/30 focus:bg-black/35'
                    : 'border-slate-900/10 bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:bg-white'
                )}
              />
              <button
                onClick={handleSend}
                disabled={loading || !input.trim()}
                className="absolute right-2 rounded-xl bg-slate p-2.5 text-white transition-all hover:bg-sandstone disabled:opacity-50 disabled:hover:bg-slate"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
