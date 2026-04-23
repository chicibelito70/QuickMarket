import React, { useState, useEffect } from 'react';
import { DollarSign, ShoppingCart, Package, TrendingUp, AlertTriangle, Loader2, Users } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { supabase } from '../lib/supabase';

import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore';

const Dashboard = () => {
  const navigate = useNavigate();
  const { profile } = useAuthStore();
  const role = profile?.role || 'cashier';

  const [loading, setLoading] = useState(true);
  const [metrics, setMetrics] = useState({
    totalSales: 0,
    totalOrders: 0,
    lowStockItems: 0,
    growth: 0
  });
  const [chartData, setChartData] = useState<any[]>([]);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const { data: salesData, error: salesError } = await supabase
        .from('sales')
        .select('total_amount, created_at');

      if (salesError) throw salesError;

      const totalValue = salesData.reduce((acc, curr) => acc + (curr.total_amount || 0), 0);
      const ordersCount = salesData.length;

      const { data: productsData, error: productsError } = await supabase
        .from('products')
        .select('stock, min_stock');

      if (productsError) throw productsError;
      
      const lowStockCount = productsData.filter(p => p.stock <= (p.min_stock || 10)).length;

      // Helper to get ISO date string in a specific timezone (America/Santo_Domingo)
      const getTZDate = (offset = 0) => {
        const d = new Date();
        d.setDate(d.getDate() - offset);
        return new Intl.DateTimeFormat('en-CA', { 
          timeZone: 'America/Santo_Domingo',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit'
        }).format(d);
      };

      const today = getTZDate(0);
      const yesterdayStr = getTZDate(1);

      const salesToday = salesData
        .filter(s => {
          const sDate = new Date(s.created_at).toLocaleString('en-CA', { timeZone: 'America/Santo_Domingo' }).split(',')[0];
          return sDate === today;
        })
        .reduce((acc, curr) => acc + curr.total_amount, 0);

      const salesYesterday = salesData
        .filter(s => {
          const sDate = new Date(s.created_at).toLocaleString('en-CA', { timeZone: 'America/Santo_Domingo' }).split(',')[0];
          return sDate === yesterdayStr;
        })
        .reduce((acc, curr) => acc + curr.total_amount, 0);

      const last7Days = Array.from({ length: 7 }, (_, i) => getTZDate(6 - i));

      const processedChartData = last7Days.map(date => {
        const dayTotal = salesData
          .filter(s => {
            const sDate = new Date(s.created_at).toLocaleString('en-CA', { timeZone: 'America/Santo_Domingo' }).split(',')[0];
            return sDate === date;
          })
          .reduce((acc, curr) => acc + curr.total_amount, 0);
        
        return {
          name: new Date(date + 'T12:00:00').toLocaleDateString('es-DO', { weekday: 'short', timeZone: 'America/Santo_Domingo' }),
          sales: dayTotal
        };
      });

      let growthVal = 0;
      if (salesYesterday > 0) {
        growthVal = ((salesToday - salesYesterday) / salesYesterday) * 100;
      } else if (salesToday > 0) {
        growthVal = 100; // 100% growth if we had nothing yesterday
      }

      setMetrics({
        totalSales: totalValue,
        totalOrders: ordersCount,
        lowStockItems: lowStockCount,
        growth: parseFloat(growthVal.toFixed(1))
      });
      setChartData(processedChartData);

    } catch (err) {
      console.error('Error loading dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="animate-spin text-primary-600" size={48} />
          <p className="text-slate-500 dark:text-slate-400 font-medium tracking-wide">Analizando métricas...</p>
        </div>
      </div>
    );
  }

  const MetricCard = ({ title, value, icon: Icon, color, trend }: any) => (
    <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col gap-4 transition-all hover:shadow-md">
      <div className="flex justify-between items-start">
        <div className={`p-3 rounded-xl ${color}`}>
          <Icon size={24} />
        </div>
        {trend !== undefined && trend !== 0 && (
          <span className={`text-xs font-bold px-2 py-1 rounded-full ${trend > 0 ? 'bg-green-100 text-green-700 dark:bg-green-950/30' : 'bg-red-100 text-red-700 dark:bg-red-950/30'}`}>
            {trend > 0 ? '+' : ''}{trend}%
          </span>
        )}
      </div>
      <div>
        <h3 className="text-slate-500 dark:text-slate-400 text-sm font-medium">{title}</h3>
        <p className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">{value}</p>
      </div>
    </div>
  );

  return (
    <div className="p-4 lg:p-8 flex flex-col gap-8 transition-colors duration-300">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-900 dark:text-white tracking-tight uppercase">Dashboard</h1>
          <p className="text-slate-500 dark:text-slate-400 font-medium italic">Resumen general de las operaciones</p>
        </div>
        <div className="flex items-center gap-2 bg-white dark:bg-slate-900 p-1 rounded-xl border dark:border-slate-800 shadow-sm">
          <button className="px-4 py-2 bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-400 rounded-lg text-sm font-bold tracking-wider">HOY</button>
          <button className="px-4 py-2 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 rounded-lg text-sm font-medium">SEMANA</button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <MetricCard 
          title="Ventas Hoy" 
          value={`$${metrics.totalSales.toLocaleString('en-US', { minimumFractionDigits: 2 })}`} 
          icon={DollarSign} 
          color="bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400"
          trend={metrics.growth}
        />
        <MetricCard 
          title="Transacciones" 
          value={metrics.totalOrders} 
          icon={ShoppingCart} 
          color="bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400"
        />
        <MetricCard 
          title="Stock Bajo" 
          value={metrics.lowStockItems} 
          icon={AlertTriangle} 
          color="bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400"
        />
        <MetricCard 
          title="Promedio Venta" 
          value={`$${(metrics.totalOrders > 0 ? metrics.totalSales / metrics.totalOrders : 0).toFixed(2)}`} 
          icon={TrendingUp} 
          color="bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400"
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
        {/* Sales Chart */}
        <div className="xl:col-span-2 bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xl shadow-slate-200/50 dark:shadow-none transition-all">
          <div className="flex items-center justify-between mb-6">
            <h3 className="font-black text-slate-800 dark:text-white uppercase tracking-widest text-sm flex items-center gap-2">
              <span className="w-2 h-2 bg-primary-600 rounded-full"></span>
              Tendencia de Ventas
            </h3>
            <button 
              onClick={() => navigate('/reports')}
              className="text-xs font-bold text-primary-600 dark:text-primary-400 hover:underline"
            >
              Ver Detalle
            </button>
          </div>
          <div className="h-64 lg:h-80 w-full overflow-hidden">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" opacity={0.5} />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 10}} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 10}} dx={-10} />
                <Tooltip 
                  contentStyle={{borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)', background: '#1e293b', color: '#fff'}}
                  itemStyle={{color: '#fff', fontSize: '12px', fontWeight: 'bold'}}
                />
                <Area type="monotone" dataKey="sales" stroke="#2563eb" strokeWidth={4} fillOpacity={1} fill="url(#colorSales)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="flex flex-col gap-6">
          <div className="bg-slate-900 p-8 rounded-3xl text-white shadow-2xl shadow-primary-900/20 relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-primary-600/20 rounded-full -mr-16 -mt-16 group-hover:scale-150 transition-transform duration-700"></div>
            <h3 className="text-xl font-bold mb-2 relative z-10">Inventario</h3>
            <p className="text-slate-400 text-sm mb-6 relative z-10 font-medium">Controla el stock y productos en tiempo real.</p>
            <button 
              onClick={() => navigate('/inventory')}
              className="w-full bg-white text-slate-900 py-3 rounded-xl font-black text-sm uppercase tracking-widest hover:bg-primary-50 transition-colors relative z-10"
            >
              Gestionar
            </button>
          </div>

          <div className="bg-white dark:bg-slate-900 p-6 lg:p-8 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xl shadow-slate-200/50 dark:shadow-none group hover:border-primary-500 transition-all">
            <h3 className="text-xl font-bold mb-2 text-slate-800 dark:text-white uppercase tracking-tighter">Reportes</h3>
            <p className="text-slate-500 dark:text-slate-400 text-sm mb-6 font-medium">Analiza el rendimiento general del negocio.</p>
            <button 
              onClick={() => navigate('/reports')}
              className="w-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 py-3 rounded-xl font-black text-sm uppercase tracking-widest hover:bg-primary-600 hover:text-white transition-all shadow-inner"
            >
              Consultar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
