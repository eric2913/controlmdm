import "dotenv/config";
import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.post("/api/distance", async (req, res) => {
    const { origin, destinations } = req.body;
    console.log(`[Server] Calculando distancia. Origen: "${origin}", Destinos: [${destinations.join(", ")}]`);
    
    if (!origin || !destinations || !Array.isArray(destinations) || destinations.length === 0) {
      return res.status(400).json({ error: "Origin and at least one destination are required" });
    }

    const env = process.env;
    const rawApiKey = 
      env.GOOGLE_MAPS_API_KEY || 
      env.VITE_GOOGLE_MAPS_API_KEY || 
      env.VITE_GOOGLE_MAPS || 
      env.GOOGLE_MAPS_API ||
      "";
    // Remove potential quotes and whitespace
    const apiKey = rawApiKey.trim().replace(/^["']|["']$/g, "");

    if (apiKey) {
      console.log(`[Server] Google Maps API Key detectada. Longitud: ${apiKey.length}, Comienza con: ${apiKey.substring(0, 4)}`);
    } else {
      console.warn("[Server] ADVERTENCIA: No se detectó ninguna clave de Google Maps en el servidor.");
    }

    if (!apiKey) {
      console.error("GOOGLE_MAPS_API_KEY is missing or empty.");
      return res.status(500).json({ 
        error: "La clave de API de Google Maps no está configurada.",
        details: "Por favor, ve al menú 'Secrets' (ícono de llave) en AI Studio y añade GOOGLE_MAPS_API_KEY y VITE_GOOGLE_MAPS_API_KEY con tu clave de Google Cloud."
      });
    }

    if (!apiKey.startsWith("AIza")) {
      console.warn("GOOGLE_MAPS_API_KEY does not start with AIza. It might be invalid.");
    }

    // Log key format for debugging (safely)
    const maskedKey = apiKey.length > 8 
      ? `${apiKey.substring(0, 4)}...${apiKey.substring(apiKey.length - 4)}`
      : "***";
    console.log(`Using Google Maps API key: ${maskedKey}`);

    const ensureMdP = (addr: string) => {
      const clean = addr.trim();
      if (!clean) return "";
      if (clean.toLowerCase().includes("mar del plata")) return clean;
      return `${clean}, Mar del Plata, Argentina`;
    };

    try {
      const originMdP = ensureMdP(origin);
      const destinationsMdP = destinations.map(d => ensureMdP(d));

      // 1. Calculate individual distances from origin to each destination
      const individualDistances = await Promise.all(destinationsMdP.map(async (dest) => {
        try {
          const body = {
            origin: { address: originMdP },
            destination: { address: dest },
            travelMode: "DRIVE",
            routingPreference: "TRAFFIC_AWARE",
            units: "METRIC"
          };
          const response = await fetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Goog-Api-Key": apiKey,
              "X-Goog-FieldMask": "routes.distanceMeters"
            },
            body: JSON.stringify(body)
          });
          const data = await response.json();
          return (data.routes?.[0]?.distanceMeters || 0) / 1000;
        } catch (e) {
          console.error(`Error calculating distance to ${dest}:`, e);
          return 0;
        }
      }));

      // 2. Calculate total sequential route distance
      const originObj = { address: originMdP };
      const destinationObj = { address: destinationsMdP[destinationsMdP.length - 1] };
      const intermediates = destinationsMdP.slice(0, -1).map(d => ({ address: d }));

      const body = {
        origin: originObj,
        destination: destinationObj,
        intermediates: intermediates,
        travelMode: "DRIVE",
        routingPreference: "TRAFFIC_AWARE",
        computeAlternativeRoutes: false,
        languageCode: "es-AR",
        units: "METRIC"
      };

      const response = await fetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": apiKey,
          "X-Goog-FieldMask": "routes.distanceMeters"
        },
        body: JSON.stringify(body)
      });

      const data = await response.json();

      if (data.error) {
        throw new Error(data.error.message || "Error en Routes API");
      }

      const totalDistanceMeters = data.routes?.[0]?.distanceMeters || 0;
      
      res.json({ 
        distanceKm: totalDistanceMeters / 1000,
        addressDistances: individualDistances
      });
    } catch (error: any) {
      console.error("Distance calculation error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
