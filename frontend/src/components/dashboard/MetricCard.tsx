import { TrendingUp, type LucideIcon } from 'lucide-react';

interface MetricCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  color: string;
  trend?: number;
  subtitle?: string;
}

export const MetricCard = ({ title, value, icon: Icon, color, trend, subtitle }: MetricCardProps) => (
  <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col gap-4 transition-all hover:shadow-xl hover:-translate-y-1">
    <div className="flex justify-between items-start">
      <div className={`p-3 rounded-2xl ${color} shadow-lg shadow-current/10`}>
        <Icon size={24} />
      </div>
      {trend !== undefined && trend !== 0 && (
        <div className={`flex items-center gap-1 text-[10px] font-black px-2 py-1 rounded-full ${trend > 0 ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/30' : 'bg-red-100 text-red-700 dark:bg-red-950/30'}`}>
          <TrendingUp size={12} className={trend > 0 ? '' : 'rotate-180'} />
          {Math.abs(trend)}%
        </div>
      )}
    </div>
    <div>
      <h3 className="text-slate-500 dark:text-slate-400 text-[10px] font-black uppercase tracking-widest">{title}</h3>
      <p className="text-3xl font-black text-slate-800 dark:text-white tracking-tighter mt-1">{value}</p>
      {subtitle && <p className="text-[10px] text-slate-400 font-medium mt-1">{subtitle}</p>}
    </div>
  </div>
);
