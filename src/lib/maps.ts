import { importLibrary as baseImportLibrary } from "@googlemaps/js-api-loader";

const GLOBAL_INIT_FLAG = "__GOOGLE_MAPS_INITIALIZED__";
const SCRIPT_ID = "google-maps-script";

export const initMaps = () => {
  if ((window as any)[GLOBAL_INIT_FLAG]) return;
  if (document.getElementById(SCRIPT_ID)) return;

  const apiKey = (import.meta as any).env?.VITE_GOOGLE_MAPS_API_KEY?.trim();

  if (!apiKey || apiKey.length < 38) {
    console.error("[GoogleMaps] ERROR: Clave no encontrada o inválida.");
    return;
  }

  console.log(`[GoogleMaps] Cargando con clave: ${apiKey.substring(0, 4)}... (${apiKey.length} chars)`);

  const script = document.createElement("script");
  script.id = SCRIPT_ID;
  script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places&v=weekly&loading=async`;
  script.async = true;
  script.defer = true;
  script.onload = () => {
    (window as any)[GLOBAL_INIT_FLAG] = true;
    console.log("[GoogleMaps] Cargado correctamente.");
  };
  script.onerror = () => {
    console.error("[GoogleMaps] Error al cargar el script.");
  };
  document.head.appendChild(script);
};

export const importLibrary = async (libraryName: any) => {
  initMaps();
  return baseImportLibrary(libraryName);
};

initMaps();

export const calculateDistance = async (origin: string, destinations: string[]) => {
  try {
    const response = await fetch("/api/distance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ origin, destinations }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const message = errorData.details 
        ? `${errorData.error}\n${errorData.details}`
        : (errorData.error || "Failed to calculate distance");
      throw new Error(message);
    }

    const data = await response.json();
    return {
      distanceKm: data.distanceKm as number,
      addressDistances: data.addressDistances as number[]
    };
  } catch (error: any) {
    console.error("Distance calculation error:", error);
    throw error;
  }
};