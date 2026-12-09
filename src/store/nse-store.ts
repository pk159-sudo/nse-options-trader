import { create } from "zustand";
import { persist } from "zustand/middleware";

// NIFTY only — multi-symbol support removed

interface OptionStrikeData {
  strikePrice: number;
  expiryDate: string;
  underlyingValue: number;
  openInterest: number;
  changeinOpenInterest: number;
  totalTradedVolume: number;
  impliedVolatility: number;
  lastPrice: number;
  change: number;
  pChange: number;
  bidQty: number;
  bidprice: number;
  askQty: number;
  askPrice: number;
}

export interface OptionData {
  strikePrice: number;
  CE?: OptionStrikeData;
  PE?: OptionStrikeData;
}

export interface OIByStrike {
  strike: number;
  ceOI: number;
  peOI: number;
  ceChangeOI: number;
  peChangeOI: number;
  ceVolume: number;
  peVolume: number;
  ceIV: number;
  peIV: number;
}

export interface AnalysisData {
  pcr: number;
  maxPain: number;
  totalCEOI: number;
  totalPEOI: number;
  totalCEVolume: number;
  totalPEVolume: number;
  maxCEOI: { strike: number; oi: number };
  maxPEOI: { strike: number; oi: number };
  maxCEChangeOI: { strike: number; change: number };
  maxPEChangeOI: { strike: number; change: number };
  resistance: number;
  support: number;
}

export interface OptionChainState {
  spotPrice: number;
  timestamp: string;
  atmStrike: number;
  daysToExpiry: number;
  expiryDates: string[];
  selectedExpiry: string;
  chainData: OptionData[];
  analysis: AnalysisData | null;
  oiByStrike: OIByStrike[];
}

export interface OISnapshot {
  timestamp: string;
  expiry: string;
  spotPrice: number;
  strikes: {
    strike: number;
    ceOI: number;
    peOI: number;
    ceLTP: number;
    peLTP: number;
  }[];
}

export interface OIStrikeRow {
  strike: number;
  oiChange: number;
  oiCurrent: number;
}

export interface OISummaryData {
  callIncrease: OIStrikeRow[];
  putIncrease: OIStrikeRow[];
  callDecrease: OIStrikeRow[];
  putDecrease: OIStrikeRow[];
  ceTotalChange: number;
  peTotalChange: number;
  sentiment: "BULLISH" | "BEARISH" | "NEUTRAL";
  atmStrike: number;
  dataRange: string;
  lastUpdated: string;
}

export interface TradingSignal {
  id: string;
  time: string;
  createdAt: string;
  fromStrike: number;
  toStrike: number;
  type: "BULLISH" | "BEARISH";
  strength: number;
  reason: string;
  entryPrice: number;
  oiChange: number;
  expiry: string;
  tradeId?: string;
  executed: boolean;
  skipReason?: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "EXECUTED";
  brokerOrderId?: string;
  isRealTrade?: boolean;
}

export interface Trade {
  id: string;
  time: string;
  createdAt: string;
  signalType: "BULLISH" | "BEARISH";
  strike: number;
  entryPrice: number;
  exitPrice: number;
  pnl: number;
  status: "OPEN" | "CLOSED";
  currentStop: number;
  highestProfitPct: number;
  maxDrawdownPct: number;
  priceHistory: { time: string; price: number }[];
  expiry: string;
  signalId?: string;
  isRealTrade?: boolean;
  brokerOrderId?: string;
  brokerName?: string;
}

export type BrokerName = "ZERODHA" | "ANGEL_ONE" | "UPSTOX" | "DHAN" | "GROWW";

export interface BrokerAccount {
  broker: BrokerName;
  apiKey: string;
  apiSecret: string;
  accessToken: string;
  status: "CONNECTED" | "DISCONNECTED";
  balance: number;
  connectedAt: string | null;
  userId?: string;
}

export type TradeMode = "PAPER" | "SEMI_AUTO";

const LOT_SIZES: Record<string, number> = { NIFTY: 65 };
const LOT_SIZE = 65;
const PROFIT_TARGET_PCT = 50;
const INITIAL_STOP_PCT = 15;
const BREAKEVEN_TRIGGER_PCT = 15;
const PROFIT_LOCK_TRIGGER_PCT = 30;
const TRAILING_STOP_PCT = 15;

interface NSEStore {
  selectedExpiry: string;
  expiryDates: string[];
  optionChain: OptionChainState | null;
  isLoading: boolean;
  isExpiryLoading: boolean;
  error: string | null;
  autoRefresh: boolean;
  refreshInterval: number;
  lastUpdated: string | null;
  snapshots: OISnapshot[];
  maxSnapshots: number;
  oiSummary: OISummaryData | null;
  signals: TradingSignal[];
  oiThreshold: number;
  trades: Trade[];
  spotPrice: number;
  snapshotDelta: Record<number, { ceOIChange: number; peOIChange: number; ceLTPChange: number; peLTPChange: number }>;
  snapshotDeltaTime: string | null;
  tradeMode: TradeMode;
  pendingSignals: TradingSignal[];
  brokerAccount: BrokerAccount | null;
  setExpiry: (expiry: string) => void;
  setAutoRefresh: (val: boolean) => void;
  setRefreshInterval: (seconds: number) => void;
  setOIThreshold: (threshold: number) => void;
  fetchExpiryDates: () => Promise<void>;
  fetchOptionChain: (forceRefresh?: boolean) => Promise<void>;
  saveSnapshotToCsv: (snapshot: OISnapshot) => Promise<OISnapshot[] | null>;
  loadSnapshotHistory: () => Promise<void>;
  saveSignalToFile: (signal: TradingSignal) => Promise<void>;
  loadSignalsFromFile: () => Promise<void>;
  saveTradeToFile: (trade: Trade) => Promise<void>;
  loadTradesFromFile: () => Promise<void>;
  saveDeltaToFile: (prevTimestamp: string) => Promise<void>;
  loadDeltaFromFile: () => Promise<void>;
  isMarketOpen: boolean;
  checkMarketHours: () => void;
  setTradeMode: (mode: TradeMode) => void;
  approveSignal: (signalId: string) => void;
  rejectSignal: (signalId: string) => void;
  closeTrade: (tradeId: string) => void;
  closeAllTrades: () => void;
  connectBroker: (account: BrokerAccount) => void;
  disconnectBroker: () => void;
  updateBrokerBalance: (balance: number) => void;
}

// NSE F&O market timing effective 7 December 2026: 09:15-15:45 IST.
// Expiry-day expiring index contracts close at 15:30 IST; other F&O remains open to 15:45.
function getFuturesCloseMinutes(expiry: string): number {
  if (!expiry) return 945;

  const now = new Date();
  const utcToday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).getTime();
  const expiryDate = new Date(`${expiry}T00:00:00Z`).getTime();

  // NIFTY's expiring index contract closes at 15:30 on expiry day.
  if (expiryDate === utcToday) return 930;
  return 945;
}

function checkIfMarketOpen(expiry = ""): boolean {
  try {
    const now = new Date();
    const utcMinutes = now.getUTCHours() * 60 + now.getUTCMinutes();
    const istMinutes = (utcMinutes + 330 + 1440) % 1440;
    const istDay = new Date(now.getTime() + 330 * 60 * 1000).getUTCDay();

    if (istDay === 0 || istDay === 6) return false;

    const marketOpen = 555;
    const marketClose = getFuturesCloseMinutes(expiry);
    return istMinutes >= marketOpen && istMinutes <= marketClose;
  } catch {
    return true;
  }
}

export const useNSEStore = create<NSEStore>()(
  persist(
    (set, get) => ({
      selectedExpiry: "",
      expiryDates: [],
      optionChain: null,
      isLoading: false,
      isExpiryLoading: false,
      error: null,
      autoRefresh: true,
      refreshInterval: 30,
      lastUpdated: null,
      snapshots: [],
      maxSnapshots: 10,
      oiSummary: null,
      signals: [],
      oiThreshold: 25000,
      trades: [],
      spotPrice: 0,
      snapshotDelta: {},
      snapshotDeltaTime: null,
      tradeMode: "PAPER",
      pendingSignals: [],
      brokerAccount: null,
      isMarketOpen: false,

      checkMarketHours: () => {
        set({ isMarketOpen: checkIfMarketOpen(get().selectedExpiry) });
      },

      setExpiry: (expiry) => {
        set({ selectedExpiry: expiry, optionChain: null, error: null, snapshots: [], oiSummary: null, signals: [], trades: [], snapshotDelta: {}, snapshotDeltaTime: null });
        set({ isMarketOpen: checkIfMarketOpen(expiry) });
      },

      setAutoRefresh: (val) => set({ autoRefresh: val }),
      setRefreshInterval: (seconds) => set({ refreshInterval: seconds }),
      setOIThreshold: (threshold) => set({ oiThreshold: threshold }),

      fetchExpiryDates: async () => {
        set({ isExpiryLoading: true, error: null });
        try {
          const res = await fetch("/api/nse/expiry?symbol=NIFTY");
          const data = await res.json();
          if (!data?.expiryDates?.length) throw new Error("Failed to fetch expiry dates from NSE");
          set({ expiryDates: data.expiryDates, isExpiryLoading: false });
          if (data.expiryDates.length > 0 && !get().selectedExpiry) {
            set({ selectedExpiry: data.expiryDates[0], isMarketOpen: checkIfMarketOpen(data.expiryDates[0]) });
          }
        } catch (err: unknown) {
          set({ error: (err as Error).message, isExpiryLoading: false });
        }
      },

      fetchOptionChain: async (forceRefresh = false) => {
        const { selectedExpiry } = get();
        if (!selectedExpiry) return;

        if (!checkIfMarketOpen(selectedExpiry) && !forceRefresh) return;

        set({ isLoading: true, error: null });
        try {
          const params = new URLSearchParams({ symbol: "NIFTY", expiry: selectedExpiry });
          const res = await fetch(`/api/nse/option-chain?${params}`);
          const data = await res.json();
          if (!data?.chainData?.length) throw new Error((data as Record<string, unknown>)?.error as string || "Failed to fetch option chain");
          set({
            optionChain: data as unknown as OptionChainState,
            isLoading: false,
            lastUpdated: new Date().toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour12: true }),
            spotPrice: data.spotPrice || 0,
          });
        } catch (err: unknown) {
          set({ error: (err as Error).message, isLoading: false });
        }
      },

      saveSnapshotToCsv: async () => null,
      loadSnapshotHistory: async () => {},
      saveSignalToFile: async () => {},
      loadSignalsFromFile: async () => {},
      saveTradeToFile: async () => {},
      loadTradesFromFile: async () => {},
      saveDeltaToFile: async () => {},
      loadDeltaFromFile: async () => {},
      setTradeMode: (mode) => set({ tradeMode: mode }),
      approveSignal: () => {},
      rejectSignal: () => {},
      closeTrade: () => {},
      closeAllTrades: () => {},
      connectBroker: (account) => set({ brokerAccount: { ...account, status: "CONNECTED", connectedAt: new Date().toISOString() } }),
      disconnectBroker: () => set({ brokerAccount: get().brokerAccount ? { ...get().brokerAccount!, status: "DISCONNECTED", connectedAt: null } : null }),
      updateBrokerBalance: (balance) => set({ brokerAccount: get().brokerAccount ? { ...get().brokerAccount!, balance } : null }),
    }),
    {
      name: "nse-options-store",
      partialize: (state) => ({
        selectedExpiry: state.selectedExpiry,
        autoRefresh: state.autoRefresh,
        refreshInterval: state.refreshInterval,
        oiThreshold: state.oiThreshold,
        lastUpdated: state.lastUpdated,
        optionChain: state.optionChain,
        spotPrice: state.spotPrice,
        oiSummary: state.oiSummary,
        tradeMode: state.tradeMode,
        pendingSignals: state.pendingSignals,
        brokerAccount: state.brokerAccount,
      }),
    }
  )
);
