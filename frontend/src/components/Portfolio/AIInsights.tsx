import { useEffect, useState } from "react";
import { BrainCircuit, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiClient } from "@/api/config";

type Snapshot = {
  asOf: string; holdingCount: number; pricedCount: number; missingQuotes: number; staleQuotes: number;
  pricedCost: number; pricedValue: number; unrealizedPL: number; returnPercent: number | null;
  largestWeight: number | null; allocation: { symbol: string; weight: number; unrealizedPL: number; stale: boolean }[];
};
type Mode = "portfolio" | "headline" | "concept";
const money = (value: number) => value.toLocaleString("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
const pct = (value: number | null) => value === null ? "Unavailable" : value.toFixed(2) + "%";
const errorText = (err: unknown) => {
  const e = err as { response?: { data?: { message?: string } } };
  return e.response?.data?.message || "Unable to connect. Please try again.";
};

export default function AIInsights() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<Mode>("portfolio");
  const [question, setQuestion] = useState("");
  const [consent, setConsent] = useState(false);
  const [answer, setAnswer] = useState("");
  const [asking, setAsking] = useState(false);

  async function refresh() {
    setLoading(true); setError("");
    try {
      const { data } = await apiClient.get<{ snapshot: Snapshot; aiEnabled: boolean }>("/insights/portfolio");
      setSnapshot(data.snapshot); setEnabled(data.aiEnabled);
    } catch (err) { setSnapshot(null); setEnabled(false); setError(errorText(err)); }
    finally { setLoading(false); }
  }
  useEffect(() => { void refresh(); }, []);

  async function ask() {
    if (!consent || !question.trim() || asking) return;
    setAsking(true); setAnswer(""); setError("");
    try {
      const { data } = await apiClient.post<{ answer: string }>("/insights/explain", { mode, question, consent });
      setAnswer(data.answer);
    } catch (err) { setError(errorText(err)); }
    finally { setAsking(false); }
  }

  return <section id="ai-insights" className="rounded-xl border border-border bg-card p-4 sm:p-6 space-y-5">
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-3"><BrainCircuit className="h-7 w-7 text-primary" />
        <div><h2 className="text-xl font-semibold">AI Learning Lab</h2><p className="text-sm text-muted-foreground">Paper portfolio analytics and education</p></div>
      </div>
      <Button variant="outline" size="sm" onClick={refresh} disabled={loading}><RefreshCw className="h-4 w-4 mr-2" />Refresh</Button>
    </div>
    {loading && <p role="status" className="text-sm">Loading portfolio analytics…</p>}
    {snapshot && <>
      <p className="text-xs text-muted-foreground">Stored market quotes · Snapshot {new Date(snapshot.asOf).toLocaleString()} · Priced {snapshot.pricedCount}/{snapshot.holdingCount}</p>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[["Priced value", money(snapshot.pricedValue)], ["Unrealized P/L", money(snapshot.unrealizedPL)], ["Priced return", pct(snapshot.returnPercent)], ["Largest holding", pct(snapshot.largestWeight)]].map(([label, value]) =>
          <div key={label} className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="font-semibold break-words">{value}</p></div>)}
      </div>
      {(snapshot.missingQuotes > 0 || snapshot.staleQuotes > 0) && <p className="text-sm text-amber-600 dark:text-amber-400">{snapshot.missingQuotes} missing and {snapshot.staleQuotes} older/undated quotes. Missing positions are excluded from all valuation metrics; older quotes may be inaccurate.</p>}
      {snapshot.allocation.length > 0 && <div className="space-y-2">
        <h3 className="font-medium">Priced holdings allocation</h3>
        {snapshot.allocation.slice(0, 10).map((p, index) => <div key={p.symbol + index} className="space-y-1">
          <div className="flex justify-between text-sm"><span>{p.symbol}{p.stale ? " (older quote)" : ""}</span><span>{p.weight.toFixed(2)}%</span></div>
          <div className="h-2 bg-muted rounded-full overflow-hidden"><div className="h-full bg-primary rounded-full" style={{ width: Math.min(100, Math.max(0, p.weight)) + "%" }} /></div>
        </div>)}
      </div>}
    </>}
    <div className="border-t pt-4 space-y-3">
      <h3 className="font-semibold">Gemini-powered tutor</h3>
      {!enabled && <p className="text-sm text-muted-foreground">AI is currently unavailable or not configured. Analytics do not require an AI key.</p>}
      <label htmlFor="ai-mode" className="block text-sm font-medium">Learning mode</label>
      <select id="ai-mode" className="w-full rounded-md border bg-background p-2" value={mode} disabled={asking} onChange={e => { setMode(e.target.value as Mode); setAnswer(""); setQuestion(""); setConsent(false); }}>
        <option value="portfolio">Explain my simulated portfolio</option><option value="headline">Analyze a pasted news headline</option><option value="concept">Explain a trading concept</option>
      </select>
      <label htmlFor="ai-question" className="block text-sm font-medium">{mode === "headline" ? "Paste a headline" : "Ask a question"}</label>
      <textarea id="ai-question" className="w-full min-h-24 rounded-md border bg-background p-3 text-sm" maxLength={600} value={question} disabled={asking} onChange={e => setQuestion(e.target.value)} placeholder={mode === "portfolio" ? "What does concentration mean for my paper portfolio?" : mode === "headline" ? "Paste a public financial news headline…" : "What is unrealized profit?"} />
      <label className="flex gap-2 items-start text-sm"><input type="checkbox" className="mt-1" checked={consent} onChange={e => setConsent(e.target.checked)} disabled={asking} /><span>I agree to send my question{mode === "portfolio" ? " and aggregate simulation statistics" : ""} to Google Gemini. Do not enter private information.</span></label>
      <Button onClick={ask} disabled={!enabled || !question.trim() || !consent || asking}>{asking ? "Generating…" : "Ask AI tutor"}</Button>
      {answer && <div role="status" className="whitespace-pre-wrap rounded-lg bg-muted p-4 text-sm leading-relaxed">{answer}</div>}
    </div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <p className="text-xs text-muted-foreground">Educational simulation only. AI can be wrong. No trade execution or personalized investment recommendations.</p>
  </section>;
}
