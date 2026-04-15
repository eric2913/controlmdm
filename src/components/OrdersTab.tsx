import { useState, useCallback, useEffect } from "react";
import { Search, Calendar, Filter, Trash2, Edit2, MapPin, Store as StoreIcon, User, Bike, ClipboardList, DollarSign, CloudRain, CheckSquare, Square, Check, LogOut, AlertCircle, Loader2, X, ChevronRight } from "lucide-react";
import { Order, Store, Debt, CompletionEvent, AppSettings, HistoryEntry } from "../types";
import { cn, formatTime24 } from "../lib/utils";
import { toast } from "sonner";
import HistoryTab from "./HistoryTab";

interface OrdersTabProps {
  orders: Order[];
  stores: Store[];
  onEdit: (order: Order) => void;
  onDelete: (id: string) => void;
  onDeleteBulk: (ids: string[]) => void;
  onUpdateStore: (orderId: string, newStoreName: string) => void;
  debts: Debt[];
  onDeleteDebt: (id: string) => void;
  onEditDebt: (id: string, newAmount: number) => void;
  completions: CompletionEvent[];
  onDeleteCompletion: (id: string) => void;
  onUpdate: (order: Order) => void;
  onNavigateToTab: (tab: 'orders' | 'stores' | 'riders', search?: string) => void;
  onToggleRain: (orderIds: string[]) => void;
  settings: AppSettings;
  onConfirmAction: (type: 'password' | 'confirm', title: string, message: string, onConfirm: () => void) => void;
  initialSearchTerm?: string;
  onLoadHistoryEntry: (entry: HistoryEntry) => void;
}

const formatDate = (dateStr: string) => {
  if (!dateStr) return "";
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  const [year, month, day] = parts;
  return `${day}/${month}/${year.slice(-2)}`;
};

export default function OrdersTab({ 
  orders, 
  stores, 
  onEdit, 
  onDelete, 
  onDeleteBulk,
  onUpdateStore, 
  debts, 
  onDeleteDebt,
  onEditDebt,
  completions,
  onDeleteCompletion,
  onUpdate,
  onNavigateToTab,
  onToggleRain,
  settings,
  onConfirmAction,
  initialSearchTerm = "",
  onLoadHistoryEntry
}: OrdersTabProps) {
  const [searchTerm, setSearchTerm] = useState(initialSearchTerm);
  const [dateFilter, setDateFilter] = useState<"all" | "today" | "custom">("today");
  const [viewType, setViewType] = useState<"orders" | "debts" | "history">("orders");
  const [customDate, setCustomDate] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [lastSelectedId, setLastSelectedId] = useState<string | null>(null);
  const [editingDebtId, setEditingDebtId] = useState<string | null>(null);
  const [editDebtAmount, setEditDebtAmount] = useState<string>("");
  const [selectingStoreOrderId, setSelectingStoreOrderId] = useState<string | null>(null);

  // Sync with initialSearchTerm when it changes
  useEffect(() => {
    if (initialSearchTerm) {
      setSearchTerm(initialSearchTerm);
      // If we are searching for a specific rider, show all dates to find the order
      setDateFilter("all");
    }
  }, [initialSearchTerm]);

  const getAddressCost = (distanceKm: number) => {
    if (!settings) return 0;
    const rate = settings.distanceRates.find(r => distanceKm >= r.min && distanceKm <= r.max);
    if (rate) return rate.value;
    if (distanceKm > 9.5) {
      const lastRate = settings.distanceRates[settings.distanceRates.length - 1];
      return lastRate.value + (distanceKm - 9.5) * settings.ratePerKm;
    }
    return distanceKm * settings.ratePerKm;
  };

  const filterItem = (item: any) => {
    const matchesSearch = 
      (item.rider?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
      (item.store?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
      (item.deliveryAddresses?.some((addr: string) => addr.toLowerCase().includes(searchTerm.toLowerCase())) || false) ||
      (item.rawText?.toLowerCase() || "").includes(searchTerm.toLowerCase());

    const itemDate = item.date || item.timestamp.split('T')[0];
    const today = new Date().toISOString().split('T')[0];

    let matchesDate = true;
    if (dateFilter === "today") {
      matchesDate = itemDate === today;
    } else if (dateFilter === "custom") {
      if (startDate && endDate) {
        matchesDate = itemDate >= startDate && itemDate <= endDate;
      } else if (customDate) {
        matchesDate = itemDate === customDate;
      }
    }

    return matchesSearch && matchesDate;
  };

  const filteredOrders = orders.filter(filterItem).sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  const filteredDebts = debts.filter(filterItem).sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  const filteredCompletions = completions.filter(filterItem).sort((a, b) => a.timestamp.localeCompare(b.timestamp));

  const handleSelectOrder = (id: string, event: React.MouseEvent | React.ChangeEvent) => {
    const isShift = (event as React.MouseEvent).shiftKey;
    const isCtrl = (event as React.MouseEvent).ctrlKey || (event as React.MouseEvent).metaKey;

    if (isShift && lastSelectedId) {
      const currentIndex = filteredOrders.findIndex(o => o.id === id);
      const lastIndex = filteredOrders.findIndex(o => o.id === lastSelectedId);
      const start = Math.min(currentIndex, lastIndex);
      const end = Math.max(currentIndex, lastIndex);
      const rangeIds = filteredOrders.slice(start, end + 1).map(o => o.id);
      
      setSelectedOrderIds(prev => {
        const newSelection = [...new Set([...prev, ...rangeIds])];
        return newSelection;
      });
    } else if (isCtrl) {
      setSelectedOrderIds(prev => 
        prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
      );
    } else {
      setSelectedOrderIds(prev => 
        prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
      );
    }
    setLastSelectedId(id);
  };

  const handleSelectAll = () => {
    if (selectedOrderIds.length === filteredOrders.length) {
      setSelectedOrderIds([]);
    } else {
      setSelectedOrderIds(filteredOrders.map(o => o.id));
    }
  };

  const handleToggleRainBulk = () => {
    if (selectedOrderIds.length > 0) {
      onToggleRain(selectedOrderIds);
      setSelectedOrderIds([]);
      toast.success("Recargo por lluvia actualizado");
    }
  };

  const handleDeleteBulk = () => {
    if (selectedOrderIds.length > 0) {
      onConfirmAction('password', 'Borrar Pedidos', 'Ingrese la contraseña para borrar los pedidos seleccionados:', () => {
        onConfirmAction('confirm', 'Confirmar Eliminación', `¿Estás seguro de borrar ${selectedOrderIds.length} pedidos?`, () => {
          onDeleteBulk(selectedOrderIds);
          setSelectedOrderIds([]);
        });
      });
    }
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

  return (
    <div className="space-y-6">
      <div className={cn(
        "bg-white rounded-3xl p-4 shadow-soft border border-gray-100 space-y-4 mb-6",
        viewType === "history" && "pb-2"
      )}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex p-1 bg-brand-gray rounded-xl gap-1">
              <button
                onClick={() => setViewType("orders")}
                className={cn(
                  "px-4 py-2 rounded-lg text-xs font-black transition-all uppercase tracking-tight",
                  viewType === "orders" ? "bg-brand-green text-white shadow-md" : "text-gray-500 hover:text-brand-green"
                )}
              >
                Pedidos ({filteredOrders.length})
              </button>
              <button
                onClick={() => setViewType("debts")}
                className={cn(
                  "px-4 py-2 rounded-lg text-xs font-black transition-all uppercase tracking-tight",
                  viewType === "debts" ? "bg-brand-green text-white shadow-md" : "text-gray-500 hover:text-brand-green"
                )}
              >
                Deudas ({filteredDebts.length})
              </button>
              <button
                onClick={() => setViewType("history")}
                className={cn(
                  "px-4 py-2 rounded-lg text-xs font-black transition-all uppercase tracking-tight",
                  viewType === "history" ? "bg-brand-green text-white shadow-md" : "text-gray-500 hover:text-brand-green"
                )}
              >
                Historial
              </button>
            </div>

            {viewType === "orders" && filteredOrders.length > 0 && (
              <button
                onClick={handleSelectAll}
                className={cn(
                  "flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-tight transition-all",
                  selectedOrderIds.length === filteredOrders.length
                    ? "bg-brand-green text-white"
                    : "bg-brand-gray text-brand-green"
                )}
              >
                {selectedOrderIds.length === filteredOrders.length ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}
                {selectedOrderIds.length === filteredOrders.length ? "Deseleccionar" : "Todo"}
              </button>
            )}

            {selectedOrderIds.length > 0 && viewType === "orders" && (
              <div className="flex gap-1 animate-in zoom-in-95">
                <button
                  onClick={handleToggleRainBulk}
                  className="flex items-center gap-2 px-4 py-2 bg-brand-gold text-white rounded-xl text-[10px] font-black uppercase tracking-tight shadow-md"
                >
                  <CloudRain className="w-4 h-4" />
                  Lluvia ({selectedOrderIds.length})
                </button>
                <button
                  onClick={handleDeleteBulk}
                  className="flex items-center gap-2 px-4 py-2 bg-red-500 text-white rounded-xl text-[10px] font-black uppercase tracking-tight shadow-md"
                >
                  <Trash2 className="w-4 h-4" />
                  Borrar ({selectedOrderIds.length})
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setDateFilter("all")}
              className={cn(
                "px-4 py-2 rounded-xl text-[10px] font-black transition-all uppercase tracking-tight",
                dateFilter === "all" ? "bg-brand-gold text-white shadow-md" : "bg-brand-gray text-gray-500 hover:bg-gray-200"
              )}
            >
              Todos
            </button>
            <button
              onClick={() => setDateFilter("today")}
              className={cn(
                "px-4 py-2 rounded-xl text-[10px] font-black transition-all uppercase tracking-tight",
                dateFilter === "today" ? "bg-brand-gold text-white shadow-md" : "bg-brand-gray text-gray-500 hover:bg-gray-200"
              )}
            >
              Hoy
            </button>
            <button
              onClick={() => setDateFilter("custom")}
              className={cn(
                "px-4 py-2 rounded-xl text-[10px] font-black transition-all uppercase tracking-tight flex items-center gap-1",
                dateFilter === "custom" ? "bg-brand-gold text-white shadow-md" : "bg-brand-gray text-gray-500 hover:bg-gray-200"
              )}
            >
              <Calendar className="w-3 h-3" />
              Filtrar
            </button>
          </div>
        </div>

        {viewType !== "history" && (
          <>
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder={
                  viewType === "orders" ? "Buscar por repartidor, local o dirección..." : 
                  viewType === "debts" ? "Buscar en deudas..." : "Buscar en historial..."
                }
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-3 bg-brand-gray border-none rounded-xl text-xs font-bold focus:ring-2 focus:ring-brand-green/10 outline-none transition-all placeholder:text-gray-400"
              />
            </div>

            {dateFilter === "custom" && (
              <div className="flex flex-wrap gap-4 p-5 bg-gray-50 rounded-2xl border border-gray-100 animate-in fade-in slide-in-from-top-2">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Desde / Día Único</label>
                  <input
                    type="date"
                    value={startDate || customDate}
                    onChange={(e) => {
                      if (endDate) setStartDate(e.target.value);
                      else setCustomDate(e.target.value);
                    }}
                    className="p-2.5 bg-white border border-gray-200 rounded-xl text-sm font-bold outline-none focus:ring-2 focus:ring-brand-green/20"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Hasta (Opcional)</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => {
                      setEndDate(e.target.value);
                      if (!startDate && customDate) setStartDate(customDate);
                    }}
                    className="p-2.5 bg-white border border-gray-200 rounded-xl text-sm font-bold outline-none focus:ring-2 focus:ring-brand-green/20"
                  />
                </div>
                <button 
                  onClick={() => {
                    setStartDate("");
                    setEndDate("");
                    setCustomDate("");
                  }}
                  className="self-end px-4 py-2.5 text-[10px] font-black text-red-500 hover:bg-red-50 rounded-xl transition-all uppercase tracking-widest"
                >
                  Limpiar
                </button>
              </div>
            )}
          </>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4">
        {viewType === "orders" ? (
          filteredOrders.length > 0 ? (
            filteredOrders.map((order) => (
              <div 
                key={order.id} 
                onClick={(e) => handleSelectOrder(order.id, e)}
                className={cn(
                  "bg-white p-3 rounded-2xl shadow-sm border transition-all hover:shadow-md group relative cursor-pointer",
                  order.isUncertain ? "border-amber-200 bg-amber-50/20" : "border-gray-100",
                  selectedOrderIds.includes(order.id) ? "border-brand-gold ring-2 ring-brand-gold/10 bg-brand-gold/5" : ""
                )}
              >
                <div className="flex flex-col lg:flex-row lg:items-center gap-4 lg:gap-8 relative z-10">
                  {order.isUncertain && (
                    <div className="absolute -top-1 -right-1 bg-amber-500 text-white p-1 rounded-full shadow-lg z-20">
                      <AlertCircle className="w-3 h-3" />
                    </div>
                  )}
                  {/* 1. Time & Date (Left) */}
                  <div className="flex flex-col items-start min-w-[90px] shrink-0">
                    <span className="text-2xl font-black text-brand-gold leading-none tracking-tighter">
                      {formatTime24(order.timestamp.split('T')[1]?.substring(0, 5) || order.timestamp)}
                    </span>
                    <span className="text-[11px] font-bold text-gray-300 uppercase tracking-tighter mt-1">
                      {formatDate(order.date || order.timestamp.split('T')[0])}
                    </span>
                  </div>

                  {/* 2. Rider Name */}
                  <div className="min-w-[150px] shrink-0">
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        onNavigateToTab('riders', order.rider);
                      }}
                      className="text-left group/rider w-full"
                    >
                      <h4 className="font-black text-[17px] text-brand-green uppercase leading-[1.1] group-hover/rider:text-brand-gold transition-colors">
                        {order.rider}
                      </h4>
                    </button>
                  </div>

                  {/* 3. Store Badge */}
                  <div className="shrink-0 relative">
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        if (order.isUncertain) {
                          setSelectingStoreOrderId(order.id);
                        } else {
                          onNavigateToTab('stores', order.store);
                        }
                      }}
                      className={cn(
                        "text-[11px] font-black uppercase px-6 py-2.5 rounded-2xl shadow-sm transition-all border flex items-center gap-2",
                        order.isUncertain 
                          ? "bg-amber-50 text-amber-600 border-amber-200 animate-pulse hover:bg-amber-100" 
                          : "bg-gray-100/70 text-gray-500 border-gray-50 hover:bg-brand-gold/10 hover:text-brand-gold"
                      )}
                    >
                      {order.store}
                      {order.isUncertain && <AlertCircle className="w-3 h-3" />}
                    </button>

                    {/* Store Selection Dropdown/Modal Overlay */}
                    {selectingStoreOrderId === order.id && (
                      <div 
                        className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/20 backdrop-blur-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectingStoreOrderId(null);
                        }}
                      >
                        <div 
                          className="bg-white rounded-3xl shadow-2xl border border-gray-100 p-6 w-full max-w-sm animate-in zoom-in-95 duration-200"
                          onClick={e => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-between mb-4">
                            <h3 className="text-sm font-black text-brand-green uppercase">Seleccionar Local Correcto</h3>
                            <button onClick={() => setSelectingStoreOrderId(null)} className="text-gray-400 hover:text-gray-600">
                              <X className="w-5 h-5" />
                            </button>
                          </div>
                          <div className="grid grid-cols-1 gap-2 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                            {stores.map(s => (
                              <button
                                key={s.id}
                                onClick={() => {
                                  onUpdateStore(order.id, s.name);
                                  setSelectingStoreOrderId(null);
                                  toast.success(`Local actualizado a ${s.name}`);
                                }}
                                className="w-full text-left p-3 rounded-xl hover:bg-brand-gray text-xs font-bold text-gray-600 transition-colors flex items-center justify-between group"
                              >
                                {s.name}
                                <ChevronRight className="w-4 h-4 text-gray-300 group-hover:text-brand-gold" />
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 4. Addresses (Middle) */}
                  <div className="flex-1 min-w-0 flex flex-col gap-2">
                    {order.deliveryAddresses.map((addr, i) => {
                      const isUnverified = order.unverifiedAddresses?.includes(addr);
                      const distance = order.addressDistances?.[i];
                      return (
                        <div key={i} className="flex items-center gap-2.5 group/addr">
                          <div className={cn(
                            "w-1.5 h-1.5 rounded-full shrink-0",
                            isUnverified ? "bg-red-500 animate-pulse" : "bg-brand-gold"
                          )} />
                          <span className="text-[11px] font-bold text-gray-600 truncate">
                            {addr}
                          </span>
                          {(distance !== undefined || (order.deliveryAddresses.length === 1 && order.distanceKm > 0)) && (
                            <span className="text-[10px] font-black text-brand-gold shrink-0">
                              ({(distance !== undefined ? distance : order.distanceKm).toFixed(1)}k - ${getAddressCost(distance !== undefined ? distance : order.distanceKm).toLocaleString()})
                            </span>
                          )}
                          {isUnverified && (
                            <AlertCircle className="w-3 h-3 text-red-500 shrink-0" />
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* 5. Rain & Earnings & Actions (Right) */}
                  <div className="flex items-center gap-6 shrink-0 ml-auto">
                    {/* Rain Icon & Recalculate */}
                    <div className="flex items-center gap-2">
                      {(!order.addressDistances || order.addressDistances.length === 0) && order.deliveryAddresses.length > 0 && (
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            onUpdate(order);
                          }}
                          className="w-10 h-10 bg-amber-50/50 hover:bg-amber-100 rounded-xl text-amber-600 transition-all flex items-center justify-center border border-amber-100/50"
                          title="Recalcular distancias"
                        >
                          <Loader2 className="w-4 h-4 animate-spin-slow" />
                        </button>
                      )}
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleRain([order.id]);
                        }}
                        className={cn(
                          "w-10 h-10 rounded-xl transition-all border flex items-center justify-center",
                          order.isRainy 
                            ? "bg-blue-50 border-blue-200 text-blue-600" 
                            : "bg-white border-gray-100 text-gray-300 hover:text-blue-400"
                        )}
                      >
                        <CloudRain className="w-5 h-5" />
                      </button>
                    </div>

                    {/* Earnings */}
                    <div className="text-right min-w-[110px]">
                      <p className="text-[26px] font-black text-brand-green leading-none tracking-tighter">
                        ${order.earnings?.toLocaleString() || 0}
                      </p>
                      <p className="text-[11px] font-black text-brand-gold uppercase tracking-tighter mt-1">
                        {order.distanceKm?.toFixed(1)} KM
                      </p>
                    </div>

                    {/* Checkbox & Edit/Delete */}
                    <div className="flex items-center gap-4 pl-4 border-l border-gray-100">
                      <div className={cn(
                        "w-8 h-8 rounded-xl border-2 flex items-center justify-center transition-all cursor-pointer",
                        selectedOrderIds.includes(order.id) 
                          ? "bg-brand-gold border-brand-gold text-white shadow-md" 
                          : "border-gray-200 bg-white hover:border-brand-gold/30"
                      )}>
                        {selectedOrderIds.includes(order.id) && <Check className="w-5 h-5 stroke-[4]" />}
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            onEdit(order);
                          }}
                          className="w-8 h-8 bg-gray-50 hover:bg-brand-green/5 rounded-lg text-gray-400 hover:text-brand-green transition-all flex items-center justify-center border border-gray-100"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            onDelete(order.id);
                          }}
                          className="w-8 h-8 bg-gray-50 hover:bg-red-50 rounded-lg text-gray-400 hover:text-red-500 transition-all flex items-center justify-center border border-gray-100"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-20 bg-white rounded-[2rem] border border-dashed border-gray-200">
              <ClipboardList className="w-16 h-16 text-gray-100 mx-auto mb-4" />
              <p className="text-gray-400 font-black uppercase tracking-widest text-xs">No se encontraron pedidos</p>
            </div>
          )
        ) : viewType === "debts" ? (
          filteredDebts.length > 0 ? (
            filteredDebts.map((debt) => (
              <div 
                key={debt.id} 
                className="bg-white p-3 rounded-2xl shadow-sm border border-red-500/20 transition-all hover:shadow-md group relative"
              >
                <div className="flex items-center justify-between gap-3 relative z-10">
                  <div className="flex items-center gap-3">
                    <div className="bg-red-50 p-2 rounded-lg">
                      <DollarSign className="w-4 h-4 text-red-500" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="font-black text-sm text-brand-green uppercase truncate">{debt.rider}</h4>
                        <span className="text-[8px] font-bold text-gray-400">
                          {formatDate(debt.date || debt.timestamp.split('T')[0])}
                        </span>
                      </div>
                      <p className="text-[8px] font-black text-red-500 uppercase tracking-widest">Deuda Pendiente</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      {editingDebtId === debt.id ? (
                        <div className="flex items-center gap-1">
                          <span className="text-sm font-black text-red-500">$</span>
                          <input
                            type="number"
                            value={editDebtAmount}
                            onChange={(e) => setEditDebtAmount(e.target.value)}
                            className="w-20 p-1 bg-red-50 border border-red-200 rounded-md text-sm font-black text-red-500 outline-none"
                            autoFocus
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveDebt(debt.id);
                              if (e.key === 'Escape') setEditingDebtId(null);
                            }}
                          />
                        </div>
                      ) : (
                        <p className="text-lg font-black text-red-500 leading-none">${debt.amount?.toLocaleString() || 0}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      {editingDebtId === debt.id ? (
                        <button 
                          onClick={() => handleSaveDebt(debt.id)}
                          className="w-8 h-8 bg-brand-green text-white rounded-lg flex items-center justify-center"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                      ) : (
                        <button 
                          onClick={() => handleEditDebt(debt)}
                          className="w-8 h-8 bg-brand-gray hover:bg-brand-green/5 rounded-lg text-gray-400 hover:text-brand-green transition-all flex items-center justify-center"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button 
                        onClick={() => onDeleteDebt(debt.id)}
                        className="w-8 h-8 bg-brand-gray hover:bg-red-50 rounded-lg text-gray-400 hover:text-red-500 transition-all flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
                
                <div className="mt-2 pt-2 border-t border-gray-100">
                  <p className="text-[9px] text-gray-400 font-bold italic truncate">
                    "{debt.rawText}"
                  </p>
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-20 bg-white rounded-[2rem] border border-dashed border-gray-200">
              <DollarSign className="w-16 h-16 text-gray-100 mx-auto mb-4" />
              <p className="text-gray-400 font-black uppercase tracking-widest text-xs">No se encontraron deudas</p>
            </div>
          )
        ) : (
          <HistoryTab onLoadEntry={onLoadHistoryEntry} />
        )}
      </div>
    </div>
  );
}
