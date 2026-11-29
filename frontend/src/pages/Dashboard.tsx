import { useState, useEffect, useCallback } from 'react';
import { DollarSign, ShoppingCart, TrendingUp, AlertTriangle, Loader2, RefreshCw, LayoutDashboard, Banknote } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore';
import { listSales } from '../services/sales';
import { listProducts } from '../services/products';
import { getErrorMessage } from '../lib/errors';
import { toast } from '../store/useToastStore';
import { MetricCard } from '../components/dashboard/MetricCard';
import { RecentSales } from '../components/dashboard/RecentSales';
import { QuickActions } from '../components/dashboard/QuickActions';
import { computeDashboardMetrics, lastSevenDays, recentSales, type ChartPoint, type DashboardMetrics } from '../utils/dashboardMetrics';
import type { Sale } from '../types';

const EMPTY_METRICS: DashboardMetrics = {
  totalSales: 0, cashSales: 0, totalOrders: 0, lowStockItems: 0, averageTicket: 0, growth: 0,
};

const money = (value: number) => `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const Dashboard = () => {
  const navigate = useNavigate();
  const { profile, isLoading: authLoading } = useAuthStore();
  const role = profile?.role || 'cashier';
  const canSeeReports = role === 'admin' || role === 'supervisor';

  const [loading, setLoading] = useState(true);
  const [metrics, setMetrics] = useState<DashboardMetrics>(EMPTY_METRICS);
  const [chartData, setChartData] = useState<ChartPoint[]>([]);
  const [latestSales, setLatestSales] = useState<Sale[]>([]);

  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    try {
      const [sales, products] = await Promise.all([listSales(), listProducts()]);
      const now = new Date();
      setMetrics(computeDashboardMetrics(sales, products, now));
      setChartData(lastSevenDays(sales, now));
      setLatestSales(recentSales(sales));
    } catch (err) {
      console.error('Error loading dashboard:', err);
      toast.error(getErrorMessage(err, 'No se pudieron cargar las métricas'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (profile) fetchDashboardData();
    else setLoading(false);
  }, [profile, authLoading, fetchDashboardData]);

  if (authLoading || loading) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-4 animate-in fade-in duration-700">
          <div className="relative">
            <Loader2 className="animate-spin text-primary-600" size={56} strokeWidth={3} />
            <div className="absolute inset-0 flex items-center justify-center">
              <LayoutDashboard className="text-primary-600/30" size={20} />
            </div>
          </div>
          <p className="text-slate-500 dark:text-slate-400 font-bold uppercase text-[10px] tracking-[0.3em]">Sincronizando Métricas...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 lg:p-8 flex flex-col gap-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-900 dark:text-white tracking-tight uppercase flex items-center gap-3">
            Dashboard
            <span className="text-xs bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400 px-3 py-1 rounded-full tracking-widest font-black">{role.toUpperCase()}</span>
          </h1>
          <p className="text-slate-500 dark:text-slate-400 font-medium italic mt-1">Visión estratégica de tus operaciones diarias</p>
        </div>
        <div className="flex items-center gap-2 bg-white dark:bg-slate-900 p-1.5 rounded-2xl border dark:border-slate-800 shadow-sm">
          <button type="button" aria-label="Actualizar métricas" onClick={fetchDashboardData} className="p-2 text-slate-400 hover:text-primary-600 transition-colors"><RefreshCw size={18} /></button>
          <div className="h-4 w-[1px] bg-slate-200 dark:bg-slate-800 mx-1"></div>
          <span className="px-4 py-2 text-[10px] font-black text-slate-500 uppercase tracking-widest">Resumen Actualizado</span>
        </div>
      </div>

      {/* Indicadores */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <MetricCard title="Ventas Totales" value={money(metrics.totalSales)} icon={DollarSign}
          color="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300" trend={metrics.growth} subtitle="Todos los métodos de pago" />
        <MetricCard title="Ventas en Efectivo" value={money(metrics.cashSales)} icon={Banknote}
          color="bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400" subtitle="Solo dinero físico en caja" />
        <MetricCard title="Transacciones" value={metrics.totalOrders} icon={ShoppingCart}
          color="bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400" subtitle="Ventas completadas" />
        <MetricCard title="Alertas de Stock" value={metrics.lowStockItems} icon={AlertTriangle}
          color="bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400" subtitle="Productos bajo el mínimo" />
        <MetricCard title="Ticket Medio" value={money(metrics.averageTicket)} icon={TrendingUp}
          color="bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400" subtitle="Promedio por transacción" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
        {/* Gráfica semanal */}
        <div className="xl:col-span-2 bg-white dark:bg-slate-900 p-8 rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-sm transition-all hover:shadow-xl">
          <div className="mb-8">
            <h3 className="font-black text-slate-800 dark:text-white uppercase tracking-widest text-xs flex items-center gap-2">
              <span className="w-2 h-2 bg-primary-600 rounded-full animate-pulse"></span>
              Tendencia Semanal
            </h3>
            <p className="text-[10px] text-slate-400 font-medium mt-1">Comparativa de ingresos de los últimos 7 días</p>
          </div>
          <div className="h-72 lg:h-80 w-full overflow-hidden">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" opacity={0.3} />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 'bold' }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 'bold' }} dx={-10} />
                <Tooltip
                  contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)', background: '#0f172a', color: '#fff' }}
                  itemStyle={{ color: '#3b82f6', fontSize: '12px', fontWeight: '900', textTransform: 'uppercase' }}
                  labelStyle={{ color: '#94a3b8', marginBottom: '4px', fontSize: '10px' }}
                />
                <Area type="monotone" dataKey="sales" stroke="#3b82f6" strokeWidth={4} fillOpacity={1} fill="url(#colorSales)" animationDuration={1500} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <RecentSales sales={latestSales} onOpenReports={canSeeReports ? () => navigate('/reports') : undefined} />
      </div>

      <QuickActions role={role} onNavigate={navigate} />
    </div>
  );
};

export default Dashboard;
