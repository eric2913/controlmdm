import { useState, useEffect } from "react";
import { History, Trash2, Calendar, Clock, ChevronRight, FileJson } from "lucide-react";
import { getHistory, deleteHistoryEntry, cn } from "../lib/utils";
import { HistoryEntry } from "../types";
import { toast } from "sonner";

interface HistoryTabProps {
  onLoadEntry: (entry: HistoryEntry) => void;
}

export default function HistoryTab({ onLoadEntry }: HistoryTabProps) {
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  useEffect(() => {
    setHistory(getHistory());
  }, []);

  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm("¿Estás seguro de eliminar este turno del historial?")) {
      deleteHistoryEntry(id);
      setHistory(getHistory());
      toast.success("Turno eliminado del historial");
    }
  };

  const handleExport = (entry: HistoryEntry, e: React.MouseEvent) => {
    e.stopPropagation();
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(entry, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", `turno_${entry.analyzedDate}.json`);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
    toast.success("JSON exportado correctamente");
  };

  if (history.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-gray-400">
        <History className="w-16 h-16 mb-4 opacity-20" />
        <p className="font-black uppercase tracking-widest text-sm">No hay turnos guardados</p>
        <p className="text-xs mt-2">Los turnos se guardan automáticamente al analizar un chat.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-black text-brand-green uppercase tracking-tighter flex items-center gap-3">
          <History className="w-8 h-8 text-brand-gold" />
          Historial de Turnos
        </h2>
        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
          {history.length} / 60 turnos guardados
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {history.map((entry) => (
          <div 
            key={entry.id}
            onClick={() => onLoadEntry(entry)}
            className="bg-white p-6 rounded-[2rem] border border-gray-100 shadow-soft hover:shadow-xl hover:border-brand-green/20 transition-all cursor-pointer group relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-brand-gray rounded-full -mr-16 -mt-16 group-hover:bg-brand-green/5 transition-colors" />
            
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
              <div className="flex items-center gap-4">
                <div className="bg-brand-gray p-4 rounded-2xl group-hover:bg-brand-green group-hover:text-white transition-colors">
                  <Calendar className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-xl font-black text-brand-green uppercase tracking-tighter">
                    {new Date(entry.analyzedDate + 'T12:00:00').toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })}
                  </h3>
                  <div className="flex items-center gap-3 mt-1">
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      Guardado: {new Date(entry.savedAt).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-8">
                <div className="text-center">
                  <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest mb-1">Pedidos</p>
                  <p className="text-lg font-black text-brand-green leading-none">{entry.totals.orders}</p>
                </div>
                <div className="text-center">
                  <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest mb-1">Repartidores</p>
                  <p className="text-lg font-black text-brand-green leading-none">{entry.activeRiders.length}</p>
                </div>
                <div className="text-center">
                  <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest mb-1">Locales</p>
                  <p className="text-lg font-black text-brand-green leading-none">{entry.activeStores.length}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button 
                  onClick={(e) => handleExport(entry, e)}
                  className="p-3 bg-brand-gray hover:bg-brand-gold hover:text-white rounded-xl transition-all text-gray-400"
                  title="Exportar JSON"
                >
                  <FileJson className="w-5 h-5" />
                </button>
                <button 
                  onClick={(e) => handleDelete(entry.id, e)}
                  className="p-3 bg-brand-gray hover:bg-red-500 hover:text-white rounded-xl transition-all text-gray-400"
                  title="Eliminar"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
                <div className="ml-2 bg-brand-gray p-2 rounded-full group-hover:bg-brand-green group-hover:text-white transition-colors">
                  <ChevronRight className="w-5 h-5" />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
