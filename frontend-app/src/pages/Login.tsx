import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Loader2, LogIn, ShieldCheck, MapPin, Moon, Sun } from 'lucide-react';
import ChinaMap from '@/components/ChinaMap';
import { login } from '@/lib/api';
import { useTheme } from '@/lib/theme';

interface LoginProps {
  onLogin: (user: any) => void;
}

export default function Login({ onLogin }: LoginProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const { isDark, toggleTheme } = useTheme('light');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoggingIn(true);

    try {
      const result = await login(username, password);
      setIsSuccess(true);
      await new Promise(resolve => setTimeout(resolve, 1000));
      // 等待onLogin完成（它会刷新用户信息）
      await onLogin(result.user);
    } catch (error) {
      console.error('Login failed:', error);
      alert('登录失败，请检查用户名和密码');
      setIsLoggingIn(false);
    }
  };

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-background">
      <button
        type="button"
        onClick={toggleTheme}
        className="absolute right-6 top-6 z-20 inline-flex items-center gap-2 rounded-lg border border-primary/20 bg-background/75 px-4 py-2 text-sm font-semibold text-primary shadow-lg shadow-primary/10 backdrop-blur-xl transition-colors hover:bg-primary/10"
      >
        {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        {isDark ? '亮色主题' : '暗色主题'}
      </button>

      {/* Background Map Section */}
      <div className="absolute inset-0 w-full h-full overflow-hidden">
        <div className="absolute inset-y-0 -left-[18%] w-[136%] opacity-75 sm:-left-[12%] sm:w-[112%] lg:-left-[6%] lg:w-[78%] lg:opacity-90">
          <ChinaMap isSuccess={isSuccess} isDark={isDark} />
        </div>
        <div className="absolute inset-0 bg-gradient-to-r from-background/5 via-background/35 to-background pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-background to-transparent pointer-events-none" />
      </div>

      {/* Login Form Section */}
      <div className="z-10 flex w-full max-w-7xl justify-center px-6 sm:px-8 lg:justify-end">
        <motion.div
          initial={{ opacity: 0, x: 50 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="w-full max-w-md"
        >
          <Card className="border-primary/20 bg-background/80 backdrop-blur-xl shadow-2xl shadow-primary/10">
            <CardHeader className="space-y-1 text-center">
              <div className="flex justify-center mb-4">
                <div className="p-3 rounded-full bg-primary/10 border border-primary/20">
                  <ShieldCheck className="w-8 h-8 text-primary" />
                </div>
              </div>
              <CardTitle className="text-3xl font-bold tracking-tight text-primary">
                MSTF-Informer
              </CardTitle>
              <CardDescription className="text-muted-foreground">
                西北气候预测平台 · 深度研判系统
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Input
                    type="text"
                    placeholder="管理员账号"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="bg-background/50 border-primary/20 focus-visible:ring-primary"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Input
                    type="password"
                    placeholder="访问密钥"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="bg-background/50 border-primary/20 focus-visible:ring-primary"
                    required
                  />
                </div>
                <Button
                  type="submit"
                  className="w-full bg-primary text-primary-foreground hover:bg-primary/90 font-bold py-6 transition-all duration-300"
                  disabled={isLoggingIn}
                >
                  {isLoggingIn ? (
                    <span className="flex items-center gap-2">
                      <Loader2 className="h-5 w-5 animate-spin" />
                      正在进入平台
                    </span>
                  ) : (
                    <span className="flex items-center gap-2">
                      进入平台 <LogIn className="w-5 h-5" />
                    </span>
                  )}
                </Button>
              </form>

              <div className="mt-6 pt-6 border-t border-primary/10 flex justify-between items-center text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> 西北五省气象数据中心
                </span>
                <span>v2.4.0-MSTF</span>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Success Overlay */}
      <AnimatePresence>
        {isSuccess && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-background flex items-center justify-center"
          >
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="text-center"
            >
              <div className="text-4xl font-bold text-primary mb-4 tracking-widest">系统初始化中</div>
              <div className="w-64 h-1 bg-primary/20 rounded-full overflow-hidden mx-auto">
                <motion.div
                  initial={{ x: "-100%" }}
                  animate={{ x: "100%" }}
                  transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
                  className="w-full h-full bg-primary shadow-[0_0_15px_rgba(247,166,26,0.8)]"
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
