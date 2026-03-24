import React from 'react';
import { TrendingUp, TrendingDown, DollarSign, Package, ShoppingCart, Users, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, AreaChart, Area } from 'recharts';

const data = [
  { name: 'Lun', sales: 4000, products: 2400 },
  { name: 'Mar', sales: 3000, products: 1398 },
  { name: 'Mie', sales: 2000, products: 9800 },
  { name: 'Jue', sales: 2780, products: 3908 },
  { name: 'Vie', sales: 1890, products: 4800 },
  { name: 'Sab', sales: 2390, products: 3800 },
  { name: 'Dom', sales: 3490, products: 4300 },
];

const StatCard = ({ title, value, change, icon: Icon, trend }: any) => (
  <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col gap-4">
    <div className="flex justify-between items-start">
      <div className={`p-2 rounded-lg ${trend === 'up' ? 'bg-primary-50 text-primary-600' : 'bg-red-50 text-red-600'}`}>
        <Icon size={24} />
      </div>
      <div className={`flex items-center gap-1 text-sm font-bold ${trend === 'up' ? 'text-green-600' : 'text-red-600'}`}>
        {trend === 'up' ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
        {change}%
      </div>
    </div>
    <div>
      <p className="text-sm text-slate-500 font-medium uppercase tracking-wider">{title}</p>
      <p className="text-3xl font-black text-slate-900">{value}</p>
    </div>
  </div>
);

const Dashboard = () => {
  return (
    <div className="p-4 lg:p-8 flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Hola, Admin 👋</h1>
        <p className="text-slate-500 text-sm">Aquí tienes el resumen de hoy para QuickMarket</p>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard title="Ventas Hoy" value="$1,240.00" change="12.5" trend="up" icon={DollarSign} />
        <StatCard title="Transacciones" value="48" change="5.2" trend="up" icon={ShoppingCart} />
        <StatCard title="Productos Vendidos" value="156" change="2.1" trend="down" icon={Package} />
        <StatCard title="Clientes Activos" value="32" change="8.4" trend="up" icon={Users} />
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Sales Trend */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col gap-6">
          <div className="flex justify-between items-center">
            <h3 className="font-bold text-slate-800 text-lg">Tendencia de Ventas (Semanal)</h3>
            <select className="text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg p-2 text-slate-500">
              <option>Últimos 7 días</option>
              <option>Último mes</option>
            </select>
          </div>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data}>
                <defs>
                  <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 12}} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 12}} />
                <Tooltip 
                  contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'}}
                />
                <Area type="monotone" dataKey="sales" stroke="#0ea5e9" strokeWidth={3} fillOpacity={1} fill="url(#colorSales)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top Products or Other Metric */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col gap-6">
          <div className="flex justify-between items-center">
            <h3 className="font-bold text-slate-800 text-lg">Productos más Vendidos</h3>
            <button className="text-primary-600 text-xs font-bold hover:underline">Ver todo</button>
          </div>
          <div className="flex flex-col gap-4">
            {[
              { name: 'Leche Enterprise 1L', sales: 450, growth: '+12%', color: 'bg-blue-500' },
              { name: 'Pan de Molde Gourmet', sales: 320, growth: '+8%', color: 'bg-orange-500' },
              { name: 'Arroz Extra 5kg', sales: 280, growth: '-3%', color: 'bg-green-500' },
              { name: 'Aceite Vegetal 900ml', sales: 210, growth: '+15%', color: 'bg-yellow-500' },
              { name: 'Azúcar Refinada 1kg', sales: 180, growth: '+5%', color: 'bg-red-500' },
            ].map((item, idx) => (
              <div key={idx} className="flex items-center gap-4 group cursor-pointer">
                <div className={`w-2 h-10 rounded-full ${item.color}`}></div>
                <div className="flex-1">
                  <p className="text-sm font-bold text-slate-800">{item.name}</p>
                  <p className="text-xs text-slate-500">{item.sales} unidades vendidas</p>
                </div>
                <div className="text-right">
                  <p className={`text-sm font-bold ${item.growth.startsWith('+') ? 'text-green-600' : 'text-red-600'}`}>
                    {item.growth}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Low Stock Alerts */}
      <div className="bg-red-50 border border-red-100 p-6 rounded-2xl flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-red-100 text-red-600 rounded-full animate-bounce">
            <AlertTriangle size={24} />
          </div>
          <div>
            <h4 className="font-bold text-red-900">Alerta de Inventario Bajo</h4>
            <p className="text-red-700 text-sm">Tienes 5 productos con menos de 10 unidades en stock.</p>
          </div>
        </div>
        <button className="bg-red-600 text-white px-6 py-2 rounded-lg font-bold text-sm hover:bg-red-700 transition-all">
          Revisar Ahora
        </button>
      </div>
    </div>
  );
};

// Internal Alert Component used above
const AlertTriangle = ({ size, className }: any) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>
);

export default Dashboard;
