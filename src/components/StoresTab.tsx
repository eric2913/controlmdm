import { useState, useMemo, useRef, useEffect } from "react";
import { Search, Plus, Trash2, MapPin, Store as StoreIcon, TrendingUp, Calendar, ChevronRight, X, Clock, BarChart3, Edit2, Truck, Navigation, Loader2, Camera, Upload } from "lucide-react";
import { Store, Order, AppSettings } from "../types";
import { cn, formatTime24 } from "../lib/utils";
import { initMaps, importLibrary } from "../lib/maps";
import { toast } from "sonner";

interface StoresTabProps {
  stores: Store[];
  setStores: (stores: Store[]) => void;
  orders: Order[];
  settings: AppSettings;
  onConfirmAction: (type: 'password' | 'confirm', title: string, message: string, onConfirm: () => void) => void;
  initialSearchTerm?: string;
}

export default function StoresTab({ stores, setStores, orders, settings, onConfirmAction, initialSearchTerm = "" }: StoresTabProps) {
  const [searchTerm, setSearchTerm] = useState(initialSearchTerm);
  const [selectedStore, setSelectedStore] = useState<Store | null>(null);
  const [newStore, setNewStore] = useState<{ name: string; address: string; zone: 'ZONA NORTE' | 'ZONA SUR' | 'ZONA CENTRO'; image?: string }>({ 
    name: "", 
    address: "", 
    zone: 'ZONA CENTRO',
    image: undefined
  });
  const [isAdding, setIsAdding] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [startDate, setStartDate] = useState(new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
  const [filterType, setFilterType] = useState<'day' | 'range'>('range');
  const [isLocating, setIsLocating] = useState(false);
  const [activeZone, setActiveZone] = useState<'ALL' | 'ZONA NORTE' | 'ZONA SUR' | 'ZONA CENTRO'>('ALL');

  const autocompleteRef = useRef<google.maps.places.Autocomplete | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    initMaps();
    importLibrary("places").then((library) => {
      const { Autocomplete } = library as google.maps.PlacesLibrary;
      if (inputRef.current) {
        autocompleteRef.current = new Autocomplete(inputRef.current, {
          componentRestrictions: { country: "ar" },
          fields: ["formatted_address", "geometry", "name"],
          types: ["establishment", "geocode"],
          locationBias: { lat: -38.0055, lng: -57.5426 } // Bias to Mar del Plata
        } as any);

        autocompleteRef.current.addListener("place_changed", () => {
          const place = autocompleteRef.current?.getPlace();
          if (place?.formatted_address) {
            setNewStore(prev => ({ ...prev, address: place.formatted_address! }));
          } else if (place?.name) {
            setNewStore(prev => ({ ...prev, address: place.name! }));
          }
        });
      }
    });
  }, [isAdding]);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      toast.error("La geolocalización no está soportada por tu navegador.");
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        initMaps();
        importLibrary("geocoding").then((library) => {
          const { Geocoder } = library as google.maps.GeocodingLibrary;
          const geocoder = new Geocoder();
          geocoder.geocode({ location: { lat: latitude, lng: longitude } }, (results, status) => {
            setIsLocating(false);
            if (status === "OK" && results?.[0]) {
              const address = results[0].formatted_address;
              if (isEditing && editStore) {
                setEditStore({ ...editStore, address });
              } else {
                setNewStore(prev => ({ ...prev, address }));
              }
            } else {
              toast.error("No se pudo encontrar tu dirección.");
            }
          });
        });
      },
      (error) => {
        setIsLocating(false);
        toast.error("Error al obtener tu ubicación: " + error.message);
      }
    );
  };

  const filteredStores = stores.filter(s => {
    const matchesSearch = s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         s.address.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesZone = activeZone === 'ALL' || s.zone === activeZone;
    return matchesSearch && matchesZone;
  });

  const handleAddStore = () => {
    if (newStore.name && newStore.address && newStore.zone) {
      setStores([...stores, { ...newStore, id: Date.now().toString() }]);
      setNewStore({ name: "", address: "", zone: 'ZONA CENTRO', image: undefined });
      setIsAdding(false);
    }
  };

  const handleRemoveStore = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    onConfirmAction('password', 'Eliminar Local', 'Ingrese la contraseña para eliminar este local:', () => {
      setStores(stores.filter(s => s.id !== id));
      if (selectedStore?.id === id) setSelectedStore(null);
      toast.success("Local eliminado");
    });
  };

  const [isEditing, setIsEditing] = useState(false);
  const [editStore, setEditStore] = useState<Store | null>(null);
  const editInputRef = useRef<HTMLInputElement>(null);
  const editAutocompleteRef = useRef<google.maps.places.Autocomplete | null>(null);

  useEffect(() => {
    if (isEditing && editInputRef.current) {
      initMaps();
      importLibrary("places").then((library) => {
        const { Autocomplete } = library as google.maps.PlacesLibrary;
        editAutocompleteRef.current = new Autocomplete(editInputRef.current!, {
          componentRestrictions: { country: "ar" },
          fields: ["formatted_address", "geometry", "name"],
          types: ["establishment", "geocode"],
          locationBias: { lat: -38.0055, lng: -57.5426 } // Bias to Mar del Plata
        } as any);

        editAutocompleteRef.current.addListener("place_changed", () => {
          const place = editAutocompleteRef.current?.getPlace();
          if (place?.formatted_address) {
            setEditStore(prev => prev ? { ...prev, address: place.formatted_address! } : null);
          } else if (place?.name) {
            setEditStore(prev => prev ? { ...prev, address: place.name! } : null);
          }
        });
      });
    }
  }, [isEditing]);

  const handleEditStore = () => {
    if (editStore && editStore.name && editStore.address && editStore.zone) {
      setStores(stores.map(s => s.id === editStore.id ? editStore : s));
      if (selectedStore?.id === editStore.id) setSelectedStore(editStore);
      setIsEditing(false);
      setEditStore(null);
    }
  };

  const getStoreStats = (storeName: string) => {
    const storeOrders = orders.filter(o => o.store.toLowerCase() === storeName.toLowerCase());
    const today = new Date().toISOString().split('T')[0];
    
    const daily = storeOrders.filter(o => (o.date || o.timestamp.split('T')[0]) === today);
    
    const now = new Date();
    const startOfWeek = new Date(now.setDate(now.getDate() - now.getDay()));
    const weekly = storeOrders.filter(o => new Date(o.date || o.timestamp.split('T')[0]) >= startOfWeek);
    
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthly = storeOrders.filter(o => new Date(o.date || o.timestamp.split('T')[0]) >= startOfMonth);

    return {
      daily: { 
        count: daily.length, 
        km: daily.reduce((sum, o) => sum + (o.distanceKm || 0), 0),
        money: daily.reduce((sum, o) => sum + (o.earnings || 0), 0)
      },
      weekly: { 
        count: weekly.length, 
        km: weekly.reduce((sum, o) => sum + (o.distanceKm || 0), 0),
        money: weekly.reduce((sum, o) => sum + (o.earnings || 0), 0)
      },
      monthly: { 
        count: monthly.length, 
        km: monthly.reduce((sum, o) => sum + (o.distanceKm || 0), 0),
        money: monthly.reduce((sum, o) => sum + (o.earnings || 0), 0)
      },
      all: storeOrders
    };
  };

  const zones = ['ZONA NORTE', 'ZONA SUR', 'ZONA CENTRO'] as const;

  const groupedStores = useMemo(() => {
    const groups: Record<string, Store[]> = {
      'ZONA NORTE': [],
      'ZONA SUR': [],
      'ZONA CENTRO': []
    };
    filteredStores.forEach(s => {
      if (groups[s.zone]) {
        groups[s.zone].push(s);
      } else {
        groups['ZONA CENTRO'].push(s);
      }
    });
    return groups;
  }, [filteredStores]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, isEdit: boolean) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        if (isEdit && editStore) {
          setEditStore({ ...editStore, image: base64String });
        } else {
          setNewStore({ ...newStore, image: base64String });
        }
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      {/* List Column */}
      <div className={cn("space-y-6", selectedStore ? "lg:col-span-5" : "lg:col-span-12")}>
        <div className="bg-white p-6 rounded-[2.5rem] shadow-soft border border-gray-100 flex flex-col md:flex-row gap-4 items-center">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-6 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Buscar local..."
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
            Nuevo Local
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 px-2">
          <button 
            onClick={() => setActiveZone('ALL')}
            className={cn(
              "p-6 rounded-[2rem] border-2 transition-all text-left flex flex-col justify-between h-32 relative overflow-hidden group",
              activeZone === 'ALL' 
                ? "bg-brand-green border-brand-green shadow-xl shadow-brand-green/20" 
                : "bg-white border-brand-gold/10 hover:border-brand-green/30"
            )}
          >
            <div className={cn(
              "text-[10px] font-black uppercase tracking-widest mb-1",
              activeZone === 'ALL' ? "text-white/70" : "text-gray-400"
            )}>Total Locales</div>
            <div className={cn(
              "text-3xl font-black tracking-tighter",
              activeZone === 'ALL' ? "text-white" : "text-brand-green"
            )}>{stores.length}</div>
            <StoreIcon className={cn(
              "absolute -right-4 -bottom-4 w-20 h-20 opacity-10 transition-transform group-hover:scale-110",
              activeZone === 'ALL' ? "text-white" : "text-brand-green"
            )} />
          </button>

          {zones.map(zone => {
            const count = stores.filter(s => s.zone === zone).length;
            const isActive = activeZone === zone;
            return (
              <button 
                key={zone}
                onClick={() => setActiveZone(zone)}
                className={cn(
                  "p-6 rounded-[2rem] border-2 transition-all text-left flex flex-col justify-between h-32 relative overflow-hidden group",
                  isActive 
                    ? "bg-brand-gold border-brand-gold shadow-xl shadow-brand-gold/20" 
                    : "bg-white border-brand-gold/10 hover:border-brand-green/30"
                )}
              >
                <div className={cn(
                  "text-[10px] font-black uppercase tracking-widest mb-1",
                  isActive ? "text-white/70" : "text-gray-400"
                )}>{zone.replace('ZONA ', '')}</div>
                <div className={cn(
                  "text-3xl font-black tracking-tighter",
                  isActive ? "text-white" : "text-brand-gold"
                )}>{count}</div>
                <MapPin className={cn(
                  "absolute -right-4 -bottom-4 w-20 h-20 opacity-10 transition-transform group-hover:scale-110",
                  isActive ? "text-white" : "text-brand-gold"
                )} />
              </button>
            );
          })}
        </div>

        <div className="space-y-12">
          {zones.map(zone => (
            groupedStores[zone].length > 0 && (
              <div key={zone} className="space-y-6">
                <div className="flex items-center gap-4 px-2">
                  <div className="h-px flex-1 bg-brand-gold/20" />
                  <h3 className="text-[10px] font-black text-brand-gold uppercase tracking-[0.3em]">
                    {zone} <span className="ml-2 text-brand-green/60">({groupedStores[zone].length})</span>
                  </h3>
                  <div className="h-px flex-1 bg-brand-gold/20" />
                </div>
                <div className="flex flex-col gap-4">
                  {groupedStores[zone].map((store) => {
                    const stats = getStoreStats(store.name);
                    return (
                      <div 
                        key={store.id}
                        onClick={() => setSelectedStore(store)}
                        className={cn(
                          "bg-white p-4 lg:p-6 rounded-[2rem] shadow-soft border-2 transition-all cursor-pointer group relative overflow-hidden hover:shadow-xl flex flex-col lg:flex-row lg:items-center gap-6",
                          selectedStore?.id === store.id ? "border-brand-green ring-4 ring-brand-green/10" : "border-brand-gold/10 hover:border-brand-green/30"
                        )}
                      >
                        {/* 1. Icon / Image */}
                        <div className="bg-brand-gray w-20 h-20 rounded-2xl group-hover:bg-brand-green/5 transition-colors shrink-0 overflow-hidden flex items-center justify-center">
                          {store.image ? (
                            <img src={store.image} alt={store.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                          ) : (
                            <StoreIcon className="w-8 h-8 text-brand-green" />
                          )}
                        </div>
                        
                        {/* 2. Name & Address */}
                        <div className="flex-1 min-w-0">
                          <h4 className="font-black text-2xl text-brand-green uppercase tracking-tighter truncate">{store.name}</h4>
                          <p className="text-[11px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2 mt-1 truncate">
                            <MapPin className="w-4 h-4 text-brand-gold shrink-0" />
                            {store.address || "Sin dirección configurada"}
                          </p>
                        </div>

                        {/* 3. Stats & Actions */}
                        <div className="flex items-center gap-6 shrink-0 ml-auto">
                          <div className="flex gap-3">
                            <div className="bg-brand-gray px-6 py-3 rounded-2xl text-center border border-gray-50 min-w-[120px]">
                              <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-0.5">Gasto Mes</p>
                              <p className="text-lg font-black text-brand-green tracking-tighter">${stats.monthly.money.toLocaleString()}</p>
                            </div>
                            <div className="bg-brand-gray px-6 py-3 rounded-2xl text-center border border-gray-50 min-w-[100px]">
                              <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-0.5">Pedidos Mes</p>
                              <p className="text-xl font-black text-brand-green tracking-tighter">{stats.monthly.count}</p>
                            </div>
                          </div>

                          <button 
                            onClick={(e) => handleRemoveStore(store.id, e)}
                            className="w-12 h-12 bg-brand-gray hover:bg-red-50 rounded-2xl text-gray-400 hover:text-red-500 transition-all flex items-center justify-center border border-transparent hover:border-red-100"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )
          ))}
          {filteredStores.length === 0 && (
            <div className="text-center py-24 bg-white rounded-[3rem] border border-dashed border-gray-200">
              <StoreIcon className="w-16 h-16 text-gray-200 mx-auto mb-6" />
              <p className="text-gray-400 font-black uppercase tracking-widest text-xs">No se encontraron locales</p>
            </div>
          )}
        </div>
      </div>

      {/* Detail Column */}
      {selectedStore && (
        <div className="lg:col-span-7 space-y-6 animate-in slide-in-from-right-4 duration-300">
          <div className="bg-white rounded-[3rem] shadow-soft border border-gray-100 overflow-hidden">
            <div className="p-10 border-b border-gray-50 bg-brand-green text-white relative">
              <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -mr-32 -mt-32" />
              <div className="flex items-center justify-between relative z-10">
                <div className="flex items-center gap-8">
                  <div className="bg-white/10 backdrop-blur-md w-24 h-24 rounded-[2rem] shadow-xl border border-white/10 overflow-hidden flex items-center justify-center">
                    {selectedStore.image ? (
                      <img src={selectedStore.image} alt={selectedStore.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <StoreIcon className="w-12 h-12 text-brand-gold" />
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-4">
                      <h3 className="text-4xl font-black uppercase tracking-tighter">{selectedStore.name}</h3>
                      <button 
                        onClick={() => {
                          setEditStore(selectedStore);
                          setIsEditing(true);
                        }}
                        className="w-10 h-10 flex items-center justify-center hover:bg-white/10 rounded-xl text-white/60 hover:text-brand-gold transition-all"
                      >
                        <Edit2 className="w-5 h-5" />
                      </button>
                    </div>
                    <p className="text-white/60 font-black text-xs uppercase tracking-widest flex items-center gap-2 mt-2">
                      <MapPin className="w-4 h-4 text-brand-gold" />
                      {selectedStore.address || "Dirección no configurada"}
                    </p>
                  </div>
                </div>
                <button 
                  onClick={() => setSelectedStore(null)}
                  className="w-12 h-12 flex items-center justify-center hover:bg-white/10 rounded-full transition-all group"
                >
                  <X className="w-8 h-8 text-white/60 group-hover:text-white" />
                </button>
              </div>
            </div>

            <div className="p-10 space-y-12">
              {/* Stats Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                {(() => {
                  const stats = getStoreStats(selectedStore.name);
                  return (
                    <>
                      <div className="p-8 bg-brand-gray rounded-[2.5rem] border border-gray-100 relative overflow-hidden group">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-4">Diario (Hoy)</p>
                        <div className="space-y-1">
                          <p className="text-2xl font-black text-brand-green tracking-tighter">Pedidos: {stats.daily.count}</p>
                          <p className="text-2xl font-black text-brand-gold tracking-tighter">Gasto: ${stats.daily.money.toLocaleString()}</p>
                        </div>
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mt-4">{stats.daily.km.toFixed(1)} km recorridos</p>
                      </div>
                      <div className="p-8 bg-brand-gray rounded-[2.5rem] border border-gray-100 relative overflow-hidden group">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-4">Semanal</p>
                        <div className="space-y-1">
                          <p className="text-2xl font-black text-brand-green tracking-tighter">Pedidos: {stats.weekly.count}</p>
                          <p className="text-2xl font-black text-brand-gold tracking-tighter">Gasto: ${stats.weekly.money.toLocaleString()}</p>
                        </div>
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mt-4">{stats.weekly.km.toFixed(1)} km recorridos</p>
                      </div>
                      <div className="p-8 bg-brand-gray rounded-[2.5rem] border border-gray-100 relative overflow-hidden group">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-4">Mensual</p>
                        <div className="space-y-1">
                          <p className="text-2xl font-black text-brand-green tracking-tighter">Pedidos: {stats.monthly.count}</p>
                          <p className="text-2xl font-black text-brand-gold tracking-tighter">Gasto: ${stats.monthly.money.toLocaleString()}</p>
                        </div>
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mt-4">{stats.monthly.km.toFixed(1)} km recorridos</p>
                      </div>
                    </>
                  );
                })()}
              </div>

              {/* Orders List with Filters */}
              <div className="space-y-8">
                <div className="flex flex-col gap-6">
                  <div className="flex items-center justify-between px-2">
                    <h4 className="font-black text-brand-green uppercase tracking-tighter text-2xl flex items-center gap-4">
                      <Calendar className="w-8 h-8 text-brand-gold" />
                      Historial de Pedidos
                    </h4>
                    <div className="flex p-1 bg-brand-gray rounded-xl gap-1">
                      <button
                        onClick={() => setFilterType('day')}
                        className={cn(
                          "px-4 py-2 rounded-lg text-[10px] font-black transition-all uppercase tracking-tight",
                          filterType === 'day' ? "bg-brand-green text-white shadow-md" : "text-gray-500 hover:text-brand-green"
                        )}
                      >
                        Día Exacto
                      </button>
                      <button
                        onClick={() => setFilterType('range')}
                        className={cn(
                          "px-4 py-2 rounded-lg text-[10px] font-black transition-all uppercase tracking-tight",
                          filterType === 'range' ? "bg-brand-green text-white shadow-md" : "text-gray-500 hover:text-brand-green"
                        )}
                      >
                        Rango
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 px-2">
                    {filterType === 'day' ? (
                      <div className="flex flex-col gap-1">
                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Fecha</label>
                        <input 
                          type="date" 
                          value={selectedDate}
                          onChange={(e) => setSelectedDate(e.target.value)}
                          className="px-6 py-3 bg-brand-gray border-none rounded-[1.2rem] text-sm font-black outline-none focus:ring-2 focus:ring-brand-green/10"
                        />
                      </div>
                    ) : (
                      <div className="flex items-center gap-4">
                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Desde</label>
                          <input 
                            type="date" 
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            className="px-6 py-3 bg-brand-gray border-none rounded-[1.2rem] text-sm font-black outline-none focus:ring-2 focus:ring-brand-green/10"
                          />
                        </div>
                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Hasta</label>
                          <input 
                            type="date" 
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            className="px-6 py-3 bg-brand-gray border-none rounded-[1.2rem] text-sm font-black outline-none focus:ring-2 focus:ring-brand-green/10"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-4 max-h-[600px] overflow-y-auto pr-4 custom-scrollbar">
                  {(() => {
                    let filteredOrders = orders.filter(o => o.store.toLowerCase() === selectedStore.name.toLowerCase());
                    
                    if (filterType === 'day') {
                      filteredOrders = filteredOrders.filter(o => (o.date || o.timestamp.split('T')[0]) === selectedDate);
                    } else {
                      filteredOrders = filteredOrders.filter(o => {
                        const orderDate = o.date || o.timestamp.split('T')[0];
                        return orderDate >= startDate && orderDate <= endDate;
                      });
                    }

                    // Sort by date and time
                    filteredOrders.sort((a, b) => {
                      const dateA = a.date || a.timestamp.split('T')[0];
                      const dateB = b.date || b.timestamp.split('T')[0];
                      if (dateA !== dateB) return dateB.localeCompare(dateA);
                      return b.timestamp.localeCompare(a.timestamp);
                    });

                    if (filteredOrders.length === 0) {
                      return (
                        <div className="text-center py-24 bg-brand-gray rounded-[2.5rem] border border-dashed border-gray-200">
                          <Clock className="w-16 h-16 text-gray-200 mx-auto mb-6" />
                          <p className="text-gray-400 font-black uppercase tracking-widest text-xs">No hay pedidos para este periodo</p>
                        </div>
                      );
                    }

                    return filteredOrders.map(order => (
                      <div key={order.id} className="p-6 bg-brand-gray rounded-[2rem] border border-gray-100 flex flex-col gap-4 hover:bg-white hover:shadow-xl transition-all group">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-5">
                            <div className="bg-white p-4 rounded-2xl shadow-sm group-hover:bg-brand-green/5 transition-colors">
                              <Truck className="w-6 h-6 text-brand-green" />
                            </div>
                            <div>
                              <p className="font-black text-lg text-brand-green uppercase tracking-tighter">{order.rider}</p>
                              <div className="flex items-center gap-4 mt-1">
                                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                                  <Calendar className="w-3.5 h-3.5 text-brand-gold" />
                                  {order.date || order.timestamp.split('T')[0]}
                                </p>
                                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                                  <Clock className="w-3.5 h-3.5 text-brand-gold" />
                                  {formatTime24(order.timestamp)}
                                </p>
                              </div>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="font-black text-brand-green text-2xl tracking-tighter">${order.earnings?.toLocaleString()}</p>
                            <p className="text-[10px] font-black text-brand-gold uppercase tracking-widest mt-1">{order.distanceKm?.toFixed(1)} km</p>
                          </div>
                        </div>
                        
                        <div className="pl-[76px] space-y-2">
                          {order.deliveryAddresses.map((addr, idx) => (
                            <div key={idx} className="flex items-center gap-2">
                              <div className="w-1.5 h-1.5 rounded-full bg-brand-gold" />
                              <p className="text-[11px] font-bold text-gray-500 truncate">{addr}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    ));
                  })()}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Store Modal */}
      {isAdding && (
        <div className="fixed inset-0 bg-brand-dark/60 backdrop-blur-sm z-[70] flex items-center justify-center p-6">
          <div className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="bg-brand-green p-8 text-white relative">
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -mr-16 -mt-16" />
              <div className="flex items-center justify-between relative z-10">
                <h2 className="text-2xl font-black uppercase tracking-tighter">Nuevo Local</h2>
                <button onClick={() => setIsAdding(false)} className="w-10 h-10 flex items-center justify-center hover:bg-white/10 rounded-full transition-all">
                  <X className="w-6 h-6 text-white/60" />
                </button>
              </div>
            </div>
            
            <div className="p-8 space-y-6">
              <div className="flex justify-center">
                <div className="relative group">
                  <div className="w-32 h-32 bg-brand-gray rounded-[2.5rem] border-2 border-dashed border-brand-green/20 flex items-center justify-center overflow-hidden">
                    {newStore.image ? (
                      <img src={newStore.image} alt="Preview" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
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
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Nombre del Local</label>
                <input 
                  type="text" 
                  placeholder="Ej: Rabona"
                  value={newStore.name}
                  onChange={(e) => setNewStore({ ...newStore, name: e.target.value })}
                  className="w-full px-6 py-4 bg-brand-gray border-none rounded-[1.2rem] text-sm font-black focus:ring-2 focus:ring-brand-green/10 outline-none transition-all placeholder:text-gray-400"
                />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Dirección</label>
                  <button 
                    onClick={handleUseMyLocation}
                    disabled={isLocating}
                    className="text-[10px] font-black text-brand-green uppercase tracking-widest flex items-center gap-1 hover:text-brand-dark transition-colors disabled:opacity-50"
                  >
                    {isLocating ? <Loader2 className="w-3 h-3 animate-spin" /> : <Navigation className="w-3 h-3" />}
                    Usar mi ubicación
                  </button>
                </div>
                <input 
                  ref={inputRef}
                  type="text" 
                  placeholder="Buscar dirección..."
                  value={newStore.address}
                  onChange={(e) => setNewStore({ ...newStore, address: e.target.value })}
                  className="w-full px-6 py-4 bg-brand-gray border-none rounded-[1.2rem] text-sm font-black focus:ring-2 focus:ring-brand-green/10 outline-none transition-all placeholder:text-gray-400"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Zona</label>
                <select 
                  value={newStore.zone}
                  onChange={(e) => setNewStore({ ...newStore, zone: e.target.value as any })}
                  className="w-full px-6 py-4 bg-brand-gray border-none rounded-[1.2rem] text-sm font-black focus:ring-2 focus:ring-brand-green/10 outline-none transition-all"
                >
                  <option value="ZONA NORTE">ZONA NORTE</option>
                  <option value="ZONA SUR">ZONA SUR</option>
                  <option value="ZONA CENTRO">ZONA CENTRO</option>
                </select>
              </div>
              <button 
                onClick={handleAddStore}
                disabled={!newStore.name || !newStore.address || !newStore.zone}
                className="w-full bg-brand-green hover:bg-brand-dark disabled:bg-gray-100 text-white font-black py-5 rounded-[1.5rem] shadow-xl transition-all mt-4 uppercase tracking-widest text-xs"
              >
                Guardar Local
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Edit Store Modal */}
      {isEditing && editStore && (
        <div className="fixed inset-0 bg-brand-dark/60 backdrop-blur-sm z-[70] flex items-center justify-center p-6">
          <div className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="bg-brand-gold p-8 text-white relative">
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -mr-16 -mt-16" />
              <div className="flex items-center justify-between relative z-10">
                <h2 className="text-2xl font-black uppercase tracking-tighter">Editar Local</h2>
                <button onClick={() => setIsEditing(false)} className="w-10 h-10 flex items-center justify-center hover:bg-white/10 rounded-full transition-all">
                  <X className="w-6 h-6 text-white/60" />
                </button>
              </div>
            </div>
            
            <div className="p-8 space-y-6">
              <div className="flex justify-center">
                <div className="relative group">
                  <div className="w-32 h-32 bg-brand-gray rounded-[2.5rem] border-2 border-dashed border-brand-gold/20 flex items-center justify-center overflow-hidden">
                    {editStore.image ? (
                      <img src={editStore.image} alt="Preview" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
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
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Nombre del Local</label>
                <input 
                  type="text" 
                  value={editStore.name}
                  onChange={(e) => setEditStore({ ...editStore, name: e.target.value })}
                  className="w-full px-6 py-4 bg-brand-gray border-none rounded-[1.2rem] text-sm font-black focus:ring-2 focus:ring-brand-gold/10 outline-none transition-all"
                />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Dirección</label>
                  <button 
                    onClick={handleUseMyLocation}
                    disabled={isLocating}
                    className="text-[10px] font-black text-brand-gold uppercase tracking-widest flex items-center gap-1 hover:text-brand-gold/80 transition-colors disabled:opacity-50"
                  >
                    {isLocating ? <Loader2 className="w-3 h-3 animate-spin" /> : <Navigation className="w-3 h-3" />}
                    Usar mi ubicación
                  </button>
                </div>
                <input 
                  ref={editInputRef}
                  type="text" 
                  value={editStore.address}
                  onChange={(e) => setEditStore({ ...editStore, address: e.target.value })}
                  className="w-full px-6 py-4 bg-brand-gray border-none rounded-[1.2rem] text-sm font-black focus:ring-2 focus:ring-brand-gold/10 outline-none transition-all"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Zona</label>
                <select 
                  value={editStore.zone}
                  onChange={(e) => setEditStore({ ...editStore, zone: e.target.value as any })}
                  className="w-full px-6 py-4 bg-brand-gray border-none rounded-[1.2rem] text-sm font-black focus:ring-2 focus:ring-brand-gold/10 outline-none transition-all"
                >
                  <option value="ZONA NORTE">ZONA NORTE</option>
                  <option value="ZONA SUR">ZONA SUR</option>
                  <option value="ZONA CENTRO">ZONA CENTRO</option>
                </select>
              </div>
              <button 
                onClick={handleEditStore}
                disabled={!editStore.name || !editStore.address || !editStore.zone}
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
