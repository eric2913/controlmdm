/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useMemo } from "react";
import { Plus, Settings, BarChart3, ClipboardList, MapPin, Bike, DollarSign, Loader2, CloudRain, Home, Calendar, Trash2, Download, AlertCircle, History } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Order, Store, AppSettings, RiderStats, StoreStats, Debt, Rider, DistanceRate, CompletionEvent, HistoryEntry } from "./types";
import { parseChatText } from "./lib/gemini";
import { calculateDistance, initMaps } from "./lib/maps";
import { cn, saveToHistory } from "./lib/utils";

// Components
import InputSection from "./components/InputSection";
import Dashboard from "./components/Dashboard";
import OrdersTab from "./components/OrdersTab";
import StoresTab from "./components/StoresTab";
import RidersTab from "./components/RidersTab";
import WeeklyTab from "./components/WeeklyTab";
import ConfigTab from "./components/ConfigTab";
import HistoryTab from "./components/HistoryTab";
import StatsTab from "./components/StatsTab";
import EditOrderModal from "./components/EditOrderModal";
import { User, Store as StoreIcon } from "lucide-react";
import { Toaster, toast } from "sonner";

const INITIAL_STORES: string[] = [
  "Rabona", "Chiqui Patagones", "Jeipi Constitucio", "Simona Perla", "Paso XX", "Peppers",
  "DonAntonio Jara", "Sans Weizen", "Pepes", "La Roty", "Onur", "Don Antonio Santa Fe",
  "Glutoms", "Jeipi Mitre", "Bushido", "Bois", "Maria Bonita", "Chiqui Cordoba",
  "Sakana", "Gourmet", "Simona talca", "Tekomo", "Wai", "Huija", "Fabric Sushi",
  "Aji club", "Lola Papusa", "Lisboa"
];

const DEFAULT_STORES: Store[] = INITIAL_STORES.map((name, i) => ({
  id: i.toString(),
  name,
  address: "",
  zone: 'ZONA CENTRO',
}));

const DEFAULT_DISTANCE_RATES: DistanceRate[] = [
  { min: 0, max: 1.0, value: 2100 },
  { min: 1.1, max: 1.5, value: 2300 },
  { min: 1.6, max: 2.0, value: 2600 },
  { min: 2.1, max: 2.5, value: 2900 },
  { min: 2.6, max: 3.0, value: 3200 },
  { min: 3.1, max: 3.5, value: 3600 },
  { min: 3.6, max: 4.0, value: 4000 },
  { min: 4.1, max: 4.5, value: 4400 },
  { min: 4.6, max: 5.0, value: 4800 },
  { min: 5.1, max: 5.5, value: 5500 },
  { min: 5.6, max: 6.0, value: 5900 },
  { min: 6.1, max: 6.5, value: 6300 },
  { min: 6.6, max: 7.0, value: 7000 },
  { min: 7.1, max: 7.5, value: 7300 },
  { min: 7.6, max: 8.0, value: 7600 },
  { min: 8.1, max: 8.5, value: 8000 },
  { min: 8.6, max: 9.0, value: 8500 },
  { min: 9.1, max: 9.5, value: 9000 },
];

const DEFAULT_SETTINGS: AppSettings = {
  ratePerKm: 150,
  distanceRates: DEFAULT_DISTANCE_RATES,
  rainSurcharge: 500,
  city: "Mar del Plata",
  country: "Argentina",
  adminPassword: "admin",
};

export default function App() {
  const [orders, setOrders] = useState<Order[]>(() => {
    const saved = localStorage.getItem("mardelmotos_orders");
    return saved ? JSON.parse(saved) : [];
  });
  const [debts, setDebts] = useState<Debt[]>(() => {
    const saved = localStorage.getItem("mardelmotos_debts");
    return saved ? JSON.parse(saved) : [];
  });
  const [stores, setStores] = useState<Store[]>(() => {
    const saved = localStorage.getItem("mardelmotos_stores");
    const parsed = saved ? JSON.parse(saved) : DEFAULT_STORES;
    return parsed.map((s: any) => ({
      ...s,
      zone: s.zone || 'ZONA CENTRO'
    }));
  });
  const [riders, setRiders] = useState<Rider[]>(() => {
    const saved = localStorage.getItem("mardelmotos_riders");
    return saved ? JSON.parse(saved) : [];
  });
  const [completions, setCompletions] = useState<CompletionEvent[]>(() => {
    const saved = localStorage.getItem("mardelmotos_completions");
    return saved ? JSON.parse(saved) : [];
  });
  const [settings, setSettings] = useState<AppSettings>(() => {
    const saved = localStorage.getItem("mardelmotos_settings");
    if (!saved) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(saved);
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      distanceRates: parsed.distanceRates || DEFAULT_DISTANCE_RATES,
    };
  });
  const [isProcessing, setIsProcessing] = useState(false);
  const [activeTab, setActiveTab] = useState<"home" | "orders" | "stores" | "riders" | "stats" | "config">("home");
  const [tabSearchTerm, setTabSearchTerm] = useState("");
  const [analyzedDate, setAnalyzedDate] = useState<string | null>(null);
  const [dateWarning, setDateWarning] = useState<string | null>(null);

  const handleTabChange = (tab: "home" | "orders" | "stores" | "riders" | "stats" | "config") => {
    setActiveTab(tab);
    setTabSearchTerm("");
  };
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    // Initialize maps loader early
    initMaps();

    // One-time migration for new prices (10/04/26)
    const migrationKey = "mardelmotos_migration_20260410_v2";
    if (!localStorage.getItem(migrationKey)) {
      setSettings(prev => ({
        ...prev,
        distanceRates: DEFAULT_DISTANCE_RATES,
        rainSurcharge: 500
      }));
      localStorage.setItem(migrationKey, "true");
    }
  }, []);

  const [modal, setModal] = useState<{
    isOpen: boolean;
    type: 'password' | 'confirm';
    title: string;
    message: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    type: 'confirm',
    title: '',
    message: '',
    onConfirm: () => {},
  });

  const openModal = (type: 'password' | 'confirm', title: string, message: string, onConfirm: () => void) => {
    setModal({ isOpen: true, type, title, message, onConfirm });
  };

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    localStorage.setItem("mardelmotos_orders", JSON.stringify(orders));
  }, [orders]);

  useEffect(() => {
    localStorage.setItem("mardelmotos_debts", JSON.stringify(debts));
  }, [debts]);

  useEffect(() => {
    localStorage.setItem("mardelmotos_stores", JSON.stringify(stores));
  }, [stores]);

  useEffect(() => {
    localStorage.setItem("mardelmotos_riders", JSON.stringify(riders));
  }, [riders]);

  useEffect(() => {
    localStorage.setItem("mardelmotos_settings", JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    localStorage.setItem("mardelmotos_completions", JSON.stringify(completions));
  }, [completions]);

    const calculateEarnings = (distanceKm: number, isRainy: boolean = false, addressCount: number = 1) => {
      const rate = settings.distanceRates.find(r => distanceKm >= r.min && distanceKm <= r.max);
      let earnings = 0;
      if (rate) {
        earnings = rate.value;
      } else if (distanceKm > 9.5) {
        const lastRate = settings.distanceRates[settings.distanceRates.length - 1];
        earnings = lastRate.value + (distanceKm - 9.5) * settings.ratePerKm;
      } else {
        earnings = distanceKm * settings.ratePerKm;
      }

      if (isRainy) {
        earnings += (settings.rainSurcharge * addressCount);
      }
      return earnings;
    };

    const updateOrderCalculations = async (order: Order, newStoreName?: string) => {
      const storeName = newStoreName || order.store;
      const store = stores.find(s => s.name.toLowerCase() === storeName.toLowerCase());
      const finalStoreName = store?.name || storeName;
      const origin = store?.address || `${finalStoreName}, ${settings.city}, ${settings.country}`;
      const destinations = order.deliveryAddresses.map((addr: string) => `${addr}, ${settings.city}, ${settings.country}`);
      
      try {
        const { distanceKm, addressDistances } = await calculateDistance(origin, destinations);
        const earnings = calculateEarnings(distanceKm, order.isRainy, order.deliveryAddresses.length);

        // Identify unverified addresses (those with 0 distance or failed calculation)
        const unverifiedAddresses = order.deliveryAddresses.filter((addr, i) => !addressDistances[i] || addressDistances[i] === 0);

        return {
          ...order,
          store: storeName,
          distanceKm,
          addressDistances,
          unverifiedAddresses,
          earnings,
          isUncertain: unverifiedAddresses.length > 0
        };
      } catch (error: any) {
        console.error("Error calculating distance:", error);
        toast.error("Error al calcular distancia", {
          description: error.message,
          duration: 10000
        });
        return {
          ...order,
          store: storeName,
          isUncertain: true
        };
      }
    };

    const handleUpdateStore = async (orderId: string, newStoreName: string) => {
      const order = orders.find(o => o.id === orderId);
      if (!order) return;

      setIsProcessing(true);
      try {
        const updatedOrder = await updateOrderCalculations(order, newStoreName);
        setOrders(orders.map(o => o.id === orderId ? updatedOrder : o));
      } catch (error) {
        console.error("Error updating store:", error);
      } finally {
        setIsProcessing(false);
      }
    };

    const handleSaveEditedOrder = async (updated: Order) => {
      setIsProcessing(true);
      try {
        const recalculated = await updateOrderCalculations(updated);
        setOrders(orders.map(o => o.id === updated.id ? recalculated : o));
        setEditingOrder(null);
      } catch (error) {
        console.error("Error saving order:", error);
      } finally {
        setIsProcessing(false);
      }
    };

  const handleUpdateOrder = async (order: Order) => {
    const updatedOrder = await updateOrderCalculations(order);
    setOrders(prev => prev.map(o => o.id === order.id ? updatedOrder : o));
    toast.success("Pedido actualizado correctamente");
  };

  const handleProcessText = async (text: string) => {
    if (!text.trim()) return;
    setIsProcessing(true);
    try {
      const result = await parseChatText(text, stores.map(s => s.name));
      const { orders: parsedOrders, debts: parsedDebts, completions: parsedCompletions, warnings, analyzedDate: pDate, dateWarning: pWarning } = result;
      
      setAnalyzedDate(pDate || null);
      setDateWarning(pWarning || null);

      if (warnings && warnings.length > 0) {
        warnings.forEach((w: any) => {
          (toast.warning as any)("Revisar mensaje", {
            description: w.message,
            duration: 10000,
            onClick: () => {
              setActiveTab("orders");
              if (w.rider) setTabSearchTerm(w.rider);
            },
            action: {
              label: "Ver Pedido",
              onClick: () => {
                setActiveTab("orders");
                if (w.rider) setTabSearchTerm(w.rider);
              }
            }
          });
        });
      }

      if (parsedOrders.length === 0 && parsedDebts.length === 0 && parsedCompletions.length === 0) {
        if (!warnings || warnings.length === 0) {
          toast.error("No se detectaron datos", {
            description: "Asegúrate de que el formato del chat sea correcto."
          });
        }
        return;
      }

      // Check for uncertain orders
      const uncertainCount = parsedOrders.filter((o: any) => o.isUncertain).length;
      if (uncertainCount > 0) {
        (toast.warning as any)(`Se detectaron ${uncertainCount} pedidos con información dudosa o incompleta.`, {
          description: "Por favor, revísalos manualmente en la lista de pedidos.",
          duration: 8000,
          onClick: () => setActiveTab("orders"),
          action: {
            label: "Ir a Pedidos",
            onClick: () => setActiveTab("orders")
          }
        });
      }

      // Process distances and earnings
      const processedOrders = await Promise.all(parsedOrders.map(async (order: any) => {
        const store = stores.find(s => s.name.toLowerCase() === order.store.toLowerCase());
        const storeName = store?.name || order.store;
        const origin = store?.address || `${storeName}, ${settings.city}, ${settings.country}`;
        const destinations = order.deliveryAddresses.map((addr: string) => `${addr}, ${settings.city}, ${settings.country}`);
        
        try {
          const { distanceKm, addressDistances } = await calculateDistance(origin, destinations);
          const earnings = calculateEarnings(distanceKm, false, order.deliveryAddresses.length);

          // Identify unverified addresses
          const unverifiedAddresses = order.deliveryAddresses.filter((addr: string, i: number) => !addressDistances[i] || addressDistances[i] === 0);

          return {
            ...order,
            id: Math.random().toString(36).substr(2, 9),
            distanceKm,
            addressDistances,
            unverifiedAddresses,
            earnings,
            isRainy: false,
            isUncertain: order.isUncertain || unverifiedAddresses.length > 0
          };
        } catch (error: any) {
          console.error("Distance calculation error for order:", error);
          return {
            ...order,
            id: Math.random().toString(36).substr(2, 9),
            distanceKm: 0,
            earnings: 0,
            isRainy: false,
            isUncertain: true
          };
        }
      }));

      // Update riders list
      const newRiderNames = new Set([
        ...processedOrders.map(o => o.rider), 
        ...parsedDebts.map(d => d.rider),
        ...parsedCompletions.map(c => c.rider)
      ]);
      const updatedRiders = [...riders];
      newRiderNames.forEach(name => {
        if (!updatedRiders.find(r => r.name.toLowerCase() === name.toLowerCase())) {
          updatedRiders.push({ id: Math.random().toString(36).substr(2, 9), name, phone: "" });
        }
      });
      setRiders(updatedRiders);

      setOrders(prev => [...prev, ...processedOrders]);
      setDebts(prev => [...prev, ...parsedDebts.map((d: any) => ({ ...d, id: Math.random().toString(36).substr(2, 9) }))]);
      setCompletions(prev => [...prev, ...parsedCompletions.map((c: any) => ({ ...c, id: Math.random().toString(36).substr(2, 9) }))]);
      
      // Guardar en historial automáticamente
      const historyEntry = {
        analyzedDate: pDate || new Date().toISOString().split('T')[0],
        totals: {
          orders: processedOrders.length,
          debts: parsedDebts.length,
          completions: parsedCompletions.length
        },
        data: {
          orders: processedOrders,
          debts: parsedDebts.map((d: any) => ({ ...d, id: Math.random().toString(36).substr(2, 9) })),
          completions: parsedCompletions.map((c: any) => ({ ...c, id: Math.random().toString(36).substr(2, 9) }))
        },
        activeRiders: Array.from(newRiderNames),
        activeStores: Array.from(new Set(processedOrders.map(o => o.store)))
      };
      saveToHistory(historyEntry);

      toast.success("Chat procesado correctamente", {
        description: `Se agregaron ${processedOrders.length} pedidos, ${parsedDebts.length} deudas y ${parsedCompletions.length} avisos.`
      });
      setActiveTab("orders");
    } catch (error) {
      console.error("Processing error:", error);
      toast.error("Error al procesar el chat");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleLoadHistoryEntry = (entry: HistoryEntry) => {
    setOrders(entry.data.orders);
    setDebts(entry.data.debts);
    setCompletions(entry.data.completions);
    setAnalyzedDate(entry.analyzedDate);
    setActiveTab("orders");
    toast.success(`Turno del ${entry.analyzedDate} cargado correctamente`);
  };

  const checkPassword = (onSuccess: () => void) => {
    openModal('password', 'Acción Protegida', 'Ingrese la contraseña de administrador para confirmar esta acción:', onSuccess);
  };

  const toggleRainForOrders = (ids: string[]) => {
    setOrders(prev => prev.map(o => ids.includes(o.id) ? { ...o, isRainy: !o.isRainy, earnings: calculateEarnings(o.distanceKm || 0, !o.isRainy, o.deliveryAddresses.length) } : o));
  };

  const deleteOrders = (ids: string[]) => {
    setOrders(prev => prev.filter(o => !ids.includes(o.id)));
  };

  const onDeleteDebt = (id: string) => {
    checkPassword(() => {
      setDebts(prev => prev.filter(d => d.id !== id));
      toast.success("Deuda eliminada");
    });
  };

  const onEditDebt = (id: string, newAmount: number) => {
    setDebts(prev => prev.map(d => d.id === id ? { ...d, amount: newAmount } : d));
    toast.success("Monto de deuda actualizado");
  };

  const clearAllData = () => {
    checkPassword(() => {
      openModal('confirm', 'Borrar Todo', '¿Estás seguro de que deseas borrar todos los datos? Esta acción no se puede deshacer.', () => {
        setOrders([]);
        setDebts([]);
        setCompletions([]);
        setRiders([]);
        
        // Explicitly clear localStorage to be absolutely sure
        localStorage.removeItem("mardelmotos_orders");
        localStorage.removeItem("mardelmotos_debts");
        localStorage.removeItem("mardelmotos_completions");
        localStorage.removeItem("mardelmotos_riders");
        
        toast.success("Todos los datos han sido borrados");
      });
    });
  };

  const resetStores = () => {
    checkPassword(() => {
      openModal('confirm', 'Restablecer Locales', '¿Estás seguro de que deseas restablecer la lista de locales a los valores predeterminados? Se perderán las direcciones guardadas.', () => {
        setStores(DEFAULT_STORES);
        toast.success("Lista de locales restablecida");
      });
    });
  };

  const exportToCSV = () => {
    const headers = ["Fecha", "Repartidor", "Local", "Direcciones", "Distancia (km)", "Ganancia ($)", "Lluvia", "Tipo"];
    const rows = [
      ...orders.map(o => [o.date || o.timestamp.split('T')[0], o.rider, o.store, o.deliveryAddresses.join(" | "), o.distanceKm.toFixed(2), o.earnings, o.isRainy ? "Sí" : "No", "Pedido"]),
      ...debts.map(d => [d.date || d.timestamp.split('T')[0], d.rider, d.store, "", "", d.amount, "", "Deuda"]),
      ...completions.map(c => [c.date || c.timestamp.split('T')[0], c.rider, "", "", "", "", "", "Libre"])
    ];

    const csvContent = "data:text/csv;charset=utf-8," 
      + headers.join(",") + "\n"
      + rows.map(e => e.join(",")).join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `mardelmotos_export_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const riderStats: RiderStats[] = useMemo(() => {
    const stats = Object.values(orders.reduce((acc, order) => {
      if (!acc[order.rider]) {
        acc[order.rider] = { name: order.rider, orderCount: 0, totalKm: 0, totalEarnings: 0, totalDebt: 0, orders: [] };
      }
      acc[order.rider].orderCount += 1;
      acc[order.rider].totalKm += order.distanceKm || 0;
      acc[order.rider].totalEarnings += order.earnings || 0;
      acc[order.rider].orders.push(order);
      return acc;
    }, {} as Record<string, RiderStats>));

    // Add debts to rider stats
    debts.forEach(debt => {
      const existing = stats.find(r => r.name.toLowerCase() === debt.rider.toLowerCase());
      if (existing) {
        existing.totalDebt += debt.amount;
      } else {
        stats.push({ name: debt.rider, orderCount: 0, totalKm: 0, totalEarnings: 0, totalDebt: debt.amount, orders: [] });
      }
    });

    return stats;
  }, [orders, debts]);

  const storeStats: StoreStats[] = useMemo(() => {
    const stats = Object.values(orders.reduce((acc, order) => {
      if (!acc[order.store]) {
        acc[order.store] = { name: order.store, orderCount: 0, totalKm: 0, totalDebt: 0, orders: [] };
      }
      acc[order.store].orderCount += 1;
      acc[order.store].totalKm += order.distanceKm || 0;
      acc[order.store].orders.push(order);
      return acc;
    }, {} as Record<string, StoreStats>));

    // Add debts to store stats
    debts.forEach(debt => {
      const existing = stats.find(s => s.name.toLowerCase() === debt.store.toLowerCase());
      if (existing) {
        existing.totalDebt += debt.amount;
      }
    });

    return stats;
  }, [orders, debts]);

  return (
    <div className="min-h-screen bg-[#f8fafc] font-sans selection:bg-brand-green/20 selection:text-brand-green">
      {/* Header */}
      <header className="bg-brand-green text-white py-6 px-6 sticky top-0 z-40 shadow-xl">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <button 
            onClick={() => setActiveTab("home")}
            className="flex items-center gap-4 group"
          >
            <div className="w-12 h-12 bg-white/10 backdrop-blur-md rounded-2xl flex items-center justify-center border border-white/20 group-hover:bg-white/20 transition-all">
              <Bike className="w-7 h-7 text-brand-gold" />
            </div>
            <div className="text-left">
              <h1 className="text-2xl font-black uppercase tracking-tighter leading-none">
                MarDel<span className="text-brand-gold">Motos</span>
              </h1>
              <p className="text-[10px] font-black text-brand-gold/80 uppercase tracking-[0.2em] mt-1">Gestión de Logística</p>
            </div>
          </button>
          
          <div className="flex items-center gap-4">
            <div className="hidden md:block text-right">
              <p className="text-[10px] font-black text-brand-gold uppercase tracking-widest leading-tight">
                {currentTime.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })}
              </p>
              <p className="text-lg font-black leading-none mt-0.5">
                {currentTime.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false })}
              </p>
            </div>
            <button 
              onClick={() => setActiveTab("config")}
              className="p-3 bg-white/10 hover:bg-white/20 rounded-2xl border border-white/10 transition-all"
            >
              <Settings className="w-6 h-6" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8">
        <div className="space-y-8">
          {/* API Key Warning */}
          {!(import.meta as any).env.VITE_GOOGLE_MAPS_API_KEY && (
            <div className="bg-red-50 border-2 border-red-100 rounded-[2rem] p-6 flex flex-col md:flex-row items-center justify-between gap-4 animate-in fade-in slide-in-from-top-4 duration-500">
              <div className="flex items-center gap-4">
                <div className="bg-red-100 p-3 rounded-2xl">
                  <AlertCircle className="w-6 h-6 text-red-600" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-red-900 uppercase tracking-tight">Google Maps no configurado</h3>
                  <p className="text-sm text-red-600 font-medium">Falta la clave de API para calcular distancias y autocompletar direcciones.</p>
                </div>
              </div>
              <button 
                onClick={() => setActiveTab("config")}
                className="px-8 py-3 bg-red-600 text-white font-black rounded-xl hover:bg-red-700 transition-all shadow-lg shadow-red-600/20 uppercase tracking-widest text-[10px]"
              >
                Configurar Ahora
              </button>
            </div>
          )}

          {/* Navigation Card - Matching Reference */}
          <div className="bg-white rounded-[2.5rem] p-4 shadow-soft border border-gray-100 overflow-x-auto custom-scrollbar">
            <div className="flex items-center gap-2 min-w-max">
              <button
                onClick={() => handleTabChange("home")}
                className={cn(
                  "px-8 py-4 rounded-[1.5rem] text-sm font-black transition-all flex items-center gap-3 uppercase tracking-tight",
                  activeTab === "home" ? "bg-brand-green text-white shadow-lg shadow-brand-green/20" : "text-gray-400 hover:bg-brand-bg hover:text-brand-green"
                )}
              >
                <Home className="w-5 h-5" />
                Inicio
              </button>
              <button
                onClick={() => handleTabChange("orders")}
                className={cn(
                  "px-8 py-4 rounded-[1.5rem] text-sm font-black transition-all flex items-center gap-3 uppercase tracking-tight",
                  activeTab === "orders" ? "bg-brand-green text-white shadow-lg shadow-brand-green/20" : "text-gray-400 hover:bg-brand-bg hover:text-brand-green"
                )}
              >
                <ClipboardList className="w-5 h-5" />
                Pedidos
              </button>
              <button
                onClick={() => handleTabChange("stores")}
                className={cn(
                  "px-8 py-4 rounded-[1.5rem] text-sm font-black transition-all flex items-center gap-3 uppercase tracking-tight",
                  activeTab === "stores" ? "bg-brand-green text-white shadow-lg shadow-brand-green/20" : "text-gray-400 hover:bg-brand-bg hover:text-brand-green"
                )}
              >
                <StoreIcon className="w-5 h-5" />
                Locales
              </button>
              <button
                onClick={() => handleTabChange("riders")}
                className={cn(
                  "px-8 py-4 rounded-[1.5rem] text-sm font-black transition-all flex items-center gap-3 uppercase tracking-tight",
                  activeTab === "riders" ? "bg-brand-green text-white shadow-lg shadow-brand-green/20" : "text-gray-400 hover:bg-brand-bg hover:text-brand-green"
                )}
              >
                <User className="w-5 h-5" />
                Repartidores
              </button>
              <button
                onClick={() => handleTabChange("stats")}
                className={cn(
                  "px-8 py-4 rounded-[1.5rem] text-sm font-black transition-all flex items-center gap-3 uppercase tracking-tight",
                  activeTab === "stats" ? "bg-brand-green text-white shadow-lg shadow-brand-green/20" : "text-gray-400 hover:bg-brand-bg hover:text-brand-green"
                )}
              >
                <BarChart3 className="w-5 h-5" />
                Estadísticas
              </button>
            </div>
          </div>

            <AnimatePresence mode="wait">
              {activeTab === "home" ? (
                <motion.div
                  key="home"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-12"
                >
                  <div className="max-w-4xl mx-auto">
                    <InputSection 
                      onProcess={handleProcessText} 
                      isProcessing={isProcessing} 
                      totalStores={stores.length}
                      totalRiders={riders.length}
                      totalOrders={orders.length}
                      analyzedDate={analyzedDate}
                      dateWarning={dateWarning}
                    />
                  </div>
                  
                  <Dashboard 
                    orders={orders} 
                    riderStats={riderStats} 
                    storeStats={storeStats}
                    totalStores={stores.length}
                    totalRiders={riders.length}
                  />
                </motion.div>
              ) : activeTab === "orders" ? (
                <motion.div
                  key="orders"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                >
                  <OrdersTab 
                    orders={orders} 
                    stores={stores}
                    debts={debts}
                    completions={completions}
                    onEdit={(order) => setEditingOrder(order)}
                    onDelete={(id) => {
                      checkPassword(() => {
                        deleteOrders([id]);
                        toast.success("Pedido eliminado");
                      });
                    }}
                    onDeleteBulk={(ids) => {
                      deleteOrders(ids);
                      toast.success(`${ids.length} pedidos eliminados`);
                    }}
                    onDeleteDebt={onDeleteDebt}
                    onEditDebt={onEditDebt}
                    onDeleteCompletion={(id) => {
                      checkPassword(() => {
                        setCompletions(prev => prev.filter(c => c.id !== id));
                        toast.success("Aviso eliminado");
                      });
                    }}
                    onUpdate={handleUpdateOrder}
                    onUpdateStore={handleUpdateStore}
                    onNavigateToTab={(tab, search) => {
                      setActiveTab(tab);
                      if (search) setTabSearchTerm(search);
                    }}
                    onToggleRain={toggleRainForOrders}
                    settings={settings}
                    onConfirmAction={openModal}
                    initialSearchTerm={tabSearchTerm}
                    onLoadHistoryEntry={handleLoadHistoryEntry}
                  />
                </motion.div>
              ) : activeTab === "stores" ? (
                <motion.div
                  key="stores"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                >
                  <StoresTab 
                    stores={stores}
                    setStores={setStores}
                    orders={orders}
                    settings={settings}
                    onConfirmAction={openModal}
                    initialSearchTerm={tabSearchTerm}
                  />
                </motion.div>
              ) : activeTab === "riders" ? (
                <motion.div
                  key="riders"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                >
                  <RidersTab 
                    riders={riders}
                    setRiders={setRiders}
                    orders={orders}
                    debts={debts}
                    completions={completions}
                    onDeleteDebt={onDeleteDebt}
                    onEditDebt={onEditDebt}
                    onDeleteCompletion={(id) => {
                      checkPassword(() => {
                        setCompletions(completions.filter(c => c.id !== id));
                        toast.success("Aviso eliminado");
                      });
                    }}
                    onConfirmAction={openModal}
                    initialSearchTerm={tabSearchTerm}
                  />
                </motion.div>
              ) : activeTab === "stats" ? (
                <motion.div
                  key="stats"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                >
                  <StatsTab />
                </motion.div>
              ) : (
                <motion.div
                  key="config"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                >
                  <ConfigTab 
                    orders={orders}
                    debts={debts}
                    stores={stores}
                    riders={riders}
                    settings={settings}
                    setSettings={setSettings}
                    onClearAllData={clearAllData}
                    onResetStores={resetStores}
                    onConfirmAction={openModal}
                  />
                </motion.div>
              )}
            </AnimatePresence>
        </div>
      </main>

      {/* Edit Order Modal */}
      {editingOrder && (
        <EditOrderModal 
          order={editingOrder}
          stores={stores}
          onSave={handleSaveEditedOrder}
          onClose={() => setEditingOrder(null)}
        />
      )}

      {/* Loading Overlay */}
      {isProcessing && (
        <div className="fixed inset-0 bg-white/60 backdrop-blur-sm z-50 flex flex-col items-center justify-center">
          <div className="bg-white p-8 rounded-3xl shadow-2xl border border-gray-100 flex flex-col items-center gap-4">
            <Loader2 className="w-12 h-12 text-[#FF6B00] animate-spin" />
            <div className="text-center">
              <h3 className="text-lg font-bold">Procesando Chat</h3>
              <p className="text-sm text-gray-500">La IA está analizando los pedidos y calculando distancias...</p>
            </div>
          </div>
        </div>
      )}
      <Toaster position="bottom-left" richColors />
      
      <Modal 
        isOpen={modal.isOpen}
        onClose={() => setModal(prev => ({ ...prev, isOpen: false }))}
        onConfirm={modal.onConfirm}
        type={modal.type}
        title={modal.title}
        message={modal.message}
        adminPassword={settings.adminPassword}
      />

      {/* Floating Export Button - Subtle in the corner */}
      <button
        onClick={exportToCSV}
        className="fixed bottom-4 right-4 p-3 bg-gray-200/50 hover:bg-brand-gold text-gray-500 hover:text-brand-green rounded-xl transition-all z-[100] backdrop-blur-sm border border-gray-300/50 group shadow-sm hover:shadow-md"
        title="Exportar datos a CSV"
      >
        <Download className="w-4 h-4 opacity-70 group-hover:opacity-100" />
      </button>
    </div>
  );
}

function Modal({ 
  isOpen, 
  onClose, 
  onConfirm, 
  type, 
  title, 
  message, 
  adminPassword 
}: { 
  isOpen: boolean; 
  onClose: () => void; 
  onConfirm: () => void; 
  type: 'password' | 'confirm'; 
  title: string; 
  message: string;
  adminPassword?: string;
}) {
  const [input, setInput] = useState("");

  useEffect(() => {
    if (isOpen) setInput("");
  }, [isOpen]);

  if (!isOpen) return null;

  const handleConfirm = () => {
    if (type === 'password') {
      if (input === adminPassword) {
        // Use a small timeout to ensure the state update for closing the modal
        // doesn't interfere with the next modal opening if it's triggered in onConfirm
        onClose();
        setTimeout(() => {
          onConfirm();
        }, 10);
      } else {
        toast.error("Contraseña incorrecta");
      }
    } else {
      onConfirm();
      onClose();
    }
  };

  return (
    <AnimatePresence>
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      >
        <motion.div 
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          className="bg-white rounded-[2rem] p-8 max-w-md w-full shadow-2xl border border-gray-100"
          onClick={e => e.stopPropagation()}
        >
          <div className="flex items-center gap-3 mb-4">
            <div className={cn(
              "p-3 rounded-2xl",
              type === 'password' ? "bg-brand-green/10 text-brand-green" : "bg-brand-gold/10 text-brand-gold"
            )}>
              {type === 'password' ? <Settings className="w-6 h-6" /> : <AlertCircle className="w-6 h-6" />}
            </div>
            <h3 className="text-xl font-black text-brand-green uppercase tracking-tight">{title}</h3>
          </div>
          
          <p className="text-gray-500 font-medium mb-6 leading-relaxed">{message}</p>
          
          {type === 'password' && (
            <input 
              type="password"
              autoFocus
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleConfirm()}
              placeholder="Contraseña..."
              className="w-full p-4 bg-gray-50 border border-gray-200 rounded-2xl mb-6 focus:ring-2 focus:ring-brand-green/20 outline-none font-bold"
            />
          )}

          <div className="flex gap-3">
            <button 
              onClick={onClose}
              className="flex-1 py-4 px-6 rounded-2xl font-bold text-gray-400 hover:bg-gray-100 transition-all"
            >
              Cancelar
            </button>
            <button 
              onClick={handleConfirm}
              className="flex-1 py-4 px-6 rounded-2xl font-bold bg-brand-green text-white hover:bg-brand-green/90 shadow-lg shadow-brand-green/20 transition-all"
            >
              Confirmar
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

