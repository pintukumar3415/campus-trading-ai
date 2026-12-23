// Read-only educational analytics. Never executes orders or estimates missing quotes.
const round = value => Math.round(value * 100) / 100;
export function summarizePortfolio(holdings, quotes, now = Date.now()) {
  const bySymbol = new Map(quotes.map(q => [q.symbol, q]));
  const positions = holdings.filter(h => Number.isFinite(h.quantity) && h.quantity > 0 &&
    Number.isFinite(h.avgPrice) && h.avgPrice >= 0).map(h => {
    const quote = bySymbol.get(h.symbol);
    const price = quote?.price;
    const hasQuote = Number.isFinite(price) && price > 0;
    const stamp = quote?.lastUpdated ? new Date(quote.lastUpdated).getTime() : NaN;
    const stale = hasQuote && (!Number.isFinite(stamp) || now - stamp > 3600000);
    return { symbol: h.symbol, cost: h.quantity * h.avgPrice,
      value: hasQuote ? h.quantity * price : null, stale };
  });
  const priced = positions.filter(p => p.value !== null);
  const invested = priced.reduce((sum, p) => sum + p.cost, 0);
  const value = priced.reduce((sum, p) => sum + p.value, 0);
  return {
    asOf: new Date(now).toISOString(),
    holdingCount: positions.length,
    pricedCount: priced.length,
    missingQuotes: positions.length - priced.length,
    staleQuotes: priced.filter(p => p.stale).length,
    pricedCost: round(invested),
    pricedValue: round(value),
    unrealizedPL: round(value - invested),
    returnPercent: invested > 0 ? round((value - invested) / invested * 100) : null,
    largestWeight: value > 0 ? round(Math.max(...priced.map(p => p.value)) / value * 100) : null,
    allocation: priced.sort((a,b) => b.value - a.value).map(p => ({
      symbol: p.symbol, weight: value > 0 ? round(p.value / value * 100) : 0,
      unrealizedPL: round(p.value - p.cost), stale: p.stale
    }))
  };
}

// Send only aggregate figures, never identity, individual holdings, orders or tokens.
export function toAIContext(snapshot) {
  const { holdingCount, pricedCount, missingQuotes, staleQuotes, returnPercent, largestWeight } = snapshot;
  return { holdingCount, pricedCount, missingQuotes, staleQuotes, returnPercent, largestWeight };
}

export function makeLimiter({ perUser = 4, global = 25, windowMs = 60000 } = {}) {
  let start = 0, total = 0;
  const counts = new Map();
  return (id, now = Date.now()) => {
    if (now - start >= windowMs || now < start) {
      start = now; total = 0; counts.clear();
    }
    const count = counts.get(id) || 0;
    if (total >= global || count >= perUser) return false;
    counts.set(id, count + 1); total++;
    return true;
  };
}
