import { useState, useMemo } from "react";
import { BarChart3, TrendingUp, Users, Store as StoreIcon, Calendar, Clock, DollarSign, AlertCircle, ChevronRight, ArrowUpRight, ArrowDownRight, Activity } from "lucide-react";
import { getHistory, cn, formatTime24 } from "../lib/utils";
import { HistoryEntry, Order, Debt } from "../types";
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell
} from "recharts";
import { subDays, startOfDay, isAfter, format, parseISO, getDay } from "date-fns";
import { es } from "date-fns/locale";

const DAYS_OF_WEEK = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

export default function StatsTab() {
  const [period, setPeriod] = useState<"weekly" | "monthly">("weekly");
  const history = useMemo(() => getHistory(), []);

  const stats = useMemo(() => {
    const now = new Date();
    const daysToLookBack = period === "weekly" ? 7 : 30;
    const startDate = startOfDay(subDays(now, daysToLookBack));

    const filteredHistory = history.filter(entry => {
      const entryDate = parseISO(entry.analyzedDate);
      return isAfter(entryDate, startDate) || entry.analyzedDate === format(startDate, 'yyyy-MM-dd');
    });

    if (filteredHistory.length < 3) return null;

    const riderStats: Record<string, { orders: number; addresses: number; days: Set<string> }> = {};
    const storeStats: Record<string, { requests: number; deliveries: number }> = {};
    const dayOfWeekStats: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    const hourStats: Record<number, number> = {};
    const dailyEvolution: Record<string, number> = {};
    let totalDebtAmount = 0;
    let totalDebtCount = 0;

    filteredHistory.forEach(entry => {
      const date = entry.analyzedDate;
      const dayIdx = getDay(parseISO(date));
      
      // Daily evolution
      dailyEvolution[date] = (dailyEvolution[date] || 0) + entry.data.orders.length;

      entry.data.orders.forEach(order => {
        // Rider stats
        if (!riderStats[order.rider]) {
          riderStats[order.rider] = { orders: 0, addresses: 0, days: new Set() };
        }
        riderStats[order.rider].orders += 1;
        riderStats[order.rider].addresses += order.deliveryAddresses.length;
        riderStats[order.rider].days.add(date);

        // Store stats
        if (!storeStats[order.store]) {
          storeStats[order.store] = { requests: 0, deliveries: 0 };
        }
        storeStats[order.store].requests += 1;
        storeStats[order.store].deliveries += order.deliveryAddresses.length;

        // Day of week stats
        dayOfWeekStats[dayIdx] += 1;

        // Hour stats
        const time = formatTime24(order.timestamp);
        const hour = parseInt(time.split(':')[0]);
        if (!isNaN(hour)) {
          hourStats[hour] = (hourStats[hour] || 0) + 1;
        }
      });

      entry.data.debts.forEach(debt => {
        totalDebtAmount += debt.amount;
        totalDebtCount += 1;
      });
    });

    // Format evolution for chart
    const evolutionData = Object.entries(dailyEvolution)
      .map(([date, count]) => ({
        date: format(parseISO(date), 'dd/MM'),
        pedidos: count,
        fullDate: date
      }))
      .sort((a, b) => a.fullDate.localeCompare(b.fullDate));

    // Most active rider
    const topRider = Object.entries(riderStats).reduce((a, b) => 
      (a[1].orders > b[1].orders) ? a : b
    , ["N/A", { orders: 0, addresses: 0, days: new Set() }]);

    // Most active store
    const topStore = Object.entries(storeStats).reduce((a, b) => 
      (a[1].requests > b[1].requests) ? a : b
    , ["N/A", { requests: 0, deliveries: 0 }]);

    // Busiest day
    const busiestDayIdx = Object.entries(dayOfWeekStats).reduce((a, b) => 
      (a[1] > b[1]) ? a : b
    , ["0", 0])[0];

    // Peak hour
    const peakHour = Object.entries(hourStats).reduce((a, b) => 
      (a[1] > b[1]) ? a : b
    , ["--", 0])[0];

    return {
      riderStats: Object.entries(riderStats).map(([name, s]) => ({ name, ...s, daysWorked: s.days.size })),
      storeStats: Object.entries(storeStats).map(([name, s]) => ({ name, ...s })),
      topRider: { name: topRider[0], orders: topRider[1].orders },
      topStore: { name: topStore[0], orders: topStore[1].requests },
      busiestDay: DAYS_OF_WEEK[parseInt(busiestDayIdx)],
      peakHour: `${peakHour}:00 hs`,
      evolutionData,
      totalDebtAmount,
      totalDebtCount,
      totalOrders: filteredHistory.reduce((acc, curr) => acc + curr.data.orders.length, 0),
      totalAddresses: filteredHistory.reduce((acc, curr) => acc + curr.data.orders.reduce((a, c) => a + c.deliveryAddresses.length, 0), 0),
      daysCount: filteredHistory.length
    };
  }, [period, history]);

  if (!stats) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-gray-400 bg-white rounded-[3rem] border border-dashed border-gray-200">
        <BarChart3 className="w-16 h-16 mb-4 opacity-20" />
        <p className="font-black uppercase tracking-widest text-sm">Necesitás al menos 3 turnos analizados para ver estadísticas</p>
        <p className="text-xs mt-2">Seguí procesando chats para generar datos históricos.</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Header & Selector */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h2 className="text-3xl font-black text-brand-green uppercase tracking-tighter flex items-center gap-3">
            <TrendingUp className="w-8 h-8 text-brand-gold" />
            Panel de Tendencias
          </h2>
          <p className="text-gray-400 font-bold text-xs uppercase tracking-widest mt-1">
            Basado en los últimos {stats.daysCount} turnos guardados
          </p>
        </div>

        <div className="flex p-1 bg-white rounded-2xl shadow-soft border border-gray-100">
          <button
            onClick={() => setPeriod("weekly")}
            className={cn(
              "px-8 py-3 rounded-xl text-xs font-black transition-all uppercase tracking-widest",
              period === "weekly" ? "bg-brand-green text-white shadow-lg" : "text-gray-400 hover:text-brand-green"
            )}
          >
            Semanal
          </button>
          <button
            onClick={() => setPeriod("monthly")}
            className={cn(
              "px-8 py-3 rounded-xl text-xs font-black transition-all uppercase tracking-widest",
              period === "monthly" ? "bg-brand-green text-white shadow-lg" : "text-gray-400 hover:text-brand-green"
            )}
          >
            Mensual
          </button>
        </div>
      </div>

      {/* Main Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-[2.5rem] shadow-soft border border-gray-100 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:scale-110 transition-transform">
            <Activity className="w-12 h-12 text-brand-green" />
          </div>
          <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Total Pedidos</p>
          <p className="text-4xl font-black text-brand-green tracking-tighter">{stats.totalOrders}</p>
          <div className="flex items-center gap-1 mt-2">
            <span className="text-[10px] font-black text-brand-gold uppercase">{stats.totalAddresses} Direcciones</span>
          </div>
        </div>

        <div className="bg-white p-6 rounded-[2.5rem] shadow-soft border border-gray-100 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:scale-110 transition-transform">
            <Clock className="w-12 h-12 text-brand-gold" />
          </div>
          <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Hora Pico</p>
          <p className="text-4xl font-black text-brand-gold tracking-tighter">{stats.peakHour}</p>
          <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mt-2">Día: {stats.busiestDay}</p>
        </div>

        <div className="bg-white p-6 rounded-[2.5rem] shadow-soft border border-gray-100 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:scale-110 transition-transform">
            <DollarSign className="w-12 h-12 text-red-500" />
          </div>
          <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Deudas Totales</p>
          <p className="text-4xl font-black text-red-500 tracking-tighter">${stats.totalDebtAmount.toLocaleString()}</p>
          <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mt-2">{stats.totalDebtCount} deudas registradas</p>
        </div>

        <div className="bg-white p-6 rounded-[2.5rem] shadow-soft border border-gray-100 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:scale-110 transition-transform">
            <Users className="w-12 h-12 text-brand-green" />
          </div>
          <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Más Activo</p>
          <p className="text-2xl font-black text-brand-green tracking-tighter truncate uppercase">{stats.topRider.name}</p>
          <p className="text-[10px] font-black text-brand-gold uppercase tracking-widest mt-2">{stats.topRider.orders} pedidos realizados</p>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Evolution Chart */}
        <div className="lg:col-span-2 bg-white p-8 rounded-[3rem] shadow-soft border border-gray-100">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-xl font-black text-brand-green uppercase tracking-tighter flex items-center gap-2">
              <Activity className="w-5 h-5 text-brand-gold" />
              Evolución de Pedidos
            </h3>
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={stats.evolutionData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                <XAxis 
                  dataKey="date" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 10, fontWeight: 900, fill: '#9ca3af' }}
                  dy={10}
                />
                <YAxis 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 10, fontWeight: 900, fill: '#9ca3af' }}
                />
                <Tooltip 
                  contentStyle={{ 
                    borderRadius: '1.5rem', 
                    border: 'none', 
                    boxShadow: '0 10px 25px -5px rgba(0,0,0,0.1)',
                    fontSize: '12px',
                    fontWeight: '900',
                    textTransform: 'uppercase'
                  }}
                />
                <Line 
                  type="monotone" 
                  dataKey="pedidos" 
                  stroke="#1b3c35" 
                  strokeWidth={4} 
                  dot={{ r: 6, fill: '#d4af37', strokeWidth: 0 }}
                  activeDot={{ r: 8, strokeWidth: 0 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top Entities */}
        <div className="space-y-6">
          {/* Top Stores */}
          <div className="bg-white p-8 rounded-[3rem] shadow-soft border border-gray-100">
            <h3 className="text-lg font-black text-brand-green uppercase tracking-tighter mb-6 flex items-center gap-2">
              <StoreIcon className="w-5 h-5 text-brand-gold" />
              Locales Top
            </h3>
            <div className="space-y-4">
              {stats.storeStats
                .sort((a, b) => b.requests - a.requests)
                .slice(0, 5)
                .map((store, i) => (
                  <div key={store.name} className="flex items-center justify-between group">
                    <div className="flex items-center gap-3">
                      <span className="text-[10px] font-black text-gray-300 w-4">{i + 1}</span>
                      <p className="text-xs font-black text-gray-600 uppercase truncate max-w-[120px]">{store.name}</p>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <p className="text-sm font-black text-brand-green leading-none">{store.requests}</p>
                        <p className="text-[8px] font-bold text-gray-400 uppercase">Pedidos</p>
                      </div>
                      <div className="w-12 h-1.5 bg-brand-gray rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-brand-gold" 
                          style={{ width: `${(store.requests / stats.topStore.orders) * 100}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </div>

          {/* Top Riders */}
          <div className="bg-white p-8 rounded-[3rem] shadow-soft border border-gray-100">
            <h3 className="text-lg font-black text-brand-green uppercase tracking-tighter mb-6 flex items-center gap-2">
              <Users className="w-5 h-5 text-brand-gold" />
              Repartidores Top
            </h3>
            <div className="space-y-4">
              {stats.riderStats
                .sort((a, b) => b.orders - a.orders)
                .slice(0, 5)
                .map((rider, i) => (
                  <div key={rider.name} className="flex items-center justify-between group">
                    <div className="flex items-center gap-3">
                      <span className="text-[10px] font-black text-gray-300 w-4">{i + 1}</span>
                      <p className="text-xs font-black text-gray-600 uppercase truncate max-w-[120px]">{rider.name}</p>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <p className="text-sm font-black text-brand-green leading-none">{rider.orders}</p>
                        <p className="text-[8px] font-bold text-gray-400 uppercase">{rider.daysWorked} días</p>
                      </div>
                      <div className="w-12 h-1.5 bg-brand-gray rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-brand-green" 
                          style={{ width: `${(rider.orders / stats.topRider.orders) * 100}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
