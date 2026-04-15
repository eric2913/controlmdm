import { useState, useEffect, useRef } from "react";
import { X, Save, User, Store as StoreIcon, MapPin, Clock, Plus, Trash2, Search, Navigation, Loader2 } from "lucide-react";
import { Order, Store } from "../types";
import { initMaps, importLibrary } from "../lib/maps";
import { toast } from "sonner";

interface EditOrderModalProps {
  order: Order;
  stores: Store[];
  onSave: (updatedOrder: Order) => void;
  onClose: () => void;
}

export default function EditOrderModal({ order, stores, onSave, onClose }: EditOrderModalProps) {
  const [editedOrder, setEditedOrder] = useState<Order>({ ...order });
  const [newAddress, setNewAddress] = useState("");
  const [isLocating, setIsLocating] = useState(false);
  const autocompleteRef = useRef<google.maps.places.Autocomplete | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const editRefs = useRef<(HTMLInputElement | null)[]>([]);

  const setupAutocomplete = (input: HTMLInputElement, onSelect: (address: string) => void) => {
    importLibrary("places").then((library) => {
      const { Autocomplete } = library as google.maps.PlacesLibrary;
      const autocomplete = new Autocomplete(input, {
        componentRestrictions: { country: "ar" },
        fields: ["formatted_address", "geometry", "name", "address_components"],
        types: ["geocode", "establishment"],
        locationBias: { lat: -38.0055, lng: -57.5426 } // Bias to Mar del Plata
      } as any);

      autocomplete.addListener("place_changed", () => {
        const place = autocomplete.getPlace();
        if (!place.geometry) return;

        const isMdP = place.address_components?.some(c => 
          c.long_name.includes("Mar del Plata") || 
          c.short_name.includes("Mar del Plata")
        );

        if (!isMdP) {
          toast.error("La dirección debe estar en Mar del Plata.");
          return;
        }

        const address = place.formatted_address || place.name || "";
        onSelect(address);
      });
    });
  };

  useEffect(() => {
    initMaps();
    if (inputRef.current) {
      setupAutocomplete(inputRef.current, (addr) => setNewAddress(addr));
    }
  }, []);

  useEffect(() => {
    editRefs.current.forEach((ref, i) => {
      if (ref) {
        setupAutocomplete(ref, (addr) => handleEditAddress(i, addr));
      }
    });
  }, [editedOrder.deliveryAddresses.length]);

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
              const result = results[0];
              const isMdP = result.address_components.some(c => 
                c.long_name.includes("Mar del Plata") || 
                c.short_name.includes("Mar del Plata")
              );

              if (!isMdP) {
                toast.error("Tu ubicación actual no parece estar en Mar del Plata.");
                return;
              }

              setNewAddress(result.formatted_address);
            } else {
              toast.error("No se pudo encontrar tu ubicación.");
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

  const handleAddAddress = () => {
    if (newAddress.trim()) {
      setEditedOrder({
        ...editedOrder,
        deliveryAddresses: [...editedOrder.deliveryAddresses, newAddress.trim()]
      });
      setNewAddress("");
    }
  };

  const handleRemoveAddress = (index: number) => {
    setEditedOrder({
      ...editedOrder,
      deliveryAddresses: editedOrder.deliveryAddresses.filter((_, i) => i !== index)
    });
  };

  const handleEditAddress = (index: number, value: string) => {
    const updatedAddresses = [...editedOrder.deliveryAddresses];
    updatedAddresses[index] = value;
    setEditedOrder({
      ...editedOrder,
      deliveryAddresses: updatedAddresses
    });
  };

  const handleSave = () => {
    onSave(editedOrder);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-brand-dark/60 backdrop-blur-sm z-[60] flex items-center justify-center p-6">
      <div className="bg-white w-full max-w-xl rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200">
        <div className="bg-brand-green p-8 text-white relative">
          <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -mr-16 -mt-16" />
          <div className="flex items-center justify-between relative z-10">
            <h2 className="text-2xl font-black uppercase tracking-tighter">Editar Pedido</h2>
            <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-all">
              <X className="w-6 h-6 text-white/60" />
            </button>
          </div>
        </div>

        <div className="p-10 space-y-8 overflow-y-auto custom-scrollbar">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1 flex items-center gap-2">
                <User className="w-3 h-3 text-brand-gold" /> Repartidor
              </label>
              <input 
                type="text" 
                value={editedOrder.rider}
                onChange={(e) => setEditedOrder({ ...editedOrder, rider: e.target.value })}
                className="w-full px-5 py-4 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-brand-green/20 focus:border-brand-green outline-none transition-all"
              />
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1 flex items-center gap-2">
                <StoreIcon className="w-3 h-3 text-brand-gold" /> Local
              </label>
              <select 
                value={editedOrder.store}
                onChange={(e) => setEditedOrder({ ...editedOrder, store: e.target.value })}
                className="w-full px-5 py-4 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-brand-green/20 focus:border-brand-green outline-none transition-all appearance-none cursor-pointer"
              >
                {stores.map(s => (
                  <option key={s.id} value={s.name}>{s.name}</option>
                ))}
                {!stores.find(s => s.name === editedOrder.store) && (
                  <option value={editedOrder.store}>{editedOrder.store}</option>
                )}
              </select>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between px-1">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                <MapPin className="w-3 h-3 text-brand-gold" /> Direcciones de Entrega
              </label>
              <button 
                onClick={handleUseMyLocation}
                disabled={isLocating}
                className="text-[10px] font-black text-brand-green uppercase tracking-widest flex items-center gap-1 hover:text-brand-dark transition-colors disabled:opacity-50"
              >
                {isLocating ? <Loader2 className="w-3 h-3 animate-spin" /> : <Navigation className="w-3 h-3" />}
                Usar mi ubicación
              </button>
            </div>
            
            <div className="space-y-3 max-h-48 overflow-y-auto pr-2 custom-scrollbar">
              {editedOrder.deliveryAddresses.map((addr, i) => (
                <div key={i} className="flex items-center gap-3 p-2 bg-gray-50 rounded-2xl border border-gray-100 group hover:bg-white hover:shadow-md transition-all">
                  <div className="flex-1 flex items-center gap-3 pl-2">
                    <MapPin className="w-3 h-3 text-brand-gold shrink-0" />
                    <input 
                      ref={(el) => { editRefs.current[i] = el; }}
                      type="text"
                      value={addr}
                      onChange={(e) => handleEditAddress(i, e.target.value)}
                      className="w-full bg-transparent border-none text-xs font-bold text-brand-green outline-none focus:ring-0 p-0"
                    />
                  </div>
                  <button 
                    onClick={() => handleRemoveAddress(i)}
                    className="p-2 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex gap-3">
              <div className="relative flex-1">
                <input 
                  ref={inputRef}
                  type="text" 
                  placeholder="Nueva dirección..."
                  value={newAddress}
                  onChange={(e) => setNewAddress(e.target.value)}
                  className="w-full px-5 py-4 pl-12 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-brand-green/20 focus:border-brand-green outline-none transition-all"
                />
                <Search className="w-5 h-5 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
              </div>
              <button 
                onClick={handleAddAddress}
                disabled={!newAddress.trim()}
                className="px-6 bg-brand-green text-white rounded-2xl hover:bg-brand-dark disabled:bg-gray-100 transition-all shadow-lg shadow-brand-green/20"
              >
                <Plus className="w-6 h-6" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Distancia (km)</label>
              <input 
                type="number" 
                value={editedOrder.distanceKm}
                onChange={(e) => setEditedOrder({ ...editedOrder, distanceKm: Number(e.target.value) })}
                className="w-full px-5 py-4 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-brand-green/20 focus:border-brand-green outline-none transition-all"
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Ganancia ($)</label>
              <input 
                type="number" 
                value={editedOrder.earnings}
                onChange={(e) => setEditedOrder({ ...editedOrder, earnings: Number(e.target.value) })}
                className="w-full px-5 py-4 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-brand-green/20 focus:border-brand-green outline-none transition-all"
              />
            </div>
          </div>
        </div>

        <div className="p-8 bg-gray-50/50 border-t border-gray-100 flex justify-end gap-4">
          <button 
            onClick={onClose}
            className="px-8 py-4 rounded-2xl font-black uppercase tracking-widest text-xs text-gray-400 hover:bg-gray-100 transition-all"
          >
            Cancelar
          </button>
          <button 
            onClick={handleSave}
            className="px-10 py-4 bg-brand-green hover:bg-brand-dark text-white font-black uppercase tracking-widest text-xs rounded-2xl shadow-xl shadow-brand-green/20 transition-all active:scale-95"
          >
            Guardar Cambios
          </button>
        </div>
      </div>
    </div>
  );
}
