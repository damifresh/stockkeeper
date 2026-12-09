// M1 "decision" engine for the StockKeeper agent.
//
// Reads the owner's B20 holdings (positions + NAV) and emits a
// `RebalanceIntent`:
//
//   {
//     fromTokens: string[],     // tickers to reduce
//     toTokens:   string[],     // tickers to increase
//     usdcWei:    number,       // how much USDC to move (M1: capped below)
//     targetWeights: Record<T, number>,  // bps per token (sums to 10_000)
//     intentHash: string,       // SHA-256 of the (ticker, bps)[] tuple
//     rationale: string         // human-readable
//   }
//
// Heuristic (deliberately conservative — no model risk, no on-chain AMM):
//   "Rebalance drift above DRIFT_THRESHOLD_BPS by moving a fraction of the
//    total toward equal-weight on the touched tokens."
//
// `intentHash` MUST match what `StockKeeper.rebalance(usdcWei, intentHash)`
// stores, so that the on-chain receipt and the off-chain plan are
// cryptographically tied.

import { createHash } from 'crypto';

export type RebalanceIntent = {
  fromTokens: string[];
  toTokens: string[];
  usdcWei: number;
  targetWeights: Record<string, number>;
  intentHash: string;
  rationale: string;
};

const DRIFT_THRESHOLD_BPS  = 200;   // 2.00%
const MAX_PER_REBALANCE_BPS = 1_000; // 10% per call (out of 10_000)
const TOTAL_BPS = 10_000;

export function decideRebalance(
  positions: Array<{ ticker: string; nav: number; weightBps: number }>,
  policy: { x402SpendSoFar: number; x402BudgetUsdc: number; maxRebalancePct: number },
): RebalanceIntent | null {
  // 1. Filter to positions with a NAV price.
  const priced = positions.filter(p => p.nav > 0);
  if (priced.length < 3) return null;   // not enough data to judge

  // 2. Drift vs equal-weight.
  const equalBps = Math.floor(TOTAL_BPS / priced.length);
  const drift = new Map<string, number>();
  for (const p of priced) drift.set(p.ticker, p.weightBps - equalBps);

  // 3. Find tickers drifting above/below the threshold.
  const over  = [...drift.entries()].filter(([, d]) => d  >=  DRIFT_THRESHOLD_BPS);
  const under = [...drift.entries()].filter(([, d]) => d <= -DRIFT_THRESHOLD_BPS);
  if (over.length  === 0) return null;  // nothing to reduce
  if (under.length === 0) return null;  // nothing to increase

  const fromTokens = over.map(([t]) => t);
  const toTokens   = under.map(([t]) => t);

  // 4. How much to move: (avg drift / 2) of total, capped at MAX_PER_REBALANCE.
  const totalUsdcWei = policy.x402BudgetUsdc;   // treat budget as the proxy for total
  if (totalUsdcWei <= 0) return null;
  const maxMovePct = Math.min(
    policy.maxRebalancePct / TOTAL_BPS,
    MAX_PER_REBALANCE_BPS / TOTAL_BPS
  );
  const observedPct = Math.max(...[...drift.values()].map(Math.abs)) / TOTAL_BPS;
  const movePct = Math.min(maxMovePct, observedPct / 2);
  const usdcWei = Math.floor(totalUsdcWei * movePct);
  if (usdcWei <= 0) return null;

  // 5. Target weights: equal for touched tokens; hold for the rest.
  const targetWeights: Record<string, number> = {};
  for (const p of positions) targetWeights[p.ticker] = p.weightBps;
  for (const t of [...new Set([...fromTokens, ...toTokens])]) targetWeights[t] = equalBps;

  // 6. Hash the (ticker, bps)[] tuple — the on-chain "receipt".
  const tuple = Object.entries(targetWeights)
    .sort(([a], [b]) => a.localeCompare(b));
  const intentHash = '0x' + createHash('sha256')
    .update(tuple.map(([t, b]) => `${t}:${b}`).join('|'))
    .digest('hex');

  return {
    fromTokens,
    toTokens,
    usdcWei,
    targetWeights,
    intentHash,
    rationale: `Reduce ${fromTokens.join(', ')} → increase ${toTokens.join(', ')}. ` +
               `Move ${(movePct * 100).toFixed(2)}% of total ` +
               `(drift ≥ ${DRIFT_THRESHOLD_BPS / 100}%, cap ${maxMovePct * 100}%)`,
  };
}