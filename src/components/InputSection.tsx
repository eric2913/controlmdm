import { useState } from "react";
import { Send, FileText, AlertCircle } from "lucide-react";

interface InputSectionProps {
  onProcess: (text: string) => void;
  isProcessing: boolean;
  totalStores: number;
  totalRiders: number;
  totalOrders: number;
  analyzedDate?: string | null;
  dateWarning?: string | null;
}

export default function InputSection({ 
  onProcess, 
  isProcessing, 
  totalStores, 
  totalRiders, 
  totalOrders,
  analyzedDate,
  dateWarning
}: InputSectionProps) {
  const [text, setText] = useState("");

  const handleSubmit = () => {
    if (text.trim()) {
      onProcess(text);
    }
  };

  return (
    <div className="bg-white p-6 rounded-3xl shadow-soft border border-gray-100 space-y-4 relative overflow-hidden">
      <div className="flex items-center justify-between text-brand-green relative z-10">
        <div className="flex items-center gap-2">
          <div className="bg-brand-gray p-2 rounded-xl">
            <FileText className="w-5 h-5 text-brand-green" />
          </div>
          <h2 className="font-black text-lg uppercase tracking-tighter">Importar Chat</h2>
        </div>
        
        <div className="flex gap-4">
          <div className="text-center">
            <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest mb-0.5">Locales</p>
            <p className="text-base font-black text-brand-green leading-none">{totalStores}</p>
          </div>
          <div className="text-center">
            <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest mb-0.5">Repartidores</p>
            <p className="text-base font-black text-brand-green leading-none">{totalRiders}</p>
          </div>
          <div className="text-center">
            <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest mb-0.5">Envíos</p>
            <p className="text-base font-black text-brand-green leading-none">{totalOrders}</p>
          </div>
        </div>
      </div>
      
      <div className="flex items-center justify-between relative z-10">
        <p className="text-[10px] text-gray-400 font-bold leading-relaxed max-w-md">
          Pega aquí el historial de WhatsApp exportado.
        </p>
        {text && (
          <button 
            onClick={() => setText("")}
            className="text-[9px] font-black text-red-500 uppercase tracking-widest hover:bg-red-50 px-3 py-1.5 rounded-lg transition-colors"
          >
            Limpiar
          </button>
        )}
      </div>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Ej: [10:30] Repartidor Juan: Local Central, Av. Siempre Viva 123..."
        className="w-full h-40 p-4 bg-brand-gray border-none rounded-2xl focus:ring-2 focus:ring-brand-green/10 outline-none transition-all resize-none text-xs font-bold relative z-10 placeholder:text-gray-400"
      />

      <button
        onClick={handleSubmit}
        disabled={isProcessing || !text.trim()}
        className="w-full bg-brand-green hover:bg-brand-dark disabled:bg-gray-200 text-white font-black py-4 rounded-2xl flex items-center justify-center gap-2 transition-all shadow-lg active:scale-[0.98] relative z-10 uppercase tracking-widest text-xs"
      >
        <Send className="w-4 h-4" />
        {isProcessing ? "Procesando..." : "Analizar Pedidos"}
      </button>

      {analyzedDate && (
        <div className="flex flex-col gap-2 p-4 bg-brand-green/5 rounded-[1.2rem] border border-brand-green/10 relative z-10 animate-in fade-in slide-in-from-bottom-2 duration-300">
          <div className="flex items-center gap-3">
            <div className="bg-brand-green/10 p-2 rounded-lg">
              <FileText className="w-4 h-4 text-brand-green" />
            </div>
            <div>
              <p className="text-[10px] font-black text-brand-green uppercase tracking-widest leading-none mb-1">Fecha Analizada</p>
              <p className="text-sm font-black text-brand-green uppercase tracking-tight">
                Analizando turno del {new Date(analyzedDate + 'T12:00:00').toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
              </p>
            </div>
          </div>
          {dateWarning && (
            <div className="flex items-center gap-2 mt-1 px-2 py-1 bg-amber-50 rounded-lg border border-amber-100">
              <AlertCircle className="w-3 h-3 text-amber-500" />
              <p className="text-[9px] font-bold text-amber-600 uppercase tracking-tight">{dateWarning}</p>
            </div>
          )}
        </div>
      )}

      <div className="flex items-start gap-3 p-4 bg-brand-gold/5 rounded-[1.2rem] text-brand-green text-[11px] leading-relaxed font-bold relative z-10 border border-brand-gold/10">
        <AlertCircle className="w-5 h-5 shrink-0 text-brand-gold" />
        <p>
          Asegúrate de incluir el nombre del repartidor y las direcciones completas para un mejor cálculo de distancia.
        </p>
      </div>
    </div>
  );
}
