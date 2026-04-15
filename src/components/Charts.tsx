import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from "recharts";
import { Order, RiderStats, StoreStats } from "../types";

import { formatTime24 } from "../lib/utils";

interface ChartsProps {
  orders: Order[];
  riderStats: RiderStats[];
  storeStats: StoreStats[];
}

export default function Charts({ orders, riderStats, storeStats }: ChartsProps) {
  // Process orders by hour
  const ordersByHour = orders.reduce((acc, order) => {
    const time24 = formatTime24(order.timestamp);
    const hour = time24.split(":")[0] || "00";
    acc[hour] = (acc[hour] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const hourData = Object.entries(ordersByHour).map(([hour, count]) => ({
    hour: `${hour}:00`,
    count,
  })).sort((a, b) => a.hour.localeCompare(b.hour));

  const riderData = riderStats.map(r => ({ name: r.name, count: r.orderCount }));
  const storeData = storeStats.map(s => ({ name: s.name, count: s.orderCount }));

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
      {/* Orders by Hour */}
      <div className="bg-white p-6 rounded-3xl shadow-xl border border-gray-100">
        <h3 className="font-black uppercase tracking-tight text-sm mb-6 text-brand-green">Pedidos por Hora</h3>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <LineChart data={hourData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F1F1" />
              <XAxis dataKey="hour" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "#9CA3AF", fontWeight: 700 }} />
              <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "#9CA3AF", fontWeight: 700 }} />
              <Tooltip 
                contentStyle={{ borderRadius: "16px", border: "none", boxShadow: "0 20px 25px -5px rgb(0 0 0 / 0.1)", padding: "12px" }}
                itemStyle={{ fontWeight: 800, color: "#1e3a34" }}
              />
              <Line type="monotone" dataKey="count" stroke="#1e3a34" strokeWidth={4} dot={{ r: 5, fill: "#c5a059", strokeWidth: 2, stroke: "#fff" }} activeDot={{ r: 7, fill: "#1e3a34" }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Orders by Rider */}
      <div className="bg-white p-6 rounded-3xl shadow-xl border border-gray-100">
        <h3 className="font-black uppercase tracking-tight text-sm mb-6 text-brand-green">Pedidos por Repartidor</h3>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart data={riderData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F1F1" />
              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "#9CA3AF", fontWeight: 700 }} />
              <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "#9CA3AF", fontWeight: 700 }} />
              <Tooltip 
                contentStyle={{ borderRadius: "16px", border: "none", boxShadow: "0 20px 25px -5px rgb(0 0 0 / 0.1)", padding: "12px" }}
                itemStyle={{ fontWeight: 800, color: "#1e3a34" }}
              />
              <Bar dataKey="count" fill="#c5a059" radius={[8, 8, 0, 0]} barSize={32} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
