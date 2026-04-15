import { useState } from "react";
import { Calendar, User, Check, X, Search, Users, AlertCircle, Phone, Clock, ChevronRight } from "lucide-react";
import { Rider } from "../types";
import { cn } from "../lib/utils";
import { toast } from "sonner";

interface WeeklyTabProps {
  riders: Rider[];
  setRiders: (riders: Rider[]) => void;
}

const DAYS = [
  { id: "mon", label: "Lunes" },
  { id: "tue", label: "Martes" },
  { id: "wed", label: "Miércoles" },
  { id: "thu", label: "Jueves" },
  { id: "fri", label: "Viernes" },
  { id: "sat", label: "Sábado" },
  { id: "sun", label: "Domingo" },
];

export default function WeeklyTab({ riders, setRiders }: WeeklyTabProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedDayId, setSelectedDayId] = useState<string | null>(null);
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

  const toggleAvailability = (riderId: string, day: string) => {
    setRiders(riders.map(r => {
      if (r.id === riderId) {
        const currentAvailability = r.availability || {};
        const currentValue = currentAvailability[day];
        
        // Simple toggle for the main table: off -> 19-22 -> off
        let nextValue: '19-22' | '20-23' | null = null;
        if (currentValue) {
          nextValue = null;
        } else {
          nextValue = '19-22';
        }

        return {
          ...r,
          availability: {
            ...currentAvailability,
            [day]: nextValue
          }
        };
      }
      return r;
    }));
  };

  const setShift = (riderId: string, day: string, shift: '19-22' | '20-23') => {
    setRiders(riders.map(r => {
      if (r.id === riderId) {
        return {
          ...r,
          availability: {
            ...(r.availability || {}),
            [day]: shift
          }
        };
      }
      return r;
    }));
  };

  const handleToggleBaja = (rider: Rider) => {
    if (rider.isInactive) {
      // Reactivate
      setRiders(riders.map(r => r.id === rider.id ? { ...r, isInactive: false, inactiveDetails: undefined } : r));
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
    
    setIsBajaModalOpen(false);
    setBajaRider(null);
    toast.error(`${bajaRider.name} dado de baja`);
  };

  const filteredRiders = riders.filter(r => 
    r.name.toLowerCase().includes(searchTerm.toLowerCase())
  ).sort((a, b) => a.name.localeCompare(b.name));

  const getDayCount = (day: string) => {
    return riders.filter(r => !r.isInactive && r.availability?.[day]).length;
  };

  return (
    <div className="space-y-8">
      {/* Header Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-4">
        {DAYS.map((day) => (
          <button 
            key={day.id} 
            onClick={() => setSelectedDayId(selectedDayId === day.id ? null : day.id)}
            className={cn(
              "p-6 rounded-[2rem] shadow-xl border transition-all text-center relative overflow-hidden group",
              selectedDayId === day.id 
                ? "bg-brand-green border-brand-green text-white scale-105 z-10" 
                : "bg-white border-gray-100 text-gray-400 hover:border-brand-green/30"
            )}
          >
            <div className={cn(
              "absolute top-0 right-0 w-16 h-16 rounded-full -mr-8 -mt-8 transition-transform group-hover:scale-110",
              selectedDayId === day.id ? "bg-white/10" : "bg-brand-green/5"
            )} />
            <p className={cn(
              "text-[10px] font-black uppercase tracking-widest mb-2",
              selectedDayId === day.id ? "text-white/60" : "text-gray-400"
            )}>{day.label}</p>
            <div className="flex items-center justify-center gap-2">
              <Users className={cn("w-4 h-4", selectedDayId === day.id ? "text-brand-gold" : "text-brand-gold")} />
              <p className={cn("text-2xl font-black", selectedDayId === day.id ? "text-white" : "text-brand-green")}>
                {getDayCount(day.id)}
              </p>
            </div>
            <p className={cn(
              "text-[9px] font-bold uppercase tracking-tighter mt-1",
              selectedDayId === day.id ? "text-white/60" : "text-gray-400"
            )}>Disponibles</p>
          </button>
        ))}
      </div>

      {/* Selected Day Convocados Table - MOVED HERE */}
      {selectedDayId && (
        <div className="bg-white rounded-[2.5rem] shadow-2xl border border-gray-100 overflow-hidden animate-in slide-in-from-bottom-4 duration-300">
          <div className="p-8 border-b border-gray-50 bg-brand-gold/5 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="bg-brand-gold/10 p-3 rounded-2xl">
                <Users className="w-6 h-6 text-brand-gold" />
              </div>
              <div>
                <h3 className="text-xl font-black text-brand-green uppercase tracking-tighter">
                  Convocados: {DAYS.find(d => d.id === selectedDayId)?.label}
                </h3>
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                  Gestión de horarios para los asignados
                </p>
              </div>
            </div>
            <div className="bg-brand-green text-white px-6 py-2 rounded-full text-xs font-black uppercase tracking-widest">
              {getDayCount(selectedDayId)} Repartidores
            </div>
          </div>

          <div className="p-8">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {riders
                .filter(r => !r.isInactive && r.availability?.[selectedDayId])
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((rider) => {
                  const shift = rider.availability?.[selectedDayId];
                  return (
                    <div key={rider.id} className="flex items-center justify-between p-5 bg-brand-gray rounded-[1.5rem] border border-gray-100 hover:border-brand-green/20 transition-all group">
                      <div className="flex items-center gap-4">
                        <div className="bg-white p-3 rounded-xl shadow-sm group-hover:bg-brand-green/5 transition-colors">
                          <User className="w-5 h-5 text-brand-green" />
                        </div>
                        <div>
                          <p className="font-black text-brand-green uppercase tracking-tight">{rider.name}</p>
                          <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1">
                            <Phone className="w-2.5 h-2.5" />
                            {rider.phone || "S/N"}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <div className="flex p-1 bg-white rounded-xl border border-gray-100 shadow-sm">
                          <button
                            onClick={() => setShift(rider.id, selectedDayId, '19-22')}
                            className={cn(
                              "px-3 py-1.5 rounded-lg text-[9px] font-black transition-all",
                              shift === '19-22' || shift === true
                                ? "bg-brand-green text-white shadow-md"
                                : "text-gray-400 hover:bg-gray-50"
                            )}
                          >
                            19-22
                          </button>
                          <button
                            onClick={() => setShift(rider.id, selectedDayId, '20-23')}
                            className={cn(
                              "px-3 py-1.5 rounded-lg text-[9px] font-black transition-all",
                              shift === '20-23'
                                ? "bg-brand-green text-white shadow-md"
                                : "text-gray-400 hover:bg-gray-50"
                            )}
                          >
                            20-23
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              
              {riders.filter(r => !r.isInactive && r.availability?.[selectedDayId]).length === 0 && (
                <div className="col-span-full text-center py-10">
                  <p className="text-gray-400 font-black uppercase tracking-widest text-[10px]">No hay repartidores asignados para este día</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="bg-white rounded-[2.5rem] shadow-2xl border border-gray-100 overflow-hidden">
        <div className="p-8 border-b border-gray-50 bg-gray-50/50 flex flex-col md:flex-row gap-6 items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="bg-brand-green/10 p-3 rounded-2xl">
              <Calendar className="w-6 h-6 text-brand-green" />
            </div>
            <div>
              <h3 className="text-xl font-black text-brand-green uppercase tracking-tighter">Planificación Semanal</h3>
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Gestión de disponibilidad y bajas</p>
            </div>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Buscar repartidor..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-12 pr-4 py-3 bg-white border border-gray-200 rounded-xl text-sm font-bold focus:ring-2 focus:ring-brand-green/20 focus:border-brand-green outline-none transition-all"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-gray-50/30">
                <th className="px-8 py-5 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-100">Repartidor</th>
                {DAYS.map(day => (
                  <th key={day.id} className="px-4 py-5 text-center text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-100">{day.label}</th>
                ))}
                <th className="px-8 py-5 text-center text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-100">Estado / Baja</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filteredRiders.map((rider) => (
                <tr key={rider.id} className={cn(
                  "hover:bg-gray-50/50 transition-colors group",
                  rider.isInactive && "bg-red-50/30"
                )}>
                  <td className="px-8 py-5">
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        "w-10 h-10 rounded-xl flex items-center justify-center transition-colors shadow-sm",
                        rider.isInactive ? "bg-red-100 text-red-500" : "bg-brand-green/5 text-brand-green"
                      )}>
                        <User className="w-5 h-5" />
                      </div>
                      <div>
                        <p className={cn(
                          "font-black uppercase tracking-tight",
                          rider.isInactive ? "text-red-500 opacity-60" : "text-brand-green"
                        )}>
                          {rider.name}
                        </p>
                        {rider.isInactive && rider.inactiveDetails && (
                          <p className="text-[8px] font-black text-red-400 uppercase tracking-widest">
                            {rider.inactiveDetails.reason} {rider.inactiveDetails.returnDate !== 'indefinite' && `(Hasta ${rider.inactiveDetails.returnDate})`}
                          </p>
                        )}
                        <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1">
                          <Phone className="w-2.5 h-2.5" />
                          {rider.phone || "S/N"}
                        </p>
                      </div>
                    </div>
                  </td>
                  
                  {DAYS.map(day => {
                    const availability = rider.availability?.[day.id];
                    const isActive = availability === true || availability === '19-22' || availability === '20-23';
                    const shiftText = availability === '19-22' ? '19-22' : availability === '20-23' ? '20-23' : availability === true ? 'SI' : '';

                    return (
                      <td key={day.id} className="px-4 py-5 text-center">
                        <button
                          onClick={() => !rider.isInactive && toggleAvailability(rider.id, day.id)}
                          disabled={rider.isInactive}
                          className={cn(
                            "w-12 h-10 rounded-xl border-2 flex flex-col items-center justify-center transition-all",
                            rider.isInactive 
                              ? "border-gray-100 bg-gray-50 text-gray-200 cursor-not-allowed"
                              : isActive
                                ? "bg-brand-green border-brand-green text-white shadow-lg shadow-brand-green/20"
                                : "border-gray-100 bg-white text-gray-200 hover:border-brand-green/30 hover:text-brand-green/30"
                          )}
                        >
                          {isActive ? (
                            <Check className="w-5 h-5" />
                          ) : (
                            <X className="w-4 h-4" />
                          )}
                        </button>
                      </td>
                    );
                  })}

                  <td className="px-8 py-5 text-center">
                    <button
                      onClick={() => handleToggleBaja(rider)}
                      className={cn(
                        "px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border-2",
                        rider.isInactive
                          ? "bg-red-500 border-red-500 text-white shadow-lg shadow-red-500/20"
                          : "border-gray-100 text-gray-400 hover:border-red-200 hover:text-red-500"
                      )}
                    >
                      {rider.isInactive ? "Baja Activa" : "Dar de Baja"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          
          {filteredRiders.length === 0 && (
            <div className="text-center py-20">
              <AlertCircle className="w-12 h-12 text-gray-100 mx-auto mb-4" />
              <p className="text-gray-400 font-black uppercase tracking-widest text-xs">No se encontraron repartidores</p>
            </div>
          )}
        </div>
      </div>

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
    </div>
  );
}
