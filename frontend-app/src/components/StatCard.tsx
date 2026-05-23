import React from 'react';
import { LucideIcon } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface StatCardProps {
  label: string;
  value: string | number;
  suffix?: string;
  delta?: string;
  trend?: string;
  trendType?: 'up' | 'down' | 'neutral' | string;
  icon?: LucideIcon;
  tone?: string;
  className?: string;
}

export default function StatCard({ label, value, suffix = '', delta, trend, icon: Icon, tone = 'text-cyan-200', className }: StatCardProps) {
  const caption = delta ?? trend;
  return (
    <Card className={cn("bg-card/50 border-primary/5 hover:border-primary/20 transition-all duration-300 group backdrop-blur-md", className)}>
      <CardContent className="p-6">
        <div className="flex justify-between items-start">
          <div className="p-2 rounded-lg bg-primary/5 group-hover:bg-primary/10 transition-colors">
            {Icon && <Icon className={cn("w-6 h-6", tone)} />}
          </div>
          {caption && (
            <div className="text-[10px] font-bold text-primary bg-primary/10 px-2 py-1 rounded">
              {caption}
            </div>
          )}
        </div>
        <div className="mt-4">
          <p className="text-sm text-muted-foreground">{label}</p>
          <h3 className="text-2xl font-bold text-foreground dark:text-white tracking-tight">{value}{suffix}</h3>
        </div>
      </CardContent>
    </Card>
  );
}
