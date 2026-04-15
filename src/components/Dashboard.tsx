import { Order, RiderStats, StoreStats } from "../types";
import Charts from "./Charts";
import { User, Store as StoreIcon, TrendingUp } from "lucide-react";

interface DashboardProps {
  orders: Order[];
  riderStats: RiderStats[];
  storeStats: StoreStats[];
  totalStores: number;
  totalRiders: number;
}

export default function Dashboard({ 
  orders, 
  riderStats, 
  storeStats,
  totalStores,
  totalRiders,
}: DashboardProps) {
  const summaryCards = (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <div className="bg-white p-8 rounded-[2.5rem] shadow-soft border border-gray-100 flex items-center gap-6 group hover:shadow-xl transition-all">
        <div className="bg-brand-gray p-5 rounded-[1.5rem] group-hover:bg-brand-green/5 transition-colors">
          <StoreIcon className="w-8 h-8 text-brand-green" />
        </div>
        <div>
          <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Total Locales</p>
          <p className="text-4xl font-black text-brand-green tracking-tighter">{totalStores}</p>
        </div>
      </div>
      <div className="bg-white p-8 rounded-[2.5rem] shadow-soft border border-gray-100 flex items-center gap-6 group hover:shadow-xl transition-all">
        <div className="bg-brand-gray p-5 rounded-[1.5rem] group-hover:bg-brand-green/5 transition-colors">
          <User className="w-8 h-8 text-brand-green" />
        </div>
        <div>
          <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Total Repartidores</p>
          <p className="text-4xl font-black text-brand-green tracking-tighter">{totalRiders}</p>
        </div>
      </div>
      <div className="bg-white p-8 rounded-[2.5rem] shadow-soft border border-gray-100 flex items-center gap-6 group hover:shadow-xl transition-all">
        <div className="bg-brand-gray p-5 rounded-[1.5rem] group-hover:bg-brand-green/5 transition-colors">
          <TrendingUp className="w-8 h-8 text-brand-green" />
        </div>
        <div>
          <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Total Envíos</p>
          <p className="text-4xl font-black text-brand-green tracking-tighter">{orders.length}</p>
        </div>
      </div>
    </div>
  );

  if (orders.length === 0) {
    return (
      <div className="space-y-8">
        {summaryCards}

        <div className="flex flex-col items-center justify-center p-20 bg-white rounded-[3rem] border border-dashed border-gray-200 text-gray-400 shadow-inner">
          <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mb-6">
            <TrendingUp className="w-10 h-10 opacity-20" />
          </div>
          <h3 className="text-xl font-black text-gray-700 uppercase tracking-tight">Sin datos para mostrar</h3>
          <p className="text-sm font-medium text-gray-400 max-w-xs text-center mt-2">
            Pega un chat de WhatsApp en la sección superior para comenzar el análisis de tus envíos.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {summaryCards}
      
      {/* Charts Section */}
      <Charts orders={orders} riderStats={riderStats} storeStats={storeStats} />

      {/* Summary Tables */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Riders Summary */}
        <div className="bg-white p-8 rounded-[2.5rem] shadow-soft border border-gray-100">
          <div className="flex items-center gap-3 mb-8">
            <div className="bg-brand-gray p-3 rounded-[1.2rem]">
              <User className="w-6 h-6 text-brand-green" />
            </div>
            <h3 className="font-black text-lg uppercase tracking-tighter">Ranking de Repartidores</h3>
          </div>
          <div className="space-y-4">
            {riderStats.sort((a, b) => b.orderCount - a.orderCount).map((rider) => (
              <div key={rider.name} className="flex items-center justify-between p-5 bg-brand-gray hover:bg-white hover:shadow-xl rounded-[1.5rem] transition-all border border-transparent hover:border-gray-100 group">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center font-black text-brand-green shadow-sm group-hover:bg-brand-green group-hover:text-white transition-colors">
                    {rider.name.charAt(0)}
                  </div>
                  <div>
                    <p className="font-black text-base text-brand-green uppercase tracking-tighter">{rider.name}</p>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{rider.orderCount} pedidos • {rider.totalKm.toFixed(1)} km</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-black text-lg text-brand-green tracking-tighter">${rider.totalEarnings.toLocaleString()}</p>
                  {rider.totalDebt > 0 && (
                    <p className="text-[10px] font-black text-red-500 uppercase tracking-widest">Deuda: ${rider.totalDebt.toLocaleString()}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Stores Summary */}
        <div className="bg-white p-8 rounded-[2.5rem] shadow-soft border border-gray-100">
          <div className="flex items-center gap-3 mb-8">
            <div className="bg-brand-gray p-3 rounded-[1.2rem]">
              <StoreIcon className="w-6 h-6 text-brand-green" />
            </div>
            <h3 className="font-black text-lg uppercase tracking-tighter">Ranking de Locales</h3>
          </div>
          <div className="space-y-4">
            {storeStats.sort((a, b) => b.orderCount - a.orderCount).map((store) => (
              <div key={store.name} className="flex items-center justify-between p-5 bg-brand-gray hover:bg-white hover:shadow-xl rounded-[1.5rem] transition-all border border-transparent hover:border-gray-100 group">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center font-black text-brand-green shadow-sm group-hover:bg-brand-green group-hover:text-white transition-colors">
                    {store.name.charAt(0)}
                  </div>
                  <div>
                    <p className="font-black text-base text-brand-green uppercase tracking-tighter">{store.name}</p>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{store.orderCount} pedidos</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-black text-lg text-gray-700 tracking-tighter">{store.totalKm.toFixed(1)} km</p>
                  {store.totalDebt > 0 && (
                    <p className="text-[10px] font-black text-red-500 uppercase tracking-widest">Deuda: ${store.totalDebt.toLocaleString()}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
