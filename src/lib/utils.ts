import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface FilteredMessage {
  type: 'pedido' | 'libre' | 'deuda';
  timestamp: string;
  date: string;
  rider: string;
  text: string;
  raw: string;
  isUncertain?: boolean;
}

export interface Warning {
  message: string;
  rider?: string;
  timestamp?: string;
}

export interface Round {
  rider: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  orderCount: number;
  isClosed: boolean;
  date: string;
}

export interface FilteredChat {
  pedidos: FilteredMessage[];
  libres: FilteredMessage[];
  deudas: FilteredMessage[];
  advertencias: Warning[];
  analyzedDate?: string;
  dateWarning?: string;
}

/**
 * Filtra un chat de WhatsApp para extraer mensajes relevantes (pedidos, libres, deudas).
 * Formato esperado: DD/MM/AAAA, HH:MM - Nombre: Texto
 */
export function filtrarChatWhatsApp(text: string): FilteredChat {
  const result: FilteredChat = {
    pedidos: [],
    libres: [],
    deudas: [],
    advertencias: []
  };

  if (!text) return result;

  // Regex para detectar el inicio de un mensaje de WhatsApp Android
  // Ejemplo: 24/03/2026, 21:34 - Licha: 
  const messageStartRegex = /^(\d{1,2}\/\d{1,2}\/\d{2,4}),\s+(\d{1,2}:\d{2})\s+-\s+([^:]+):\s*(.*)/;

  const lines = text.split('\n');
  let currentMessage: any = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line && !currentMessage) continue;

    const match = lines[i].match(messageStartRegex);

    if (match) {
      // Si había un mensaje previo, procesarlo antes de empezar el nuevo
      if (currentMessage) {
        processMessage(currentMessage, result);
      }

      const [_, dateStr, timeStr, rider, firstLineText] = match;
      
      // Convertir fecha DD/MM/AAAA a YYYY-MM-DD
      const dateParts = dateStr.split('/');
      const year = dateParts[2].length === 2 ? `20${dateParts[2]}` : dateParts[2];
      const formattedDate = `${year}-${dateParts[1].padStart(2, '0')}-${dateParts[0].padStart(2, '0')}`;

      currentMessage = {
        date: formattedDate,
        timestamp: timeStr,
        rider: rider.trim(),
        lines: firstLineText.trim() ? [firstLineText.trim()] : [],
        raw: lines[i]
      };
    } else if (currentMessage) {
      // Es una línea de continuación del mensaje actual
      if (line) {
        currentMessage.lines.push(line);
      }
      currentMessage.raw += '\n' + lines[i];
    }
  }

  // Procesar el último mensaje
  if (currentMessage) {
    processMessage(currentMessage, result);
  }

  // Extraer fecha analizada
  const allMessages = [...result.pedidos, ...result.libres, ...result.deudas];
  if (allMessages.length > 0) {
    const dateCounts: Record<string, number> = {};
    allMessages.forEach(m => {
      dateCounts[m.date] = (dateCounts[m.date] || 0) + 1;
    });
    
    const sortedDates = Object.keys(dateCounts).sort((a, b) => b.localeCompare(a));
    result.analyzedDate = sortedDates[0]; // La más reciente
    
    if (sortedDates.length > 1) {
      result.dateWarning = `Se detectaron mensajes de ${sortedDates.length} fechas distintas, mostrando la más reciente.`;
    }
  }

  return result;
}

function processMessage(msg: any, result: FilteredChat) {
  const body = msg.lines.join('\n');
  const firstLine = msg.lines[0]?.toLowerCase() || '';
  const fullTextLower = body.toLowerCase();

  // 1. Detectar PEDIDO (Primera línea es "pedido")
  if (firstLine === 'pedido') {
    // Un pedido válido debe tener al menos: "pedido", "local", "dirección"
    // Filtramos líneas vacías ya en el parseo, así que msg.lines tiene el contenido real
    if (msg.lines.length < 3) {
      result.advertencias.push({
        message: `Pedido incompleto de ${msg.rider} a las ${msg.timestamp} (Falta local o dirección)`,
        rider: msg.rider,
        timestamp: msg.timestamp
      });
    } else {
      result.pedidos.push({
        type: 'pedido',
        date: msg.date,
        timestamp: msg.timestamp,
        rider: msg.rider,
        text: body,
        raw: msg.raw
      });
    }
    return;
  }

  // 2. Detectar LIBRE
  if (fullTextLower.includes('libre')) {
    result.libres.push({
      type: 'libre',
      date: msg.date,
      timestamp: msg.timestamp,
      rider: msg.rider,
      text: body,
      raw: msg.raw
    });
    return;
  }

  // 3. Detectar DEUDA
  const debtKeywords = ['debo', 'deuda', 'quedé debiendo', 'quede debiendo', 'debiendo'];
  if (debtKeywords.some(kw => fullTextLower.includes(kw))) {
    result.deudas.push({
      type: 'deuda',
      date: msg.date,
      timestamp: msg.timestamp,
      rider: msg.rider,
      text: body,
      raw: msg.raw
    });
    return;
  }

  // 4. Detectar PEDIDO INCIERTO (Sin la palabra "pedido")
  // Lógica: 2+ líneas, no palabras de ignorar, al menos un número en líneas 2+
  const ignoreWords = ['libre', 'debo', 'deuda', '@', 'locales por cubrir', 'quedé debiendo', 'quede debiendo'];
  if (
    msg.lines.length >= 2 &&
    !ignoreWords.some(kw => fullTextLower.includes(kw))
  ) {
    const linesAfterFirst = msg.lines.slice(1);
    const hasNumberInLinesAfterFirst = linesAfterFirst.some((l: string) => /\d/.test(l));

    if (hasNumberInLinesAfterFirst) {
      result.pedidos.push({
        type: 'pedido',
        date: msg.date,
        timestamp: msg.timestamp,
        rider: msg.rider,
        text: body,
        raw: msg.raw,
        isUncertain: true
      });
      result.advertencias.push({
        message: `⚠️ Posible pedido sin confirmar de ${msg.rider} a las ${msg.timestamp}: revisar manualmente → ${body.substring(0, 50)}${body.length > 50 ? '...' : ''}`,
        rider: msg.rider,
        timestamp: msg.timestamp
      });
      return;
    }
  }
}

/**
 * Convierte los datos filtrados en un formato compacto para Gemini
 */
export function armarTextoParaGemini(data: FilteredChat): string {
  const lines: string[] = [];

  data.pedidos.forEach(p => {
    // Formato: [PEDIDO] Fecha Hora - Rider: Local | Dir 1 | Dir 2
    // Si es incierto, usar [PEDIDO?]
    const tag = p.isUncertain ? '[PEDIDO?]' : '[PEDIDO]';
    const pedidoLines = p.text.split('\n').filter(l => l.toLowerCase() !== 'pedido');
    const store = pedidoLines[0] || 'Desconocido';
    const addresses = pedidoLines.slice(1).join(' | ');
    lines.push(`${tag} ${p.date} ${p.timestamp} - ${p.rider}: ${store} | ${addresses}`);
  });

  data.libres.forEach(l => {
    lines.push(`[LIBRE] ${l.date} ${l.timestamp} - ${l.rider}: ${l.text.replace(/\n/g, ' ')}`);
  });

  data.deudas.forEach(d => {
    lines.push(`[DEUDA] ${d.date} ${d.timestamp} - ${d.rider}: ${d.text.replace(/\n/g, ' ')}`);
  });

  return lines.join('\n');
}

/**
 * Calcula las rondas de los repartidores
 */
export function calcularRondas(orders: any[], completions: any[]): Round[] {
  const rounds: Round[] = [];
  const allEvents = [
    ...orders.map(o => ({ ...o, eventType: 'order' })),
    ...completions.map(c => ({ ...c, eventType: 'completion' }))
  ].sort((a, b) => {
    const timeA = new Date(`${a.date}T${formatTime24(a.timestamp)}`).getTime();
    const timeB = new Date(`${b.date}T${formatTime24(b.timestamp)}`).getTime();
    return timeA - timeB;
  });

  const riders = Array.from(new Set(allEvents.map(e => e.rider)));

  riders.forEach(rider => {
    const riderEvents = allEvents.filter(e => e.rider === rider);
    let currentRoundOrders: any[] = [];
    
    riderEvents.forEach((event, index) => {
      if (event.eventType === 'order') {
        currentRoundOrders.push(event);
      } else if (event.eventType === 'completion' && currentRoundOrders.length > 0) {
        // Cerrar ronda
        const lastOrder = currentRoundOrders[currentRoundOrders.length - 1];
        const startTime = formatTime24(currentRoundOrders[0].timestamp);
        const endTime = formatTime24(event.timestamp);
        
        const startDt = new Date(`${lastOrder.date}T${formatTime24(lastOrder.timestamp)}`);
        const endDt = new Date(`${event.date}T${formatTime24(event.timestamp)}`);
        const durationMinutes = Math.round((endDt.getTime() - startDt.getTime()) / (1000 * 60));

        rounds.push({
          rider,
          startTime: formatTime24(currentRoundOrders[0].timestamp),
          endTime,
          durationMinutes,
          orderCount: currentRoundOrders.length,
          isClosed: true,
          date: event.date
        });
        currentRoundOrders = [];
      }
    });

    // Ronda sin cerrar
    if (currentRoundOrders.length > 0) {
      rounds.push({
        rider,
        startTime: formatTime24(currentRoundOrders[0].timestamp),
        endTime: '--:--',
        durationMinutes: 0,
        orderCount: currentRoundOrders.length,
        isClosed: false,
        date: currentRoundOrders[0].date
      });
    }
  });

  return rounds;
}

export const formatTime24 = (timeStr: string) => {
  if (!timeStr) return "";
  
  // Si es un ISO string, extraer la hora
  if (timeStr.includes('T')) {
    const timePart = timeStr.split('T')[1];
    if (timePart) {
      return timePart.substring(0, 5);
    }
  }

  // Si ya está en formato 24h (HH:mm)
  if (/^\d{1,2}:\d{2}$/.test(timeStr)) {
    const [h, m] = timeStr.split(':');
    return `${h.padStart(2, '0')}:${m}`;
  }
  
  // Manejar "h:mm a" o "h:mm p.m." o "h:mm p. m."
  const match = timeStr.match(/(\d{1,2}):(\d{2})\s*(am|pm|a\.m\.|p\.m\.|a\.\s*m\.|p\.\s*m\.)/i);
  if (match) {
    let [_, hours, minutes, period] = match;
    let h = parseInt(hours);
    const p = period.toLowerCase();
    if ((p.includes('p')) && h < 12) h += 12;
    if ((p.includes('a')) && h === 12) h = 0;
    return `${h.toString().padStart(2, '0')}:${minutes}`;
  }
  
  return timeStr;
};

const HISTORY_KEY = 'mardelmotos_history';
const MAX_HISTORY = 60;

export function saveToHistory(entry: any) {
  try {
    const historyJson = localStorage.getItem(HISTORY_KEY);
    let history: any[] = historyJson ? JSON.parse(historyJson) : [];
    
    const newEntry = {
      ...entry,
      id: crypto.randomUUID(),
      savedAt: new Date().toISOString()
    };
    
    // Add to beginning
    history.unshift(newEntry);
    
    // Limit to 60
    if (history.length > MAX_HISTORY) {
      history = history.slice(0, MAX_HISTORY);
    }
    
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    return newEntry;
  } catch (e) {
    console.error("Error saving history:", e);
    return null;
  }
}

export function getHistory(): any[] {
  try {
    const historyJson = localStorage.getItem(HISTORY_KEY);
    return historyJson ? JSON.parse(historyJson) : [];
  } catch (e) {
    console.error("Error getting history:", e);
    return [];
  }
}

export function deleteHistoryEntry(id: string) {
  try {
    const history = getHistory();
    const filtered = history.filter(h => h.id !== id);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(filtered));
  } catch (e) {
    console.error("Error deleting history entry:", e);
  }
}
