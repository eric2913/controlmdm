import { useState, useMemo, useEffect } from "react";
import { Search, Plus, Trash2, User, Phone, TrendingUp, Calendar, ChevronRight, X, Clock, BarChart3, DollarSign, Truck, Edit2, CheckCircle2, Store, LogOut, ClipboardList, AlertCircle, Camera, Upload, Users, Zap, Timer } from "lucide-react";
import { cn, formatTime24, calcularRondas, Round } from "../lib/utils";
import { Rider, Order, Debt, CompletionEvent } from "../types";
import WeeklyTab from "./WeeklyTab";
import { toast } from "sonner";

interface RidersTabProps {
  riders: Rider[];
  setRiders: (riders: Rider[]) => void;
  orders: Order[];
  debts: Debt[];
  completions: CompletionEvent[];
  onDeleteDebt: (id: string) => void;
  onEditDebt: (id: string, newAmount: number) => void;
  onDeleteCompletion: (id: string) => void;
  onConfirmAction: (type: 'password' | 'confirm', title: string, message: string, onConfirm: () => void) => void;
  initialSearchTerm?: string;
}

export default function RidersTab({ riders, setRiders, orders, debts, completions, onDeleteDebt, onEditDebt, onDeleteCompletion, onConfirmAction, initialSearchTerm = "" }: RidersTabProps) {
  const [searchTerm, setSearchTerm] = useState(initialSearchTerm);
  const [selectedRider, setSelectedRider] = useState<Rider | null>(null);
  const [newRider, setNewRider] = useState<{ name: string; phone: string; image?: string }>({ name: "", phone: "", image: undefined });
  const [isAdding, setIsAdding] = useState(false);
  const [isBajaModalOpen, setIsBajaModalOpen] = useState(false);
  const [bajaRider, setBajaRider] = useState<Rider | null>(null);
  const [bajaForm, setBajaForm] = useState<{
    reason: 'Salud' | 'Mecánico' | 'Otro';
    customReason: string;
    duration: string; // '1', '3', '7', 'indefinite'
  }>({
    reason: 'Salud',
    customReason: '',
    duration: 'indefinite'
  });
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [view, setView] = useState<"list" | "weekly">("list");
  const [editingDebtId, setEditingDebtId] = useState<string | null>(null);
  const [editDebtAmount, setEditDebtAmount] = useState<string>("");

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, isEdit: boolean) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        if (isEdit && editRider) {
          setEditRider({ ...editRider, image: base64String });
        } else {
          setNewRider({ ...newRider, image: base64String });
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const filteredRiders = riders.filter(r => 
    r.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    r.phone.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleAddRider = () => {
    if (newRider.name) {
      setRiders([...riders, { ...newRider, id: Date.now().toString() }]);
      setNewRider({ name: "", phone: "", image: undefined });
      setIsAdding(false);
    }
  };

  const handleRemoveRider = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    onConfirmAction('password', 'Eliminar Repartidor', 'Ingrese la contraseña para eliminar este repartidor:', () => {
      setRiders(riders.filter(r => r.id !== id));
      if (selectedRider?.id === id) setSelectedRider(null);
      toast.success("Repartidor eliminado");
    });
  };

  const [isEditing, setIsEditing] = useState(false);
  const [editRider, setEditRider] = useState<Rider | null>(null);

  const handleEditRider = () => {
    if (editRider && editRider.name) {
      setRiders(riders.map(r => r.id === editRider.id ? editRider : r));
      if (selectedRider?.id === editRider.id) setSelectedRider(editRider);
      setIsEditing(false);
      setEditRider(null);
    }
  };

  const handleToggleBaja = (rider: Rider) => {
    if (rider.isInactive) {
      // Reactivate
      setRiders(riders.map(r => r.id === rider.id ? { ...r, isInactive: false, inactiveDetails: undefined } : r));
      if (selectedRider?.id === rider.id) setSelectedRider({ ...rider, isInactive: false, inactiveDetails: undefined });
      toast.success(`${rider.name} reactivado`);
    } else {
      // Open modal to set baja
      setBajaRider(rider);
      setBajaForm({
        reason: 'Salud',
        customReason: '',
        duration: 'indefinite'
      });
      setIsBajaModalOpen(true);
    }
  };

  const handleSaveBaja = () => {
    if (!bajaRider) return;

    const startDate = new Date().toISOString().split('T')[0];
    let returnDate: string | undefined = undefined;

    if (bajaForm.duration !== 'indefinite') {
      const days = parseInt(bajaForm.duration);
      const date = new Date();
      date.setDate(date.getDate() + days);
      returnDate = date.toISOString().split('T')[0];
    }

    const inactiveDetails: Rider['inactiveDetails'] = {
      reason: bajaForm.reason,
      customReason: bajaForm.reason === 'Otro' ? bajaForm.customReason : undefined,
      startDate,
      returnDate: bajaForm.duration === 'indefinite' ? 'indefinite' : returnDate
    };

    setRiders(riders.map(r => r.id === bajaRider.id ? { ...r, isInactive: true, inactiveDetails } : r));
    if (selectedRider?.id === bajaRider.id) setSelectedRider({ ...bajaRider, isInactive: true, inactiveDetails });
    
    setIsBajaModalOpen(false);
    setBajaRider(null);
    toast.error(`${bajaRider.name} dado de baja`);
  };

  const handleEditDebt = (debt: Debt) => {
    setEditingDebtId(debt.id);
    setEditDebtAmount(debt.amount.toString());
  };

  const handleSaveDebt = (id: string) => {
    const amount = parseFloat(editDebtAmount);
    if (isNaN(amount)) {
      toast.error("Monto inválido");
      return;
    }
    onEditDebt(id, amount);
    setEditingDebtId(null);
  };

  const getRiderStats = (riderName: string) => {
    const riderOrders = orders.filter(o => o.rider.toLowerCase() === riderName.toLowerCase());
    const riderDebts = debts.filter(d => d.rider.toLowerCase() === riderName.toLowerCase());
    const riderCompletions = completions.filter(c => c.rider.toLowerCase() === riderName.toLowerCase());
    const today = new Date().toISOString().split('T')[0];
    
    const daily = riderOrders.filter(o => (o.date || o.timestamp.split('T')[0]) === today);
    const dailyCompletions = riderCompletions.filter(c => (c.date || c.timestamp.split('T')[0]) === today);
    
    const now = new Date();
    const startOfWeek = new Date(now.setDate(now.getDate() - now.getDay()));
    const weekly = riderOrders.filter(o => new Date(o.date || o.timestamp.split('T')[0]) >= startOfWeek);
    
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthly = riderOrders.filter(o => new Date(o.date || o.timestamp.split('T')[0]) >= startOfMonth);

    const rounds = calcularRondas(riderOrders, riderCompletions);
    const closedRounds = rounds.filter(r => r.isClosed);
    const avgRoundTime = closedRounds.length > 0 
      ? Math.round(closedRounds.reduce((sum, r) => sum + r.durationMinutes, 0) / closedRounds.length)
      : 0;
    const fastestRound = closedRounds.length > 0 ? Math.min(...closedRounds.map(r => r.durationMinutes)) : 0;
    const slowestRound = closedRounds.length > 0 ? Math.max(...closedRounds.map(r => r.durationMinutes)) : 0;

    return {
      daily: { 
        count: daily.length, 
        earnings: daily.reduce((sum, o) => sum + (o.earnings || 0), 0),
        km: daily.reduce((sum, o) => sum + (o.distanceKm || 0), 0),
        isLibre: dailyCompletions.length > 0
      },
      weekly: { 
        count: weekly.length, 
        earnings: weekly.reduce((sum, o) => sum + (o.earnings || 0), 0),
        km: weekly.reduce((sum, o) => sum + (o.distanceKm || 0), 0)
      },
      monthly: { 
        count: monthly.length, 
        earnings: monthly.reduce((sum, o) => sum + (o.earnings || 0), 0),
        km: monthly.reduce((sum, o) => sum + (o.distanceKm || 0), 0)
      },
      totalDebt: riderDebts.reduce((sum, d) => sum + d.amount, 0),
      all: riderOrders,
      completions: riderCompletions,
      rounds,
      avgRoundTime,
      fastestRound,
      slowestRound
    };
  };

  return (
    <div className="space-y-8">
      {/* Sub-navigation */}
      <div className="flex items-center gap-2 p-2 bg-white rounded-[1.5rem] w-fit shadow-soft border border-gray-100">
        <button
          onClick={() => setView("list")}
          className={cn(
            "px-8 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all flex items-center gap-3",
            view === "list" ? "bg-brand-green text-white shadow-xl" : "text-gray-400 hover:text-brand-green hover:bg-brand-gray"
          )}
        >
          <User className="w-5 h-5" />
          Listado
        </button>
        <button
          onClick={() => setView("weekly")}
          className={cn(
            "px-8 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all flex items-center gap-3",
            view === "weekly" ? "bg-brand-green text-white shadow-xl" : "text-gray-400 hover:text-brand-green hover:bg-brand-gray"
          )}
        >
          <Calendar className="w-5 h-5" />
          Planificación
        </button>
      </div>

      {view === "weekly" ? (
        <WeeklyTab riders={riders} setRiders={setRiders} />
      ) : (
        <div className="space-y-8">
          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white p-8 rounded-[2.5rem] shadow-soft border border-gray-100 relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-32 h-32 bg-brand-green/5 rounded-full -mr-16 -mt-16 transition-transform group-hover:scale-110" />
              <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Total Repartidores</p>
              <div className="flex items-center gap-4">
                <div className="bg-brand-green/10 p-3 rounded-2xl">
                  <Users className="w-6 h-6 text-brand-green" />
                </div>
                <p className="text-4xl font-black text-brand-green tracking-tighter">{riders.length}</p>
              </div>
            </div>
            <div className="bg-white p-8 rounded-[2.5rem] shadow-soft border border-gray-100 relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-32 h-32 bg-green-50 rounded-full -mr-16 -mt-16 transition-transform group-hover:scale-110" />
              <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Disponibles</p>
              <div className="flex items-center gap-4">
                <div className="bg-green-100 p-3 rounded-2xl">
                  <CheckCircle2 className="w-6 h-6 text-green-600" />
                </div>
                <p className="text-4xl font-black text-green-600 tracking-tighter">{riders.filter(r => !r.isInactive).length}</p>
              </div>
            </div>
            <div className="bg-white p-8 rounded-[2.5rem] shadow-soft border border-gray-100 relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-32 h-32 bg-red-50 rounded-full -mr-16 -mt-16 transition-transform group-hover:scale-110" />
              <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">No Disponibles</p>
              <div className="flex items-center gap-4">
                <div className="bg-red-100 p-3 rounded-2xl">
                  <AlertCircle className="w-6 h-6 text-red-600" />
                </div>
                <p className="text-4xl font-black text-red-600 tracking-tighter">{riders.filter(r => r.isInactive).length}</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* List Column */}
          <div className={cn("space-y-6", selectedRider ? "lg:col-span-5" : "lg:col-span-12")}>
            <div className="bg-white p-6 rounded-[2.5rem] shadow-soft border border-gray-100 flex flex-col md:flex-row gap-4 items-center">
              <div className="relative flex-1 w-full">
                <Search className="absolute left-6 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  placeholder="Buscar repartidor..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-16 pr-6 py-5 bg-brand-gray border-none rounded-[1.5rem] text-sm font-bold focus:ring-2 focus:ring-brand-green/10 outline-none transition-all placeholder:text-gray-400"
                />
              </div>
              <button 
                onClick={() => setIsAdding(true)}
                className="w-full md:w-auto px-10 py-5 bg-brand-green text-white font-black rounded-[1.5rem] shadow-xl hover:bg-brand-dark transition-all flex items-center justify-center gap-3 uppercase tracking-widest text-xs"
              >
                <Plus className="w-5 h-5" />
                Nuevo Repartidor
              </button>
            </div>

        <div className="grid grid-cols-[repeat(auto-fill,minmax(100px,130px))] gap-2">
          {filteredRiders.map((rider) => {
            const stats = getRiderStats(rider.name);
            return (
              <div 
                key={rider.id}
                onClick={() => setSelectedRider(rider)}
                className={cn(
                  "bg-white p-2 rounded-lg shadow-soft border-2 transition-all cursor-pointer group relative overflow-hidden hover:shadow-lg",
                  selectedRider?.id === rider.id ? "border-brand-green ring-2 ring-brand-green/10" : "border-brand-gold/20 hover:border-brand-green/30"
                )}
              >
                <div className="flex items-start justify-between gap-2 relative z-10">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-0.5 mb-1.5">
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleBaja(rider);
                        }}
                        className={cn(
                          "w-5 h-5 rounded-md transition-all flex items-center justify-center border",
                          rider.isInactive 
                            ? "bg-red-500 text-white border-red-500 shadow-lg shadow-red-500/10" 
                            : "bg-brand-gray text-gray-400 hover:text-red-500 hover:bg-red-50 border-transparent hover:border-red-100"
                        )}
                        title={rider.isInactive ? "Reactivar" : "Dar de baja"}
                      >
                        <AlertCircle className="w-2.5 h-2.5" />
                      </button>
                      <button 
                        onClick={(e) => handleRemoveRider(rider.id, e)}
                        className="w-5 h-5 bg-brand-gray hover:bg-red-50 rounded-md text-gray-400 hover:text-red-500 transition-all flex items-center justify-center border border-transparent hover:border-red-100 opacity-0 group-hover:opacity-100"
                      >
                        <Trash2 className="w-2.5 h-2.5" />
                      </button>
                    </div>

                    <h4 className={cn(
                      "font-black text-[9px] mb-0 truncate uppercase tracking-tighter leading-tight",
                      rider.isInactive ? "text-red-600" : "text-brand-green"
                    )}>
                      {rider.name}
                    </h4>
                    <p className="text-[6.5px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-0.5 mb-1 truncate">
                      <Phone className="w-2 h-2 text-brand-gold shrink-0" />
                      {rider.phone || "Sin tel"}
                    </p>

                    <div className="flex flex-wrap gap-0.5">
                      {rider.isInactive ? (
                        <span className="inline-flex items-center px-1 py-0.5 rounded text-[5px] font-black bg-red-100 text-red-600 uppercase tracking-widest">
                          No Disp.
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-1 py-0.5 rounded text-[5px] font-black bg-green-100 text-green-600 uppercase tracking-widest">
                          Disp.
                        </span>
                      )}
                      
                      {stats.totalDebt > 0 && (
                        <span className="inline-flex items-center px-1 py-0.5 rounded text-[5px] font-black bg-red-600 text-white uppercase tracking-widest">
                          Deuda
                        </span>
                      )}

                      {stats.daily.isLibre && !rider.isInactive && (
                        <span className="inline-flex items-center px-1 py-0.5 rounded text-[5px] font-black bg-brand-gold text-white uppercase tracking-widest">
                          Libre
                        </span>
                      )}
                    </div>
                  </div>

                  <div className={cn(
                    "w-10 h-10 rounded-lg overflow-hidden bg-brand-gray shrink-0 border border-gray-100 self-center",
                    rider.isInactive && "grayscale opacity-50"
                  )}>
                    {rider.image ? (
                      <img src={rider.image} alt={rider.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <User className="w-5 h-5 text-gray-300" />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Detail Column */}
      {selectedRider && (
        <div className="lg:col-span-7 space-y-6 animate-in slide-in-from-right-4 duration-300">
          <div className="bg-white rounded-[3rem] shadow-soft border border-gray-100 overflow-hidden">
            <div className={cn(
              "p-10 border-b border-gray-50 text-white relative transition-colors duration-500",
              selectedRider.isInactive ? "bg-red-600" : "bg-brand-green"
            )}>
              <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -mr-32 -mt-32" />
              <div className="flex items-center justify-between relative z-10">
                <div className="flex items-center gap-6">
                  <div className="bg-white/10 backdrop-blur-md w-20 h-20 rounded-2xl shadow-xl border border-white/10 overflow-hidden flex items-center justify-center shrink-0">
                    {selectedRider.image ? (
                      <img src={selectedRider.image} alt={selectedRider.name} className={cn("w-full h-full object-cover", selectedRider.isInactive && "grayscale opacity-50")} referrerPolicy="no-referrer" />
                    ) : (
                      <User className="w-10 h-10 text-brand-gold" />
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-4">
                      <h3 className="text-4xl font-black uppercase tracking-tighter">{selectedRider.name}</h3>
                      <div className="flex items-center gap-2">
                        <button 
                          onClick={() => {
                            setEditRider(selectedRider);
                            setIsEditing(true);
                          }}
                          className="w-10 h-10 flex items-center justify-center hover:bg-white/10 rounded-xl text-white/60 hover:text-brand-gold transition-all"
                        >
                          <Edit2 className="w-5 h-5" />
                        </button>
                        <button 
                          onClick={() => handleToggleBaja(selectedRider)}
                          className={cn(
                            "w-10 h-10 flex items-center justify-center rounded-xl transition-all",
                            selectedRider.isInactive 
                              ? "bg-white text-red-600 shadow-xl" 
                              : "hover:bg-white/10 text-white/60 hover:text-red-400"
                          )}
                          title={selectedRider.isInactive ? "Reactivar" : "Dar de baja"}
                        >
                          <AlertCircle className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                    <div className="flex flex-col gap-1 mt-2">
                      <p className="text-white/60 font-black text-xs uppercase tracking-widest flex items-center gap-2">
                        <Phone className="w-4 h-4 text-brand-gold" />
                        {selectedRider.phone || "Sin teléfono"}
                      </p>
                      {selectedRider.isInactive && selectedRider.inactiveDetails && (
                        <div className="mt-2 p-4 bg-white/10 backdrop-blur-sm rounded-2xl border border-white/10">
                          <p className="text-[10px] font-black text-brand-gold uppercase tracking-[0.2em] mb-1">Motivo de Baja</p>
                          <p className="text-sm font-bold text-white uppercase tracking-tight">
                            {selectedRider.inactiveDetails.reason}
                            {selectedRider.inactiveDetails.customReason && ` - ${selectedRider.inactiveDetails.customReason}`}
                          </p>
                          <p className="text-[10px] font-bold text-white/60 uppercase tracking-widest mt-2">
                            Regreso: {selectedRider.inactiveDetails.returnDate === 'indefinite' ? 'Hasta nuevo aviso' : selectedRider.inactiveDetails.returnDate}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                <button 
                  onClick={() => setSelectedRider(null)}
                  className="w-12 h-12 flex items-center justify-center hover:bg-white/10 rounded-full transition-all group"
                >
                  <X className="w-8 h-8 text-white/60 group-hover:text-white" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-8">
              {/* Stats Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                {(() => {
                  const stats = getRiderStats(selectedRider.name);
                  return (
                    <>
                      <div className="p-8 bg-brand-gray rounded-[2.5rem] border border-gray-100 relative overflow-hidden group">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-4">Hoy</p>
                        <p className="text-4xl font-black text-brand-green mb-2 tracking-tighter">{stats.daily.count}</p>
                        <p className="text-[10px] font-black text-brand-gold uppercase tracking-widest">{stats.daily.km.toFixed(1)} km</p>
                      </div>
                      <div className="p-8 bg-brand-gray rounded-[2.5rem] border border-gray-100 relative overflow-hidden group">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-4">Tiempo Promedio Ronda</p>
                        <p className="text-4xl font-black text-brand-green mb-2 tracking-tighter">{stats.avgRoundTime} <span className="text-sm">min</span></p>
                        <p className="text-[10px] font-black text-brand-gold uppercase tracking-widest">⚡ {stats.fastestRound}m • 🐢 {stats.slowestRound}m</p>
                      </div>
                      <div className="p-8 bg-brand-gray rounded-[2.5rem] border border-gray-100 relative overflow-hidden group">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-4">Deuda Total</p>
                        <p className="text-4xl font-black text-red-500 mb-2 tracking-tighter">${stats.totalDebt.toLocaleString()}</p>
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">{stats.monthly.count} pedidos mes</p>
                      </div>
                    </>
                  );
                })()}
              </div>

              {/* Rounds Detail */}
              <div className="space-y-4">
                <h4 className="font-black text-brand-green uppercase tracking-tighter text-lg flex items-center gap-2">
                  <Timer className="w-5 h-5 text-brand-gold" />
                  Análisis de Rondas
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {(() => {
                    const stats = getRiderStats(selectedRider.name);
                    if (stats.rounds.length === 0) {
                      return (
                        <div className="col-span-full text-center py-8 bg-brand-gray rounded-3xl border border-dashed border-gray-200">
                          <p className="text-gray-400 font-black uppercase tracking-widest text-[10px]">No hay rondas registradas hoy</p>
                        </div>
                      );
                    }
                    return stats.rounds.map((round, idx) => (
                      <div key={idx} className={cn(
                        "p-5 rounded-[1.5rem] border transition-all",
                        round.isClosed 
                          ? (round.durationMinutes > 45 ? "bg-red-50 border-red-100" : "bg-white border-gray-100 shadow-sm")
                          : "bg-amber-50 border-amber-100 border-dashed"
                      )}>
                        <div className="flex justify-between items-start mb-3">
                          <div className="flex items-center gap-2">
                            <div className={cn(
                              "w-2 h-2 rounded-full",
                              round.isClosed ? (round.durationMinutes > 45 ? "bg-red-500" : "bg-brand-green") : "bg-amber-500 animate-pulse"
                            )} />
                            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Ronda {stats.rounds.length - idx}</p>
                          </div>
                          {round.isClosed && round.durationMinutes > 45 && (
                            <AlertCircle className="w-4 h-4 text-red-500" />
                          )}
                        </div>
                        <div className="flex items-end justify-between">
                          <div>
                            <p className="text-2xl font-black text-brand-green tracking-tighter leading-none">
                              {round.isClosed ? `${round.durationMinutes} min` : "En curso..."}
                            </p>
                            <p className="text-[9px] font-bold text-gray-400 mt-1 uppercase">
                              {round.startTime} → {round.endTime}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-[10px] font-black text-brand-gold uppercase">{round.orderCount} Pedidos</p>
                          </div>
                        </div>
                      </div>
                    ));
                  })()}
                </div>
              </div>

              {/* Debts List */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-4">
                  <h4 className="font-black text-brand-green uppercase tracking-tighter text-lg flex items-center gap-2">
                    <Truck className="w-5 h-5 text-brand-gold" />
                    Historial de Pedidos
                  </h4>

                  <div className="space-y-2 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
                    {(() => {
                      const riderOrders = orders
                        .filter(o => o.rider.toLowerCase() === selectedRider.name.toLowerCase())
                        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

                      if (riderOrders.length === 0) {
                        return (
                          <div className="text-center py-16 bg-brand-gray rounded-[2.5rem] border border-dashed border-gray-200">
                            <Truck className="w-12 h-12 text-gray-200 mx-auto mb-4" />
                            <p className="text-gray-400 font-black uppercase tracking-widest text-[10px]">Sin pedidos registrados</p>
                          </div>
                        );
                      }

                      return riderOrders.map(order => (
                        <div key={order.id} className="p-3 bg-brand-gray rounded-2xl border border-gray-100 flex items-center justify-between hover:bg-white hover:shadow-md transition-all group overflow-hidden">
                          <div className="min-w-0 flex-1">
                            <p className="font-black text-xs text-brand-green uppercase tracking-tighter truncate leading-tight">{order.store}</p>
                            <p className="text-[7px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-1 mt-0.5">
                              <Calendar className="w-2 h-2 text-brand-gold" />
                              {order.date}
                            </p>
                          </div>
                          <div className="flex items-center gap-4 shrink-0 ml-4">
                            <div className="text-right">
                              <p className="font-black text-brand-gold text-lg tracking-tighter leading-none mb-1">{formatTime24(order.timestamp)}</p>
                              <div className="flex items-center justify-end gap-2">
                                <p className="font-black text-brand-green text-[9px] tracking-tighter leading-none">${order.earnings?.toLocaleString() || 0}</p>
                                <p className="text-[6px] font-black text-gray-400 uppercase tracking-widest">{order.distanceKm?.toFixed(1)} km</p>
                              </div>
                            </div>
                          </div>
                        </div>
                      ));
                    })()}
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="font-black text-brand-green uppercase tracking-tighter text-lg flex items-center gap-2">
                    <LogOut className="w-5 h-5 text-brand-gold" />
                    Historial de Libres
                  </h4>

                  <div className="space-y-2 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
                    {(() => {
                      const riderCompletions = completions.filter(c => c.rider.toLowerCase() === selectedRider.name.toLowerCase());

                      if (riderCompletions.length === 0) {
                        return (
                          <div className="text-center py-16 bg-brand-gray rounded-[2.5rem] border border-dashed border-gray-200">
                            <LogOut className="w-12 h-12 text-gray-200 mx-auto mb-4" />
                            <p className="text-gray-400 font-black uppercase tracking-widest text-[10px]">Sin avisos de libre</p>
                          </div>
                        );
                      }

                      return riderCompletions.map(completion => (
                        <div key={completion.id} className="p-3 bg-brand-gray rounded-2xl border border-gray-100 flex items-center justify-between hover:bg-white hover:shadow-md transition-all group overflow-hidden">
                          <div className="min-w-0 flex-1">
                            <p className="font-black text-xs text-brand-green uppercase tracking-tighter truncate leading-tight">Libre / Finalizado</p>
                            <p className="text-[7px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-1 mt-0.5">
                              <Calendar className="w-2 h-2 text-brand-gold" />
                              {completion.date || completion.timestamp.split('T')[0]}
                            </p>
                          </div>
                          <div className="flex items-center gap-3 shrink-0 ml-4">
                            <div className="text-right">
                              <p className="font-black text-brand-gold text-lg tracking-tighter leading-none">{formatTime24(completion.timestamp)}</p>
                            </div>
                            <button 
                              onClick={() => onDeleteCompletion(completion.id)}
                              className="w-7 h-7 flex items-center justify-center bg-white hover:bg-red-50 rounded-lg text-gray-300 hover:text-red-500 transition-all border border-transparent hover:border-red-100 shadow-sm"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ));
                    })()}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
        </div>
      </div>
    )}

      {/* Baja Modal */}
      {isBajaModalOpen && bajaRider && (
        <div className="fixed inset-0 bg-brand-dark/60 backdrop-blur-sm z-[80] flex items-center justify-center p-6">
          <div className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="bg-red-600 p-8 text-white relative">
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -mr-16 -mt-16" />
              <div className="flex items-center justify-between relative z-10">
                <div>
                  <h2 className="text-2xl font-black uppercase tracking-tighter">Dar de Baja</h2>
                  <p className="text-white/60 text-[10px] font-black uppercase tracking-widest">{bajaRider.name}</p>
                </div>
                <button onClick={() => setIsBajaModalOpen(false)} className="w-10 h-10 flex items-center justify-center hover:bg-white/10 rounded-full transition-all">
                  <X className="w-6 h-6 text-white/60" />
                </button>
              </div>
            </div>
            
            <div className="p-8 space-y-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Motivo</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['Salud', 'Mecánico', 'Otro'] as const).map((r) => (
                    <button
                      key={r}
                      onClick={() => setBajaForm({ ...bajaForm, reason: r })}
                      className={cn(
                        "py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border-2",
                        bajaForm.reason === r 
                          ? "bg-red-600 border-red-600 text-white shadow-lg shadow-red-600/20" 
                          : "border-gray-100 text-gray-400 hover:border-red-200"
                      )}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              {bajaForm.reason === 'Otro' && (
                <div className="space-y-2 animate-in slide-in-from-top-2 duration-200">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Especificar Motivo</label>
                  <textarea 
                    placeholder="Escriba el motivo aquí..."
                    value={bajaForm.customReason}
                    onChange={(e) => setBajaForm({ ...bajaForm, customReason: e.target.value })}
                    className="w-full px-6 py-4 bg-brand-gray border-none rounded-[1.2rem] text-sm font-black focus:ring-2 focus:ring-red-600/10 outline-none transition-all placeholder:text-gray-400 min-h-[100px] resize-none"
                  />
                </div>
              )}

              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Duración</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: '1', label: '1 Día' },
                    { id: '3', label: '3 Días' },
                    { id: '7', label: '1 Semana' },
                    { id: 'indefinite', label: 'Hasta nuevo aviso' }
                  ].map((d) => (
                    <button
                      key={d.id}
                      onClick={() => setBajaForm({ ...bajaForm, duration: d.id })}
                      className={cn(
                        "py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border-2",
                        bajaForm.duration === d.id 
                          ? "bg-red-600 border-red-600 text-white shadow-lg shadow-red-600/20" 
                          : "border-gray-100 text-gray-400 hover:border-red-200"
                      )}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              <button 
                onClick={handleSaveBaja}
                className="w-full bg-red-600 hover:bg-red-700 text-white font-black py-5 rounded-[1.5rem] shadow-xl transition-all mt-4 uppercase tracking-widest text-xs"
              >
                Confirmar Baja
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Rider Modal */}
      {isAdding && (
        <div className="fixed inset-0 bg-brand-dark/60 backdrop-blur-sm z-[70] flex items-center justify-center p-6">
          <div className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="bg-brand-green p-8 text-white relative">
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -mr-16 -mt-16" />
              <div className="flex items-center justify-between relative z-10">
                <h2 className="text-2xl font-black uppercase tracking-tighter">Nuevo Repartidor</h2>
                <button onClick={() => setIsAdding(false)} className="w-10 h-10 flex items-center justify-center hover:bg-white/10 rounded-full transition-all">
                  <X className="w-6 h-6 text-white/60" />
                </button>
              </div>
            </div>
            
            <div className="p-8 space-y-6">
              <div className="flex justify-center">
                <div className="relative group">
                  <div className="w-32 h-32 bg-brand-gray rounded-[2.5rem] border-2 border-dashed border-brand-green/20 flex items-center justify-center overflow-hidden">
                    {newRider.image ? (
                      <img src={newRider.image} alt="Preview" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <Camera className="w-10 h-10 text-brand-green/20" />
                    )}
                  </div>
                  <label className="absolute bottom-0 right-0 bg-brand-green text-white p-3 rounded-2xl shadow-xl cursor-pointer hover:bg-brand-dark transition-all">
                    <Upload className="w-5 h-5" />
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImageUpload(e, false)} />
                  </label>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Nombre Completo</label>
                <input 
                  type="text" 
                  placeholder="Ej: Juan Pérez"
                  value={newRider.name}
                  onChange={(e) => setNewRider({ ...newRider, name: e.target.value })}
                  className="w-full px-6 py-4 bg-brand-gray border-none rounded-[1.2rem] text-sm font-black focus:ring-2 focus:ring-brand-green/10 outline-none transition-all placeholder:text-gray-400"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Teléfono</label>
                <input 
                  type="tel" 
                  placeholder="Ej: 223 1234567"
                  value={newRider.phone}
                  onChange={(e) => setNewRider({ ...newRider, phone: e.target.value })}
                  className="w-full px-6 py-4 bg-brand-gray border-none rounded-[1.2rem] text-sm font-black focus:ring-2 focus:ring-brand-green/10 outline-none transition-all placeholder:text-gray-400"
                />
              </div>
              <button 
                onClick={handleAddRider}
                disabled={!newRider.name}
                className="w-full bg-brand-green hover:bg-brand-dark disabled:bg-gray-100 text-white font-black py-5 rounded-[1.5rem] shadow-xl transition-all mt-4 uppercase tracking-widest text-xs"
              >
                Guardar Repartidor
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Rider Modal */}
      {isEditing && editRider && (
        <div className="fixed inset-0 bg-brand-dark/60 backdrop-blur-sm z-[70] flex items-center justify-center p-6">
          <div className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="bg-brand-gold p-8 text-white relative">
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -mr-16 -mt-16" />
              <div className="flex items-center justify-between relative z-10">
                <h2 className="text-2xl font-black uppercase tracking-tighter">Editar Repartidor</h2>
                <button onClick={() => setIsEditing(false)} className="w-10 h-10 flex items-center justify-center hover:bg-white/10 rounded-full transition-all">
                  <X className="w-6 h-6 text-white/60" />
                </button>
              </div>
            </div>
            
            <div className="p-8 space-y-6">
              <div className="flex justify-center">
                <div className="relative group">
                  <div className="w-32 h-32 bg-brand-gray rounded-[2.5rem] border-2 border-dashed border-brand-gold/20 flex items-center justify-center overflow-hidden">
                    {editRider.image ? (
                      <img src={editRider.image} alt="Preview" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <Camera className="w-10 h-10 text-brand-gold/20" />
                    )}
                  </div>
                  <label className="absolute bottom-0 right-0 bg-brand-gold text-white p-3 rounded-2xl shadow-xl cursor-pointer hover:bg-brand-gold/80 transition-all">
                    <Upload className="w-5 h-5" />
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImageUpload(e, true)} />
                  </label>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Nombre Completo</label>
                <input 
                  type="text" 
                  value={editRider.name}
                  onChange={(e) => setEditRider({ ...editRider, name: e.target.value })}
                  className="w-full px-6 py-4 bg-brand-gray border-none rounded-[1.2rem] text-sm font-black focus:ring-2 focus:ring-brand-gold/10 outline-none transition-all"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Teléfono</label>
                <input 
                  type="tel" 
                  value={editRider.phone}
                  onChange={(e) => setEditRider({ ...editRider, phone: e.target.value })}
                  className="w-full px-6 py-4 bg-brand-gray border-none rounded-[1.2rem] text-sm font-black focus:ring-2 focus:ring-brand-gold/10 outline-none transition-all"
                />
              </div>
              <button 
                onClick={handleEditRider}
                disabled={!editRider.name}
                className="w-full bg-brand-gold hover:bg-brand-gold/90 disabled:bg-gray-100 text-white font-black py-5 rounded-[1.5rem] shadow-xl transition-all mt-4 uppercase tracking-widest text-xs"
              >
                Guardar Cambios
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
