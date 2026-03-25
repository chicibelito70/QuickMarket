import React, { useState, useEffect } from 'react';
import { DollarSign, ShoppingCart, Package, TrendingUp, AlertTriangle, Loader2 } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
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
      // Fetch Total Sales and Orders
      const { data: salesData, error: salesError } = await supabase
        .from('sales')
        .select('total_amount, created_at');

      if (salesError) throw salesError;

      const totalValue = salesData.reduce((acc, curr) => acc + (curr.total_amount || 0), 0);
      const ordersCount = salesData.length;

      // Fetch Low Stock Count - Using min_stock comparison for better accuracy
      const { data: productsData, error: productsError } = await supabase
        .from('products')
        .select('stock, min_stock');

      if (productsError) throw productsError;
      
      const lowStockCount = productsData.filter(p => p.stock <= (p.min_stock || 10)).length;

      // Prepare Chart Data (last 7 days)
      const last7Days = Array.from({ length: 7 }, (_, i) => {
        const date = new Date();
        date.setDate(date.getDate() - (6 - i));
        return date.toISOString().split('T')[0];
      });

      const processedChartData = last7Days.map(date => {
        const dayTotal = salesData
          .filter(s => s.created_at.startsWith(date))
          .reduce((acc, curr) => acc + curr.total_amount, 0);
        
        return {
          name: new Date(date).toLocaleDateString('es-ES', { weekday: 'short' }),
          ventas: dayTotal
        };
      });

      setMetrics({
        totalSales: totalValue,
        totalOrders: ordersCount,
        lowStockItems: lowStockCount,
        growth: 12.5 // Placeholder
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
        {trend && (
          <span className={`text-xs font-bold px-2 py-1 rounded-full ${trend > 0 ? 'bg-green-100 text-green-700 dark:bg-green-950/30' : 'bg-red-100 text-red-700'}`}>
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
    <div className="p-4 lg:p-8 flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white leading-tight uppercase tracking-tight">Métricas de Rendimiento</h1>
        <p className="text-slate-500 dark:text-slate-400 text-sm font-medium italic">Resumen general de las operaciones</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <MetricCard 
          title="Ventas Totales" 
          value={`$${metrics.totalSales.toLocaleString('en-US', { minimumFractionDigits: 2 })}`} 
          icon={DollarSign} 
          color="bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400"
          trend={12}
        />
        <MetricCard 
          title="Transacciones" 
          value={metrics.totalOrders} 
          icon={ShoppingCart} 
          color="bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400"
          trend={5}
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col gap-6 transition-colors duration-300">
          <div className="flex justify-between items-center">
            <h3 className="font-bold text-slate-800 dark:text-white text-lg tracking-tight uppercase text-xs tracking-widest">Ventas de la Semana</h3>
            {(role === 'admin' || role === 'supervisor') && (
              <button 
                onClick={() => navigate('/reports')}
                className="text-primary-600 dark:text-primary-400 text-xs font-black hover:underline uppercase tracking-tighter"
              >
                Ver reporte completo
              </button>
            )}
          </div>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" className="dark:opacity-10" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 10}} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 10}} />
                <Tooltip 
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', background: '#1e293b', color: '#fff' }}
                  labelStyle={{ fontWeight: 'bold' }}
                />
                <Line 
                  type="monotone" 
                  dataKey="ventas" 
                  stroke="#2563eb" 
                  strokeWidth={4} 
                  dot={{ r: 4, fill: '#2563eb', strokeWidth: 2, stroke: '#fff' }}
                  activeDot={{ r: 6, strokeWidth: 0 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col gap-6 transition-colors duration-300">
          <h3 className="font-bold text-slate-800 dark:text-white text-lg tracking-tight uppercase text-xs tracking-widest">Alertas de Inventario</h3>
          <div className="flex flex-col gap-4">
            {metrics.lowStockItems > 0 ? (
              <div className="p-4 bg-red-50 dark:bg-red-950/20 border border-red-100 dark:border-red-900/30 rounded-xl flex items-center gap-4">
                <AlertTriangle className="text-red-600 dark:text-red-400 shrink-0" size={24} />
                <div>
                  <p className="text-red-800 dark:text-red-200 font-bold text-sm">Productos críticos</p>
                  <p className="text-red-600 dark:text-red-400 text-xs">Tienes {metrics.lowStockItems} productos con stock bajo.</p>
                </div>
              </div>
            ) : (
              <div className="p-4 bg-green-50 dark:bg-green-950/20 border border-green-100 dark:border-green-900/30 rounded-xl flex items-center gap-4">
                <Package className="text-green-600 dark:text-green-400 shrink-0" size={24} />
                <div>
                  <p className="text-green-800 dark:text-green-200 font-bold text-sm">Stock Saludable</p>
                  <p className="text-green-600 dark:text-green-400 text-xs">Todos tus productos tienen inventario suficiente.</p>
                </div>
              </div>
            )}
            
            {(role === 'admin' || role === 'supervisor') && (
              <button 
                onClick={() => navigate('/inventory')}
                className="w-full py-3.5 text-slate-600 dark:text-slate-400 text-[10px] font-black uppercase border border-slate-200 dark:border-slate-800 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-all mt-2 tracking-widest"
              >
                Ver Todo el Inventario
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
