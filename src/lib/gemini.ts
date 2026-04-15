import { GoogleGenAI, Type } from "@google/genai";
import { filtrarChatWhatsApp, armarTextoParaGemini } from "./utils";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export const parseChatText = async (text: string, storeList: string[]) => {
  // ETAPA 1: Filtrado JS
  const filteredData = filtrarChatWhatsApp(text);
  const promptText = armarTextoParaGemini(filteredData);

  // Si no hay nada relevante, retornamos temprano
  if (!promptText && filteredData.advertencias.length === 0) {
    return { orders: [], debts: [], completions: [], warnings: [] };
  }

  // Si hay advertencias pero no hay texto para Gemini, retornamos solo advertencias
  if (!promptText && filteredData.advertencias.length > 0) {
    return { orders: [], debts: [], completions: [], warnings: filteredData.advertencias };
  }

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Analiza el siguiente texto filtrado de un chat de WhatsApp de un servicio de delivery llamado MARDELMOTOS.
El texto ya viene pre-clasificado con etiquetas [PEDIDO], [PEDIDO?], [LIBRE] y [DEUDA].

Tu objetivo es extraer una lista estructurada de PEDIDOS, DEUDAS y EVENTOS DE FINALIZACIÓN (LIBRE).
IMPORTANTE: Todas las direcciones de los pedidos pertenecen ÚNICAMENTE a la ciudad de Mar del Plata, Argentina.

LISTA DE LOCALES OFICIALES:
${storeList.join(", ")}

REGLAS PARA [PEDIDO] y [PEDIDO?]:
Formato recibido: [ETIQUETA] YYYY-MM-DD HH:MM - Rider: Local | Direcciones
1. rider: Nombre del repartidor.
2. store: Nombre del local de origen. DEBES emparejarlo con la LISTA DE LOCALES OFICIALES.
   - "Don Antonio" -> Si no especifica "Santa Fe" o "Jara", marca isUncertain como true y usa "Don Antonio (Duda)".
   - "Simona" -> Si no especifica "Perla" o "Talca", marca isUncertain como true y usa "Simona (Duda)".
   - "Jeipi" -> Si no especifica "Constitucio" o "Mitre", marca isUncertain como true y usa "Jeipi (Duda)".
3. deliveryAddresses: Array de direcciones (separadas por | en el texto).
   - Si una dirección parece no pertenecer a Mar del Plata o es extremadamente ambigua, marca isUncertain como true.
4. timestamp: La hora HH:MM.
5. date: La fecha YYYY-MM-DD.
6. isUncertain: 
   - true si la etiqueta recibida es [PEDIDO?].
   - true si el local es ambiguo o falta información crítica.
   - true si las direcciones parecen incorrectas para Mar del Plata o fuera de la ciudad.

REGLAS PARA [DEUDA]:
Formato recibido: [DEUDA] YYYY-MM-DD HH:MM - Rider: Texto de la deuda
1. amount: Extrae el monto numérico.
2. store: Si se menciona un local de la lista, inclúyelo.

REGLAS PARA [LIBRE]:
Formato recibido: [LIBRE] YYYY-MM-DD HH:MM - Rider: Texto
1. rider: Nombre del repartidor.

Responde ÚNICAMENTE en formato JSON siguiendo este esquema:
{
  "orders": Array de objetos con: { "rider": string, "store": string, "deliveryAddresses": string[], "timestamp": string, "date": string, "rawText": string, "isUncertain": boolean },
  "debts": Array de objetos con: { "rider": string, "store": string, "amount": number, "timestamp": string, "date": string, "rawText": string },
  "completions": Array de objetos con: { "rider": string, "timestamp": string, "date": string, "rawText": string }
}

Texto filtrado:
${promptText}`
            }
          ]
        }
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            orders: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  rider: { type: Type.STRING },
                  store: { type: Type.STRING },
                  deliveryAddresses: { type: Type.ARRAY, items: { type: Type.STRING } },
                  timestamp: { type: Type.STRING },
                  date: { type: Type.STRING },
                  rawText: { type: Type.STRING },
                  isUncertain: { type: Type.BOOLEAN }
                },
                required: ["rider", "store", "deliveryAddresses", "timestamp", "date", "rawText", "isUncertain"]
              }
            },
            debts: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  rider: { type: Type.STRING },
                  store: { type: Type.STRING },
                  amount: { type: Type.NUMBER },
                  timestamp: { type: Type.STRING },
                  date: { type: Type.STRING },
                  rawText: { type: Type.STRING }
                },
                required: ["rider", "store", "amount", "timestamp", "date", "rawText"]
              }
            },
            completions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  rider: { type: Type.STRING },
                  timestamp: { type: Type.STRING },
                  date: { type: Type.STRING },
                  rawText: { type: Type.STRING }
                },
                required: ["rider", "timestamp", "date", "rawText"]
              }
            }
          },
          required: ["orders", "debts", "completions"]
        }
      }
    });

    const result = JSON.parse(response.text);
    return { 
      ...result, 
      warnings: filteredData.advertencias,
      analyzedDate: filteredData.analyzedDate,
      dateWarning: filteredData.dateWarning
    };
  } catch (e) {
    console.error("Error in parseChatText:", e);
    return { 
      orders: [], 
      debts: [], 
      completions: [], 
      warnings: filteredData.advertencias,
      analyzedDate: filteredData.analyzedDate,
      dateWarning: filteredData.dateWarning
    };
  }
};
