import { ClipboardList, MapPin, DollarSign, User } from "lucide-react";

interface StatsCardsProps {
  totalOrders: number;
  totalKm: number;
  totalEarnings: number;
  totalDebt: number;
  mostActiveRider: string;
}

export default function StatsCards({ totalOrders, totalKm, totalEarnings, totalDebt, mostActiveRider }: StatsCardsProps) {
  const cards = [
    {
      label: "Total Pedidos",
      value: totalOrders,
      icon: ClipboardList,
      color: "text-brand-green",
      bg: "bg-brand-green/10",
    },
    {
      label: "Total KM",
      value: `${totalKm.toFixed(1)} km`,
      icon: MapPin,
      color: "text-brand-green",
      bg: "bg-brand-green/10",
    },
    {
      label: "Facturación Est.",
      value: `$${totalEarnings.toLocaleString()}`,
      icon: DollarSign,
      color: "text-brand-gold",
      bg: "bg-brand-gold/10",
    },
    {
      label: "Total Deudas",
      value: `$${totalDebt.toLocaleString()}`,
      icon: DollarSign,
      color: "text-red-600",
      bg: "bg-red-50",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
      {cards.map((card) => (
        <div key={card.label} className="bg-white p-6 rounded-3xl shadow-xl border border-gray-100 flex flex-col gap-4 relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-16 h-16 bg-gray-50 rounded-full -mr-8 -mt-8 transition-transform group-hover:scale-110"></div>
          <div className={card.bg + " w-12 h-12 rounded-2xl flex items-center justify-center " + card.color + " relative z-10 shadow-sm"}>
            <card.icon className="w-6 h-6" />
          </div>
          <div className="relative z-10">
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-1">{card.label}</p>
            <h3 className="text-2xl font-black tracking-tighter text-brand-green">{card.value}</h3>
          </div>
        </div>
      ))}
    </div>
  );
}
