import { useState, useEffect } from 'react';
import { DollarSign, ShoppingCart, TrendingUp, AlertTriangle, Loader2, type LucideIcon } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import React, { useState, useEffect } from 'react';
import { DollarSign, ShoppingCart, Package, TrendingUp, AlertTriangle, Loader2, Users, ArrowRight, Receipt, User, LayoutDashboard, Banknote } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { supabase } from '../lib/supabase';
import { useNavigate } from 'react-router-dom';
import { listSales } from '../services/sales';
import { isLowStock, listProducts } from '../services/products';

interface ChartPoint {
  name: string;
  sales: number;
}

interface MetricCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  color: string;
  trend?: number;
}

const MetricCard = ({ title, value, icon: Icon, color, trend }: MetricCardProps) => (
  <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col gap-4 transition-all hover:shadow-md">
    <div className="flex justify-between items-start">
      <div className={`p-3 rounded-xl ${color}`}>
        <Icon size={24} />
      </div>
      {trend && (
        <span className={`text-xs font-bold px-2 py-1 rounded-full ${trend > 0 ? 'bg-green-100 text-green-700 dark:bg-green-950/30' : 'bg-red-100 text-red-700'}`}>
          +{trend}%
        </span>
      )}
    </div>
    <div>
      <h3 className="text-slate-500 dark:text-slate-400 text-sm font-medium">{title}</h3>
      <p className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">{value}</p>
    </div>
  </div>
);

const Dashboard = () => {
  const navigate = useNavigate();

  const { profile, isLoading: authLoading } = useAuthStore();
  const role = profile?.role || 'cashier';
  const [loading, setLoading] = useState(true);
  const [metrics, setMetrics] = useState({
    totalSales: 0,
    cashSales: 0,
    totalOrders: 0,
    lowStockItems: 0,
    growth: 0
  });
  const [chartData, setChartData] = useState<ChartPoint[]>([]);
  const [chartData, setChartData] = useState<any[]>([]);
  const [recentSales, setRecentSales] = useState<any[]>([]);

  // 1. Removed role-based Redirection to allow Cashiers to see the Dashboard
  
  // 2. Data Fetching
  useEffect(() => {
    if (!authLoading) {
      if (profile) {
        fetchDashboardData();
      } else {
        setLoading(false); // No profile found, stop loading spinner
      }
    }
  }, [profile, authLoading]);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const salesData = await listSales();

      const totalValue = salesData.reduce((acc, curr) => acc + curr.total_amount, 0);
      const ordersCount = salesData.length;

      const productsData = await listProducts();
      const lowStockCount = productsData.filter(isLowStock).length;
      // Get all sales for general metrics
      const { data: salesData, error: salesError } = await supabase
        .from('sales')
        .select('*, profiles(full_name)');

      if (salesError) throw salesError;

      // Recent Sales (Top 5)
      const sortedSales = [...(salesData || [])].sort((a, b) => 
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
      setRecentSales(sortedSales.slice(0, 5));

      const totalValue = salesData.reduce((acc, curr) => acc + (Number(curr.total_amount) || 0), 0);
      const cashOnlyValue = salesData
        .filter(s => s.payment_method === 'cash')
        .reduce((acc, curr) => acc + (Number(curr.total_amount) || 0), 0);
      const ordersCount = salesData.length;

      // Low Stock detection
      const { data: productsData, error: productsError } = await supabase
        .from('products')
        .select('stock, min_stock');

      if (productsError) throw productsError;
      
      const lowStockCount = productsData.filter(p => (Number(p.stock) || 0) <= (Number(p.min_stock) || 10)).length;

      // Robust Date Filtering for Growth Metric
      const getISOFormattedDate = (offset = 0) => {
        const d = new Date();
        d.setDate(d.getDate() - offset);
        // Using locale string but forcing format that's predictable (YYYY-MM-DD)
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
      };

      const today = getISOFormattedDate(0);
      const yesterday = getISOFormattedDate(1);

      const getSalesTotalForDate = (dateStr: string) => {
        return salesData
          .filter(s => s.created_at.split('T')[0] === dateStr)
          .reduce((acc, curr) => acc + (Number(curr.total_amount) || 0), 0);
      };

      const salesToday = getSalesTotalForDate(today);
      const salesYesterday = getSalesTotalForDate(yesterday);

      // Last 7 Days for Chart
      const last7Days = Array.from({ length: 7 }, (_, i) => getISOFormattedDate(6 - i));
      const processedChartData = last7Days.map(date => ({
        name: new Date(date + 'T12:00:00').toLocaleDateString('es-DO', { weekday: 'short' }),
        sales: getSalesTotalForDate(date)
      }));

      // Growth calculation
      let growthVal = 0;
      if (salesYesterday > 0) {
        growthVal = ((salesToday - salesYesterday) / salesYesterday) * 100;
      } else if (salesToday > 0) {
        growthVal = 100;
      }

      setMetrics({
        totalSales: totalValue,
        cashSales: cashOnlyValue,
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


  const MetricCard = ({ title, value, icon: Icon, color, trend, subtitle }: any) => (
    <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col gap-4 transition-all hover:shadow-xl hover:-translate-y-1">
      <div className="flex justify-between items-start">
        <div className={`p-3 rounded-2xl ${color} shadow-lg shadow-current/10`}>
          <Icon size={24} />
        </div>
        {trend !== undefined && trend !== 0 && (
          <div className={`flex items-center gap-1 text-[10px] font-black px-2 py-1 rounded-full ${trend > 0 ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/30' : 'bg-red-100 text-red-700 dark:bg-red-950/30'}`}>
            {trend > 0 ? <TrendingUp size={12}/> : <TrendingUp size={12} className="rotate-180"/>}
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

  return (
    <div className="p-4 lg:p-8 flex flex-col gap-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-900 dark:text-white tracking-tight uppercase flex items-center gap-3">
             Dashboard
             <span className="text-xs bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400 px-3 py-1 rounded-full tracking-widest font-black">{role.toUpperCase()}</span>
          </h1>
          <p className="text-slate-500 dark:text-slate-400 font-medium italic mt-1">Visión estratégica de tus operaciones diarias</p>
        </div>
        <div className="flex items-center gap-2 bg-white dark:bg-slate-900 p-1.5 rounded-2xl border dark:border-slate-800 shadow-sm">
          <button onClick={fetchDashboardData} className="p-2 text-slate-400 hover:text-primary-600 transition-colors"><ArrowRight size={20} className="rotate-[-90deg]"/></button>
          <div className="h-4 w-[1px] bg-slate-200 dark:bg-slate-800 mx-1"></div>
          <span className="px-4 py-2 text-[10px] font-black text-slate-500 uppercase tracking-widest">Resumen Actualizado</span>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <MetricCard 
          title="Ventas Totales" 
          value={`$${metrics.totalSales.toLocaleString('en-US', { minimumFractionDigits: 2 })}`} 
          icon={DollarSign} 
          color="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
          trend={metrics.growth}
          subtitle="Todos los métodos de pago"
        />
        <MetricCard 
          title="Ventas en Efectivo" 
          value={`$${metrics.cashSales.toLocaleString('en-US', { minimumFractionDigits: 2 })}`} 
          icon={Banknote} 
          color="bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400"
          subtitle="Solo dinero físico en caja"
        />
        <MetricCard 
          title="Transacciones" 
          value={metrics.totalOrders} 
          icon={ShoppingCart} 
          color="bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400"
          subtitle="Ventas completadas"
        />
        <MetricCard 
          title="Alertas de Stock" 
          value={metrics.lowStockItems} 
          icon={AlertTriangle} 
          color="bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400"
          subtitle="Productos bajo el mínimo"
        />
        <MetricCard 
          title="Ticket Medio" 
          value={`$${(metrics.totalOrders > 0 ? metrics.totalSales / metrics.totalOrders : 0).toFixed(2)}`} 
          icon={TrendingUp} 
          color="bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400"
          subtitle="Promedio por transacción"
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
        {/* Sales Chart */}
        <div className="xl:col-span-2 bg-white dark:bg-slate-900 p-8 rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-sm transition-all hover:shadow-xl">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h3 className="font-black text-slate-800 dark:text-white uppercase tracking-widest text-xs flex items-center gap-2">
                <span className="w-2 h-2 bg-primary-600 rounded-full animate-pulse"></span>
                Tendencia Semanal
              </h3>
              <p className="text-[10px] text-slate-400 font-medium mt-1">Comparativa de ingresos de los últimos 7 días</p>
            </div>
          </div>
          <div className="h-72 lg:h-80 w-full overflow-hidden">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" opacity={0.3} />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 10, fontWeight: 'bold'}} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 10, fontWeight: 'bold'}} dx={-10} />
                <Tooltip 
                  contentStyle={{borderRadius: '16px', border: 'none', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)', background: '#0f172a', color: '#fff'}}
                  itemStyle={{color: '#3b82f6', fontSize: '12px', fontWeight: '900', textTransform: 'uppercase'}}
                  labelStyle={{color: '#94a3b8', marginBottom: '4px', fontSize: '10px'}}
                />
                <Area type="monotone" dataKey="sales" stroke="#3b82f6" strokeWidth={4} fillOpacity={1} fill="url(#colorSales)" animationDuration={1500} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Recent Sales Table */}
        <div className="bg-white dark:bg-slate-900 p-8 rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col gap-6">
           <div className="flex justify-between items-center">
              <h3 className="font-black text-slate-800 dark:text-white uppercase tracking-widest text-xs">Ventas Recientes</h3>
              {(role === 'admin' || role === 'supervisor') && (
                <button 
                  onClick={() => navigate('/reports')}
                  className="p-2 bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-400 hover:text-primary-600 transition-colors"
                ><ArrowRight size={18}/></button>
              )}
           </div>
           
           <div className="flex flex-col gap-4">
              {recentSales.map((sale) => (
                <div key={sale.id} className="flex items-center gap-4 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 hover:border-primary-200 dark:hover:border-primary-900 transition-all group">
                   <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 group-hover:bg-primary-100 dark:group-hover:bg-primary-900/30 group-hover:text-primary-600 transition-colors">
                      <Receipt size={20} />
                   </div>
                   <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-slate-800 dark:text-slate-200 truncate">{sale.customer_name || 'Venta Mostrador'}</p>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">{new Date(sale.created_at).toLocaleTimeString('es-DO', {hour: '2-digit', minute: '2-digit'})} · {sale.payment_method}</p>
                   </div>
                   <div className="text-right">
                      <p className="text-sm font-black text-slate-900 dark:text-white">${Number(sale.total_amount).toFixed(2)}</p>
                   </div>
                </div>
              ))}
              
              {recentSales.length === 0 && (
                <div className="flex flex-col items-center py-12 text-slate-400 gap-3">
                   <ShoppingCart size={32} strokeWidth={1} />
                   <p className="text-xs font-bold uppercase tracking-widest">Sin ventas hoy</p>
                </div>
              )}
           </div>

           {(role === 'admin' || role === 'supervisor') && (
            <button 
              onClick={() => navigate('/reports')}
              className="mt-2 w-full py-4 text-[10px] font-black text-primary-600 dark:text-primary-400 hover:bg-primary-50 dark:hover:bg-primary-950/20 rounded-2xl transition-all uppercase tracking-[0.2em]"
            >
              Ver Reporte Completo
            </button>
           )}
        </div>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {(role === 'admin' || role === 'supervisor') && (
            <div className="bg-gradient-to-br from-primary-600 to-blue-700 p-8 rounded-[2rem] text-white shadow-xl shadow-primary-500/20 relative overflow-hidden group">
               <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16 group-hover:scale-150 transition-transform duration-700"></div>
               <h3 className="text-xl font-black mb-1 relative z-10 flex items-center gap-2">Inventario <Package size={20}/></h3>
               <p className="text-primary-100 text-xs mb-6 relative z-10 font-medium opacity-80">Gestión de stock en tiempo real.</p>
               <button onClick={() => navigate('/inventory')} className="bg-white text-primary-600 px-6 py-3 rounded-xl font-black text-xs uppercase tracking-widest hover:shadow-lg transition-all active:scale-95">Gestionar Ahora</button>
            </div>
          )}

          <div className="bg-white dark:bg-slate-900 p-8 rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-sm group hover:border-emerald-500 transition-all cursor-pointer" onClick={() => navigate('/billing')}>
             <div className="flex justify-between items-start mb-6">
                <div className="p-3 rounded-2xl bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 transition-transform group-hover:scale-110">
                   <ShoppingCart size={24} />
                </div>
                <ArrowRight size={20} className="text-slate-300 group-hover:text-emerald-500 group-hover:translate-x-1 transition-all" />
             </div>
             <h3 className="text-lg font-black text-slate-800 dark:text-white uppercase tracking-tighter">Nueva Factura</h3>
             <p className="text-slate-500 dark:text-slate-400 text-xs font-medium mt-1">Acceso rápido al punto de venta.</p>
          </div>

          {role === 'admin' && (
            <div className="bg-white dark:bg-slate-900 p-8 rounded-[2rem] border border-slate-200 dark:border-slate-800 shadow-sm group hover:border-purple-500 transition-all cursor-pointer" onClick={() => navigate('/employees')}>
               <div className="flex justify-between items-start mb-6">
                  <div className="p-3 rounded-2xl bg-purple-100 dark:bg-purple-900/30 text-purple-600 transition-transform group-hover:scale-110">
                     <Users size={24} />
                  </div>
                  <ArrowRight size={20} className="text-slate-300 group-hover:text-purple-500 group-hover:translate-x-1 transition-all" />
               </div>
               <h3 className="text-lg font-black text-slate-800 dark:text-white uppercase tracking-tighter">Colaboradores</h3>
               <p className="text-slate-500 dark:text-slate-400 text-xs font-medium mt-1">Control de acceso y perfiles.</p>
            </div>
          )}
      </div>
    </div>
  );
};

export default Dashboard;
