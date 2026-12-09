"use client";

import { useEffect, useRef, useState } from "react";
import { useNSEStore } from "@/store/nse-store";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Activity,
  TrendingUp,
  TrendingDown,
  BarChart3,
  RefreshCw,
  Clock,
  Shield,
  Target,
  AlertTriangle,
  Eye,
  Zap,
  Building2,
  Wifi,
  WifiOff,
  Timer,
  TimerReset,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  ReferenceLine,
  Cell,
} from "recharts";
import { formatIndianNumber, formatPrice } from "@/lib/nse";
import { OISummaryPanel } from "@/components/nse/oi-summary";
import { SignalsPanel } from "@/components/nse/signals-panel";
import { AccountConnector } from "@/components/nse/account-connector";
import { ThemeSwitcher } from "@/components/theme-switcher";

// NIFTY only

const LOT_SIZE = 65;

function formatExpiryDate(dateStr: string): string {
  try {
    const date = new Date(dateStr);
    return date.toLocaleDateString("en-IN", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return dateStr;
  }
}

function MetricCard({
  title,
  value,
  icon: Icon,
  color,
  subtitle,
}: {
  title: string;
  value: string;
  icon: React.ElementType;
  color: string;
  subtitle?: string;
}) {
  return (
    <Card className="t-bg-card t-border-main">
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs t-text-4 uppercase tracking-wider">{title}</p>
            <p className={`text-xl font-bold mt-1 ${color}`}>{value}</p>
            {subtitle && <p className="text-xs t-text-5 mt-0.5">{subtitle}</p>}
          </div>
          <div className={`p-2 rounded-lg t-bg-hover ${color}`}>
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function OptionChainTable() {
  const { optionChain, isLoading, error, snapshotDelta, snapshotDeltaTime } = useNSEStore();
  const tableRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (optionChain && tableRef.current) {
      const atmRow = tableRef.current.querySelector("[data-atm='true']");
      if (atmRow) atmRow.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [optionChain]);

  if (error) {
    return (
      <Card className="t-bg-card t-border-main">
        <CardContent className="p-8 text-center">
          <AlertTriangle className="h-12 w-12 text-red-500 mx-auto mb-4" />
          <p className="text-red-400 font-medium">{error}</p>
          <p className="t-text-5 text-sm mt-2">Unable to reach NSE servers. Please try again.</p>
        </CardContent>
      </Card>
    );
  }

  if (isLoading) {
    return (
      <Card className="t-bg-card t-border-main">
        <CardContent className="p-4 space-y-3">
          {Array.from({ length: 15 }).map((_, i) => (
            <Skeleton key={i} className="h-10 t-bg-hover w-full" />
          ))}
        </CardContent>
      </Card>
    );
  }

  if (!optionChain?.chainData?.length) {
    const { selectedExpiry: expiry, isMarketOpen } = useNSEStore.getState();
    return (
      <Card className="t-bg-card t-border-main" suppressHydrationWarning>
        <CardContent className="p-8 text-center" suppressHydrationWarning>
          <BarChart3 className="h-12 w-12 t-text-6 mx-auto mb-4" />
          {expiry && !isMarketOpen ? (
            <>
              <p className="t-text-4">Market is closed</p>
              <p className="text-xs t-text-5 mt-1">Showing last session data. New data will auto-load at 9:15 AM IST</p>
            </>
          ) : (
            <p className="t-text-4">Select an expiry date to view option chain</p>
          )}
        </CardContent>
      </Card>
    );
  }

  const { chainData, analysis } = optionChain;
  const spotPrice = optionChain.spotPrice || 0;
  const maxCEOIStrike = analysis?.maxCEOI?.strike || 0;
  const maxPEOIStrike = analysis?.maxPEOI?.strike || 0;
  const daysToExpiry = optionChain?.daysToExpiry || 0;
  const strikeRange = daysToExpiry <= 7 ? 300 : 500;

  let filteredChain;
  if (spotPrice > 0) {
    const atm = Math.round(spotPrice / 50) * 50;
    filteredChain = chainData.filter(
      (item) => item.strikePrice >= atm - strikeRange && item.strikePrice <= atm + strikeRange
    );
  } else if (optionChain.atmStrike > 0) {
    filteredChain = chainData.filter(
      (item) => item.strikePrice >= optionChain.atmStrike - strikeRange && item.strikePrice <= optionChain.atmStrike + strikeRange
    );
  } else {
    filteredChain = chainData.slice(0, 13);
  }

  return (
    <Card className="t-bg-card t-border-main overflow-hidden">
      <div ref={tableRef} className="max-h-[70vh] overflow-y-auto custom-scrollbar">
        <table className="w-full text-xs">
          <thead className="sticky top-0 z-10">
            <tr className="t-bg-hover">
              <th colSpan={3} className="text-center py-2 text-emerald-400 font-semibold t-border-main border-b">CALLS (CE)</th>
              <th className="text-center py-2 text-amber-400 font-semibold t-border-main border-b t-bg-hover/80">STRIKE</th>
              <th colSpan={3} className="text-center py-2 text-red-400 font-semibold t-border-main border-b">PUTS (PE)</th>
            </tr>
            <tr className="t-bg-hover/90 t-text-4">
              <th className="py-1.5 px-2 text-right border-b t-border-main/50">OI</th>
              <th className="py-1.5 px-2 text-right border-b t-border-main/50">DeltaOI</th>
              <th className="py-1.5 px-2 text-right border-b t-border-main/50">LTP</th>
              <th className="py-1.5 px-3 text-center border-b t-border-main/50 t-bg-hover/60 text-amber-300 font-bold">{optionChain.atmStrike || "-"}</th>
              <th className="py-1.5 px-2 text-left border-b t-border-main/50">LTP</th>
              <th className="py-1.5 px-2 text-left border-b t-border-main/50">DeltaOI</th>
              <th className="py-1.5 px-2 text-left border-b t-border-main/50">OI</th>
            </tr>
          </thead>
          <tbody>
            {filteredChain.map((item) => {
              const isATM = item.strikePrice === optionChain.atmStrike;
              const isMaxCEOI = item.strikePrice === maxCEOIStrike;
              const isMaxPEOI = item.strikePrice === maxPEOIStrike;
              const ceITM = item.CE ? spotPrice > item.strikePrice : false;
              const peITM = item.PE ? spotPrice < item.strikePrice : false;
              const delta = snapshotDelta[item.strikePrice];
              const ceDeltaOI = delta?.ceOIChange ?? 0;
              const peDeltaOI = delta?.peOIChange ?? 0;

              let rowClass = "border-b t-border-main/50 hover:t-bg-hover/50 transition-colors";
              if (isATM) rowClass += " bg-amber-500/10 border-amber-500/30";
              else if (ceITM && peITM) rowClass += " t-bg-hover/30";
              else if (ceITM) rowClass += " bg-emerald-500/5";
              else if (peITM) rowClass += " bg-red-500/5";

              return (
                <tr key={item.strikePrice} className={rowClass} data-atm={isATM}>
                  <td className={`py-1.5 px-2 text-right font-mono ${isMaxCEOI ? "text-emerald-300 font-bold" : "t-text-3"}`}>{formatIndianNumber(item.CE?.openInterest || 0)}</td>
                  <td className="py-1.5 px-2 text-right font-mono"><span className={ceDeltaOI > 0 ? "text-emerald-400" : ceDeltaOI < 0 ? "text-red-400" : "t-text-5"}>{ceDeltaOI !== 0 ? formatIndianNumber(ceDeltaOI) : "-"}</span></td>
                  <td className={`py-1.5 px-2 text-right font-mono ${(item.CE?.change || 0) >= 0 ? "text-emerald-400" : "text-red-400"}`}>{item.CE?.lastPrice ? formatPrice(item.CE.lastPrice) : "-"}</td>
                  <td className={`py-1.5 px-3 text-center font-mono font-bold ${isATM ? "text-amber-400 bg-amber-500/10 text-sm" : "t-text-3"}`}>
                    {item.strikePrice}
                    {isMaxCEOI && <span className="ml-1 text-[8px] text-emerald-400">▲</span>}
                    {isMaxPEOI && <span className="ml-1 text-[8px] text-red-400">▼</span>}
                  </td>
                  <td className={`py-1.5 px-2 text-left font-mono ${(item.PE?.change || 0) >= 0 ? "text-emerald-400" : "text-red-400"}`}>{item.PE?.lastPrice ? formatPrice(item.PE.lastPrice) : "-"}</td>
                  <td className="py-1.5 px-2 text-left font-mono"><span className={peDeltaOI > 0 ? "text-emerald-400" : peDeltaOI < 0 ? "text-red-400" : "t-text-5"}>{peDeltaOI !== 0 ? formatIndianNumber(peDeltaOI) : "-"}</span></td>
                  <td className={`py-1.5 px-2 text-left font-mono ${isMaxPEOI ? "text-red-300 font-bold" : "t-text-3"}`}>{formatIndianNumber(item.PE?.openInterest || 0)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function OIAnalysisPanel() {
  const { optionChain, snapshotDelta, snapshotDeltaTime } = useNSEStore();

  if (!optionChain?.oiByStrike?.length) {
    return (
      <div className="flex items-center justify-center h-64 t-text-5">
        <BarChart3 className="h-8 w-8 mr-3" />Load option chain data first
      </div>
    );
  }

  const atm = Math.round((optionChain.spotPrice || 0) / 50) * 50;
  const range = (optionChain?.daysToExpiry || 0) <= 7 ? 300 : 500;
  const chartData = optionChain.oiByStrike
    .filter((item) => (item.ceOI > 0 || item.peOI > 0) && item.strike >= atm - range && item.strike <= atm + range)
    .map((item) => ({
      ...item,
      ceDeltaOI: snapshotDelta[item.strike]?.ceOIChange ?? 0,
      peDeltaOI: snapshotDelta[item.strike]?.peOIChange ?? 0,
    }));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4">
        <Card className="t-bg-card t-border-main"><CardContent className="p-4"><p className="text-xs t-text-4 uppercase">Resistance (Max CE OI)</p><p className="text-2xl font-bold text-red-400">{optionChain.analysis?.resistance || "-"}</p></CardContent></Card>
        <Card class="t-bg-card t-border-main"><CardContent className="p-4"><p className="text-xs t-text-4 uppercase">Support (Max PE OI)</p><p className="text-2xl font-bold text-emerald-400">{optionChain.analysis?.support || "-"}</p></CardContent></Card>
      </div>
      <Card className="t-bg-card t-border-main"><CardHeader className="pb-2"><CardTitle className="text-sm t-text-3">Open Interest by Strike</CardTitle></CardHeader><CardContent><ResponsiveContainer width="100%" height={350}><BarChart data={chartData}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="strike" /><YAxis tickFormatter={(v) => formatIndianNumber(v)} /><RechartsTooltip /><ReferenceLine x={optionChain.atmStrike} stroke="#f59e0b" /><Bar dataKey="ceOI" name="CE OI" fill="#10b981" /><Bar dataKey="peOI" name="PE OI" fill="#ef4444" /></BarChart></ResponsiveContainer></CardContent></Card>
      <Card className="t-bg-card t-border-main"><CardHeader className="pb-2"><div className="flex items-center justify-between"><CardTitle className="text-sm t-text-3">OI Change (Snapshot Delta)</CardTitle>{snapshotDeltaTime && <span className="text-[10px] t-text-5">Delta: {snapshotDeltaTime}</span>}</div></CardHeader><CardContent><ResponsiveContainer width="100%" height={300}><BarChart data={chartData}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="strike" /><YAxis tickFormatter={(v) => formatIndianNumber(v)} /><RechartsTooltip /><ReferenceLine y={0} /><Bar dataKey="ceDeltaOI" name="CE Delta OI"><>{chartData.map((entry, index) => <Cell key={`ce-${index}`} fill={entry.ceDeltaOI >= 0 ? "#10b981" : "#ef4444"} />)}</></Bar><Bar dataKey="peDeltaOI" name="PE Delta OI"><>{chartData.map((entry, index) => <Cell key={`pe-${index}`} fill={entry.peDeltaOI >= 0 ? "#ef4444" : "#10b981"} />)}</></Bar></BarChart></ResponsiveContainer></CardContent></Card>
    </div>
  );
}

// ===== NSE F&O Market Countdown =====
// Effective from 7 December 2026: regular stock/non-expiring index F&O closes at 15:45 IST.
function useMarketCountdown() {
  const [countdown, setCountdown] = useState({ hours: 0, minutes: 0, seconds: 0, isOpen: false, label: "" });

  useEffect(() => {
    const calc = () => {
      const now = new Date();
      const utcMinutes = now.getUTCHours() * 60 + now.getUTCMinutes();
      const istMinutes = (utcMinutes + 330 + 1440) % 1440;
      const day = now.getUTCDay();
      const h = Math.floor(istMinutes / 60);
      const m = istMinutes % 60;
      const s = now.getUTCSeconds();
      const totalSecsNow = h * 3600 + m * 60 + s;

      const marketOpen = 9 * 3600 + 15 * 60;
      const marketClose = 15 * 3600 + 45 * 60; // 3:45 PM IST

      const isWeekend = day === 0 || day === 6;
      const isOpen = !isWeekend && totalSecsNow >= marketOpen && totalSecsNow <= marketClose;

      let targetSecs: number;
      let label: string;

      if (isOpen) {
        targetSecs = marketClose - totalSecsNow;
        label = "F&O Market Closes in";
      } else if (isWeekend) {
        const daysToAdd = day === 6 ? 2 : 1;
        targetSecs = daysToAdd * 86400 + marketOpen - totalSecsNow;
        label = "Market Opens in";
      } else if (totalSecsNow < marketOpen) {
        targetSecs = marketOpen - totalSecsNow;
        label = "Market Opens in";
      } else {
        targetSecs = 86400 - totalSecsNow + marketOpen;
        label = "Market Opens in";
      }

      setCountdown({
        hours: Math.floor(targetSecs / 3600),
        minutes: Math.floor((targetSecs % 3600) / 60),
        seconds: targetSecs % 60,
        isOpen,
        label,
      });
    };

    calc();
    const timer = setInterval(calc, 1000);
    return () => clearInterval(timer);
  }, []);

  return countdown;
}

export default function NSEOptionsTool() {
  const {
    selectedExpiry,
    expiryDates,
    optionChain,
    isLoading,
    isExpiryLoading,
    error,
    autoRefresh,
    refreshInterval,
    lastUpdated,
    isMarketOpen,
    checkMarketHours,
    setExpiry,
    setAutoRefresh,
    setRefreshInterval,
    fetchExpiryDates,
    fetchOptionChain,
    loadSnapshotHistory,
    loadSignalsFromFile,
    loadTradesFromFile,
    loadDeltaFromFile,
    tradeMode,
    brokerAccount,
  } = useNSEStore();

  const marketCountdown = useMarketCountdown();
  const [countdownDisplay, setCountdownDisplay] = useState(refreshInterval);
  const fetchOptionChainRef = useRef(fetchOptionChain);

  useEffect(() => { fetchOptionChainRef.current = fetchOptionChain; }, [fetchOptionChain]);

  useEffect(() => {
    checkMarketHours();
    const timer = setInterval(checkMarketHours, 60000);
    return () => clearInterval(timer);
  }, [checkMarketHours]);

  useEffect(() => { setCountdownDisplay(refreshInterval); }, [refreshInterval]);

  useEffect(() => {
    if (!autoRefresh || !selectedExpiry || !isMarketOpen) return;
    setCountdownDisplay(refreshInterval);
    const timer = setInterval(() => {
      setCountdownDisplay((prev) => {
        if (prev <= 1) {
          fetchOptionChainRef.current();
          return refreshInterval;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [autoRefresh, selectedExpiry, refreshInterval, isMarketOpen]);

  useEffect(() => { fetchExpiryDates(); }, [fetchExpiryDates]);

  useEffect(() => {
    if (!selectedExpiry) return;
    void Promise.all([loadSnapshotHistory(), loadSignalsFromFile(), loadTradesFromFile(), loadDeltaFromFile()]);
  }, [selectedExpiry, loadSnapshotHistory, loadSignalsFromFile, loadTradesFromFile, loadDeltaFromFile]);

  const formatCountdown = (secs: number) => `${Math.floor(secs / 60)}:${(secs % 60).toString().padStart(2, "0")}`;
  const spotPrice = optionChain?.spotPrice || 0;
  const analysis = optionChain?.analysis;

  return (
    <div className="min-h-screen t-bg-main t-text-1">
      <header className="t-border-main border-b t-bg-header backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-[1800px] mx-auto px-4 py-3">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-emerald-500/10 rounded-lg border border-emerald-500/20"><Activity className="h-6 w-6 text-emerald-400" /></div>
              <div>
                <h1 className="text-lg font-bold t-text-1">NSE Option Traders</h1>
                <p className="text-xs t-text-5 flex items-center gap-2">
                  Real-time options chain analytics
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${isMarketOpen ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30" : "bg-red-500/15 text-red-400 border border-red-500/30"}`}>{isMarketOpen ? "MARKET OPEN" : "MARKET CLOSED"}</span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full t-bg-muted t-text-4">F&O CLOSE 3:45 PM</span>
                </p>
              </div>
            </div>

            <div className={`flex items-center gap-2 px-4 py-2 rounded-xl border ${marketCountdown.isOpen ? "bg-emerald-500/10 border-emerald-500/30" : "bg-red-500/10 border-red-500/30"}`}>
              <div className={`p-1.5 rounded-lg ${marketCountdown.isOpen ? "bg-emerald-500/20" : "bg-red-500/20"}`}>{marketCountdown.isOpen ? <Timer className="h-4 w-4 text-emerald-400" /> : <TimerReset className="h-4 w-4 text-red-400" />}</div>
              <div className="text-center"><p className={`text-[9px] font-semibold uppercase ${marketCountdown.isOpen ? "text-emerald-400" : "text-red-400"}`}>{marketCountdown.label}</p><p className={`text-lg font-mono font-bold ${marketCountdown.isOpen ? "text-emerald-300" : "text-red-300"}`}>{String(marketCountdown.hours).padStart(2, "0")}:{String(marketCountdown.minutes).padStart(2, "0")}:{String(marketCountdown.seconds).padStart(2, "0")}</p></div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <ThemeSwitcher />
              <Select value={selectedExpiry} onValueChange={setExpiry}><SelectTrigger className="w-[220px] t-bg-hover t-border-main t-text-1 text-sm h-9"><SelectValue placeholder={isExpiryLoading ? "Loading..." : "Select Expiry"} /></SelectTrigger><SelectContent className="t-bg-hover t-border-main max-h-60">{expiryDates.map((exp) => <SelectItem key={exp} value={exp}>{formatExpiryDate(exp)}</SelectItem>)}</SelectContent></Select>
              <div className="flex items-center gap-2"><Switch id="auto-refresh" checked={autoRefresh} onCheckedChange={setAutoRefresh} disabled={!isMarketOpen} /><Label htmlFor="auto-refresh" className="text-xs">Auto</Label></div>
              <Select value={String(refreshInterval)} onValueChange={(v) => setRefreshInterval(Number(v))}><SelectTrigger className="w-[90px] t-bg-hover t-border-main text-sm h-9"><SelectValue /></SelectTrigger><SelectContent>{[30, 60, 300, 900].map((seconds) => <SelectItem key={seconds} value={String(seconds)}>{seconds === 30 ? "30s" : seconds === 60 ? "1 min" : seconds === 300 ? "5 min" : "15 min"}</SelectItem>)}</SelectContent></Select>
              {autoRefresh && selectedExpiry && <div className="flex items-center gap-1.5 text-xs font-mono px-3 py-1.5 rounded-lg border"><RefreshCw className="h-3 w-3" /><span>{formatCountdown(countdownDisplay)}</span><span className="text-[9px] opacity-60">next</span></div>}
              <Button variant="outline" size="sm" onClick={() => selectedExpiry && fetchOptionChain(true)} disabled={isLoading || !selectedExpiry} className="t-bg-hover t-border-main text-sm h-9"><RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${isLoading ? "animate-spin" : ""}`} />Refresh</Button>
              {lastUpdated && <span className="text-xs t-text-5 flex items-center gap-1"><Clock className="h-3 w-3" />{lastUpdated}</span>}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-[1800px] mx-auto px-4 py-4 space-y-4">
        {spotPrice > 0 && <div className="flex flex-wrap items-center gap-4 t-bg-muted t-border-main border rounded-lg px-4 py-2.5"><Badge variant="outline">NIFTY</Badge><span className="text-2xl font-bold">{formatPrice(spotPrice)}</span><span className="text-xs">Lot: {LOT_SIZE}</span><span className="text-xs">Expiry: {formatExpiryDate(optionChain?.selectedExpiry || "")}</span><span className="text-xs">DTE: {optionChain?.daysToExpiry || 0} days</span></div>}
        {analysis && <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3"><MetricCard title="PCR" value={analysis.pcr.toFixed(3)} icon={BarChart3} color={analysis.pcr > 1 ? "text-emerald-400" : analysis.pcr < 0.7 ? "text-red-400" : "text-amber-400"} /><MetricCard title="Max Pain" value={String(analysis.maxPain)} icon={Target} color="text-amber-400" /><MetricCard title="CE OI Total" value={formatIndianNumber(analysis.totalCEOI)} icon={TrendingUp} color="text-emerald-400" /><MetricCard title="PE OI Total" value={formatIndianNumber(analysis.totalPEOI)} icon={TrendingDown} color="text-red-400" /><MetricCard title="Support" value={String(analysis.support)} icon={Shield} color="text-emerald-400" /><MetricCard title="Resistance" value={String(analysis.resistance)} icon={AlertTriangle} color="text-red-400" /></div>}

        <Tabs defaultValue="chain" className="space-y-4"><TabsList className="t-bg-card t-border-main border p-1 h-auto flex-wrap"><TabsTrigger value="chain" className="t-text-4 text-sm gap-1.5 py-2"><BarChart3 className="h-4 w-4" />Option Chain</TabsTrigger><TabsTrigger value="oi" className="t-text-4 text-sm gap-1.5 py-2"><Eye className="h-4 w-4" />OI Summary</TabsTrigger><TabsTrigger value="signals" className="t-text-4 text-sm gap-1.5 py-2"><Zap className="h-4 w-4" />Signals</TabsTrigger><TabsTrigger value="oi-chart" className="t-text-4 text-sm gap-1.5 py-2"><Eye className="h-4 w-4" />OI Charts</TabsTrigger><TabsTrigger value="account" className="t-text-4 text-sm gap-1.5 py-2"><Building2 className="h-4 w-4" />Account</TabsTrigger></TabsList><TabsContent value="chain"><OptionChainTable /></TabsContent><TabsContent value="oi"><OISummaryPanel /></TabsContent><TabsContent value="signals"><SignalsPanel /></TabsContent><TabsContent value="oi-chart"><OIAnalysisPanel /></TabsContent><TabsContent value="account"><AccountConnector /></TabsContent></Tabs>
      </main>

      <footer className="t-border-main/50 border-t mt-8 pb-6"><div className="max-w-[1800px] mx-auto px-4 py-4"><p className="text-[10px] t-text-6">For educational use only. Options trading involves substantial risk.</p><p className="text-[9px] t-text-7 text-center mt-3">NSE Option Traders © {new Date().getFullYear()} | Data sourced from NSE India</p></div></footer>
    </div>
  );
}
