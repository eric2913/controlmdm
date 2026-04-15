export interface Store {
  id: string;
  name: string;
  address: string;
  phone?: string;
  zone: 'ZONA NORTE' | 'ZONA SUR' | 'ZONA CENTRO';
  image?: string;
}

export interface Rider {
  id: string;
  name: string;
  phone: string;
  isInactive?: boolean;
  inactiveDetails?: {
    reason: 'Salud' | 'Mecánico' | 'Otro';
    customReason?: string;
    startDate: string; // ISO date
    returnDate?: string; // ISO date or 'indefinite'
  };
  availability?: {
    [key: string]: '19-22' | '20-23' | null | boolean; // Support legacy boolean for transition
  };
  image?: string;
}

export interface CompletionEvent {
  id: string;
  rider: string;
  timestamp: string;
  date: string;
  rawText: string;
}

export interface Order {
  id: string;
  rider: string;
  store: string;
  deliveryAddresses: string[];
  addressDistances?: number[]; // Distances from store to each address
  unverifiedAddresses?: string[]; // List of addresses that failed geocoding
  timestamp: string; // ISO string
  date: string; // YYYY-MM-DD for easier filtering
  distanceKm?: number;
  earnings?: number;
  isRainy?: boolean;
  rawText: string;
  isUncertain?: boolean;
  }

export interface Debt {
  id: string;
  rider: string;
  store: string;
  amount: number;
  timestamp: string;
  date: string;
  rawText: string;
}

export interface RiderStats {
  name: string;
  orderCount: number;
  totalKm: number;
  totalEarnings: number;
  totalDebt: number;
  orders: Order[];
}

export interface StoreStats {
  name: string;
  orderCount: number;
  totalKm: number;
  totalDebt: number;
  orders: Order[];
}

export interface DistanceRate {
  min: number;
  max: number;
  value: number;
}

export interface AppSettings {
  ratePerKm: number; // Fallback or legacy
  distanceRates: DistanceRate[];
  rainSurcharge: number;
  city: string;
  country: string;
  adminPassword?: string;
}

export interface HistoryEntry {
  id: string;
  analyzedDate: string;
  savedAt: string; // ISO string
  totals: {
    orders: number;
    debts: number;
    completions: number;
  };
  data: {
    orders: Order[];
    debts: Debt[];
    completions: CompletionEvent[];
  };
  activeRiders: string[];
  activeStores: string[];
}
