import { Download, FileSpreadsheet, Settings as SettingsIcon, MapPin, Trash2, AlertCircle, Bike, Store as StoreIcon } from "lucide-react";
import { Order, Debt, Store, Rider, AppSettings } from "../types";
import { useState } from "react";
import { formatTime24 } from "../lib/utils";
import { toast } from "sonner";

interface ConfigTabProps {
  orders: Order[];
  debts: Debt[];
  stores: Store[];
  riders: Rider[];
  settings: AppSettings;
  setSettings: (settings: AppSettings) => void;
  onClearAllData: () => void;
  onResetStores: () => void;
  onConfirmAction: (type: 'password' | 'confirm', title: string, message: string, onConfirm: () => void) => void;
}

export default function ConfigTab({ orders, debts, stores, riders, settings, setSettings, onClearAllData, onResetStores, onConfirmAction }: ConfigTabProps) {
  const handleResetSettings = () => {
    onConfirmAction('password', 'Restablecer Ajustes', 'Ingrese la contraseña para restablecer los ajustes a los valores predeterminados:', () => {
      onConfirmAction('confirm', 'Confirmar Restablecimiento', '¿Estás seguro de restablecer los ajustes? Se perderán los cambios actuales.', () => {
        localStorage.removeItem("mardelmotos_settings");
        window.location.reload();
      });
    });
  };

  const exportToCSV = (data: any[], filename: string) => {
    if (data.length === 0) return;
    
    const headers = Object.keys(data[0]).join(",");
    const rows = data.map(obj => 
      Object.values(obj).map(val => 
        typeof val === 'string' ? `"${val.replace(/"/g, '""')}"` : val
      ).join(",")
    );
    
    const csvContent = "data:text/csv;charset=utf-8," + [headers, ...rows].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `${filename}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportOrders = () => {
    const data = orders.map(o => ({
      ID: o.id,
      Fecha: o.date || o.timestamp.split('T')[0],
      Hora: formatTime24(o.timestamp),
      Repartidor: o.rider,
      Local: o.store,
      Entregas: o.deliveryAddresses.length,
      Distancia_KM: o.distanceKm?.toFixed(2),
      Ganancia: o.earnings?.toFixed(2),
      Direcciones: o.deliveryAddresses.join(" | ")
    }));
    exportToCSV(data, "pedidos_mardelmotos");
  };

  const handleExportRiders = () => {
    const stats = riders.map(r => {
      const rOrders = orders.filter(o => o.rider.toLowerCase() === r.name.toLowerCase());
      const rDebts = debts.filter(d => d.rider.toLowerCase() === r.name.toLowerCase());
      return {
        Nombre: r.name,
        Telefono: r.phone,
        Pedidos_Totales: rOrders.length,
        KM_Totales: rOrders.reduce((sum, o) => sum + (o.distanceKm || 0), 0).toFixed(2),
        Ganancias_Totales: rOrders.reduce((sum, o) => sum + (o.earnings || 0), 0).toFixed(2),
        Deuda_Pendiente: rDebts.reduce((sum, d) => sum + d.amount, 0).toFixed(2)
      };
    });
    exportToCSV(stats, "repartidores_mardelmotos");
  };

  const handleExportStores = () => {
    const stats = stores.map(s => {
      const sOrders = orders.filter(o => o.store.toLowerCase() === s.name.toLowerCase());
      return {
        Nombre: s.name,
        Direccion: s.address,
        Pedidos_Totales: sOrders.length,
        KM_Totales: sOrders.reduce((sum, o) => sum + (o.distanceKm || 0), 0).toFixed(2)
      };
    });
    exportToCSV(stats, "locales_mardelmotos");
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Export Section */}
      <section className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100 space-y-6">
        <div className="flex items-center gap-3 mb-2">
          <div className="bg-green-100 p-2 rounded-xl">
            <FileSpreadsheet className="w-5 h-5 text-green-600" />
          </div>
          <h3 className="text-xl font-bold">Exportar Datos</h3>
        </div>
        
        <p className="text-sm text-gray-500">Descarga la información en formato CSV compatible con Excel o Google Sheets.</p>
        
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <button 
            onClick={handleExportOrders}
            className="flex flex-col items-center gap-3 p-6 bg-gray-50 rounded-2xl border border-gray-100 hover:border-green-500/50 hover:bg-green-50 transition-all group"
          >
            <Download className="w-6 h-6 text-gray-400 group-hover:text-green-600" />
            <span className="font-bold text-sm">Pedidos</span>
          </button>
          <button 
            onClick={handleExportRiders}
            className="flex flex-col items-center gap-3 p-6 bg-gray-50 rounded-2xl border border-gray-100 hover:border-green-500/50 hover:bg-green-50 transition-all group"
          >
            <Download className="w-6 h-6 text-gray-400 group-hover:text-green-600" />
            <span className="font-bold text-sm">Repartidores</span>
          </button>
          <button 
            onClick={handleExportStores}
            className="flex flex-col items-center gap-3 p-6 bg-gray-50 rounded-2xl border border-gray-100 hover:border-green-500/50 hover:bg-green-50 transition-all group"
          >
            <Download className="w-6 h-6 text-gray-400 group-hover:text-green-600" />
            <span className="font-bold text-sm">Locales</span>
          </button>
        </div>
      </section>

      {/* Settings Section */}
      <section className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100 space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-brand-green/10 p-2 rounded-xl">
              <SettingsIcon className="w-5 h-5 text-brand-green" />
            </div>
            <h3 className="text-xl font-bold">Ajustes de Seguridad</h3>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6">
          <div className="space-y-2">
            <label className="text-xs font-bold text-gray-500 uppercase flex items-center gap-1">
              <AlertCircle className="w-3 h-3" /> Contraseña de Administrador
            </label>
            <div className="flex gap-3">
              <input 
                type="password" 
                value={settings.adminPassword}
                onChange={(e) => setSettings({ ...settings, adminPassword: e.target.value })}
                className="flex-1 p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-brand-green/20 outline-none font-mono"
                placeholder="•••••"
              />
              <button 
                onClick={() => {
                  const newPass = prompt("Ingrese la nueva contraseña:");
                  if (newPass !== null) {
                    if (newPass.length < 4) {
                      toast.error("La contraseña debe tener al menos 4 caracteres");
                      return;
                    }
                    setSettings({ ...settings, adminPassword: newPass });
                    toast.success("Contraseña actualizada correctamente");
                  }
                }}
                className="px-6 py-3 bg-brand-green text-white font-bold rounded-xl hover:bg-brand-dark transition-all shadow-lg shadow-brand-green/20 text-sm"
              >
                Cambiar
              </button>
            </div>
            <p className="text-[10px] text-gray-400 italic">Se requerirá para borrar o restablecer datos sensibles.</p>
          </div>
        </div>
      </section>

      {/* Distance Rates Section */}
      <section className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100 space-y-6">
        <div className="flex items-center gap-3 mb-2">
          <div className="bg-brand-gold/10 p-2 rounded-xl">
            <Bike className="w-5 h-5 text-brand-gold" />
          </div>
          <h3 className="text-xl font-bold">Tarifas por Distancia</h3>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-4 text-[10px] font-black text-gray-400 uppercase tracking-widest px-4">
            <div>Min (km)</div>
            <div>Max (km)</div>
            <div>Valor ($)</div>
          </div>
          <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
            {settings.distanceRates.map((rate, index) => (
              <div key={index} className="grid grid-cols-3 gap-4 p-2 bg-gray-50 rounded-xl border border-gray-100 group">
                <input 
                  type="number" 
                  step="0.1"
                  value={rate.min}
                  onChange={(e) => {
                    const newRates = [...settings.distanceRates];
                    newRates[index].min = Number(e.target.value);
                    setSettings({ ...settings, distanceRates: newRates });
                  }}
                  className="p-2 bg-white border border-gray-200 rounded-lg text-sm font-bold outline-none focus:ring-2 focus:ring-brand-gold/20"
                />
                <input 
                  type="number" 
                  step="0.1"
                  value={rate.max}
                  onChange={(e) => {
                    const newRates = [...settings.distanceRates];
                    newRates[index].max = Number(e.target.value);
                    setSettings({ ...settings, distanceRates: newRates });
                  }}
                  className="p-2 bg-white border border-gray-200 rounded-lg text-sm font-bold outline-none focus:ring-2 focus:ring-brand-gold/20"
                />
                <div className="flex gap-2">
                  <input 
                    type="number" 
                    value={rate.value}
                    onChange={(e) => {
                      const newRates = [...settings.distanceRates];
                      newRates[index].value = Number(e.target.value);
                      setSettings({ ...settings, distanceRates: newRates });
                    }}
                    className="flex-1 p-2 bg-white border border-gray-200 rounded-lg text-sm font-bold outline-none focus:ring-2 focus:ring-brand-gold/20"
                  />
                  <button 
                    onClick={() => {
                      onConfirmAction('password', 'Eliminar Tarifa', 'Ingrese la contraseña para eliminar esta tarifa de distancia:', () => {
                        const newRates = settings.distanceRates.filter((_, i) => i !== index);
                        setSettings({ ...settings, distanceRates: newRates });
                        toast.success("Tarifa eliminada");
                      });
                    }}
                    className="p-2 text-red-400 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-all"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
          <button 
            onClick={() => {
              const lastRate = settings.distanceRates[settings.distanceRates.length - 1];
              const newRate = lastRate 
                ? { min: lastRate.max + 0.1, max: lastRate.max + 0.5, value: lastRate.value + 300 }
                : { min: 0, max: 1.0, value: 1800 };
              setSettings({ ...settings, distanceRates: [...settings.distanceRates, newRate] });
            }}
            className="w-full p-3 border-2 border-dashed border-gray-200 rounded-xl text-gray-400 font-bold hover:border-brand-gold hover:text-brand-gold transition-all"
          >
            + Añadir Rango
          </button>
        </div>
      </section>

      {/* Danger Zone */}
      <section className="bg-red-50 p-8 rounded-3xl border border-red-100 space-y-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="bg-red-100 p-2 rounded-xl">
            <AlertCircle className="w-5 h-5 text-red-600" />
          </div>
          <h3 className="text-xl font-bold text-red-900">Zona de Peligro</h3>
        </div>
        
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-4 p-4 bg-white/50 rounded-2xl border border-red-100">
            <div>
              <p className="font-bold text-red-900">Restablecer Ajustes</p>
              <p className="text-sm text-red-600/70">Vuelve a los valores de fábrica (tarifas, ciudad, etc).</p>
            </div>
            <button 
              onClick={handleResetSettings}
              className="px-6 py-3 bg-red-100 text-red-600 font-bold rounded-xl hover:bg-red-200 transition-all flex items-center gap-2"
            >
              <SettingsIcon className="w-4 h-4" />
              Restablecer
            </button>
          </div>

          <div className="flex items-center justify-between gap-4 p-4 bg-white/50 rounded-2xl border border-red-100">
            <div>
              <p className="font-bold text-red-900">Restablecer Locales</p>
              <p className="text-sm text-red-600/70">Vuelve a la lista de locales predeterminada.</p>
            </div>
            <button 
              onClick={onResetStores}
              className="px-6 py-3 bg-red-100 text-red-600 font-bold rounded-xl hover:bg-red-200 transition-all flex items-center gap-2"
            >
              <StoreIcon className="w-4 h-4" />
              Restablecer Locales
            </button>
          </div>

          <div className="flex items-center justify-between gap-4 p-4 bg-white/50 rounded-2xl border border-red-100">
            <div>
              <p className="font-bold text-red-900">Borrar Todo el Historial</p>
              <p className="text-sm text-red-600/70">Elimina pedidos, deudas, locales y repartidores.</p>
            </div>
            <button 
              onClick={onClearAllData}
              className="px-6 py-3 bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 transition-all shadow-lg shadow-red-600/20 flex items-center gap-2"
            >
              <Trash2 className="w-4 h-4" />
              Borrar Todo
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
