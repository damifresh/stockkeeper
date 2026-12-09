// M1 StockKeeper agent + x402 payment flow.
//
// Per-cycle:
//   1. Read the owner's B20 positions (chain) + priced stocks (API).
//   2. checkPolicy — does the owner allow me to act right now?
//   3. decideRebalance — conservative rebalance plan (intent + hash).
//   4. x402Client.pay — pay a small USDC amount for the data we
//      consumed (live or mock; flagged in the UI).
//   5. Return {intent, x402, policyOk} to the caller (the UI).
//
// The agent NEVER signs for the owner. The owner signs two tx from their
// own wallet (UI-driven):
//   a. StockKeeper.payX402(service, usdcWei, txHash)
//   b. StockKeeper.rebalance(usdcWei, intentHash)
//
// The agent wallet (an EOA) is the `agent` address in the contract and
// must have been registered via `register(...)`. Its `payX402` and
// `rebalance` calls are the agent's on-chain actions.

import type { AgentPolicy, PolicyDenied } from './policy';
import { checkPolicy }                          from './policy';
import { X402Client, X402Receipt }              from './x402Client';
import {
  listAllTokenizedStocks,
  TokenizedStockRow,
  normalizeRow,
}                                          from './stockApi';
import { ChainReader, B20Position, ChainId }  from './chainReader';
import { decideRebalance, RebalanceIntent }   from './decide';

export type AgentContext = {
  owner: string;
  agent: string;
  stockkeeperAddr: string;
  chainId: ChainId;
  policy: AgentPolicy;
  x402Client: X402Client;
};

export class Agent {
  constructor(private ctx: AgentContext) {}

  async runOnce(): Promise<{
    intent: RebalanceIntent | null;
    x402: X402Receipt | null;
    policyOk: boolean;
    error?: string;
    positions: Array<{ ticker: string; nav?: number }>;
  }> {
    const { owner, agent, policy, x402Client, chainId } = this.ctx;

    // 1. Off-chain: list B20 stocks (no auth).
    let rows: TokenizedStockRow[] = [];
    try {
      rows = await listAllTokenizedStocks();
    } catch (e) {
      return {
        intent: null, x402: null, policyOk: true,
        error: `tokenized-stocks API failed: ${(e as Error).message}`,
        positions: [],
      };
    }

    // 2. On-chain: read the owner's B20 positions for every priced token
    //    the API reports. (The chain read is the ground truth — if a chain
    //    read fails, we MUST NOT pretend we have a position.)
    const pricedTickers = rows.filter(r => Number(r.nav_price ?? 0) > 0);
    const ownerPositions: Array<{ ticker: string; nav: number; pos: B20Position }> = [];
    const reader = new ChainReader(chainId);
    for (const r of pricedTickers) {
      try {
        const p = await reader.readB20Position(r.contract_address, owner);
        if (p.raw > 0n) ownerPositions.push({
          ticker: r.symbol,
          nav:    Number(r.nav_price ?? 0),
          pos:    p,
        });
      } catch {
        // token not deployed / 0x000 read / owner has 0 → skip
      }
    }

    // 3. checkPolicy before we spend anything.
    //    For the x402 payment: assume we will pay 5 USDC (5_000_000 wei) for
    //    the data we just fetched. The UI shows this in the quote panel.
    try {
      checkPolicy(policy, { kind: 'payX402', usdcWei: 5_000_000 });
    } catch (e) {
      if (e instanceof PolicyDenied)
        return { intent: null, x402: null, policyOk: false, error: e.reason,
                 positions: ownerPositions.map(p => ({ ticker: p.ticker, nav: p.nav })) };
      throw e;
    }

    // 4. If the owner has NO priced B20 positions on-chain, we cannot
    //    compute a real intent. Report that and stop.
    if (ownerPositions.length === 0)
      return {
        intent: null, x402: null, policyOk: true,
        error: 'owner has no priced B20 positions on-chain',
        positions: [],
      };

    // 5. Compute weights: (raw balance) / (total raw across priced positions).
    const totalRaw = ownerPositions.reduce((acc, p) => acc + p.pos.raw, 0n);
    const weights = ownerPositions.map(p => ({
      ticker:      p.ticker,
      nav:         p.nav,
      weightBps:   totalRaw > 0n ? Number((p.pos.raw * 10_000n) / totalRaw) : 0,
    }));

    // 6. Decide.
    const intent = decideRebalance(weights, policy);
    if (!intent)
      return {
        intent: null, x402: null, policyOk: true,
        error: null,
        positions: weights.map(w => ({ ticker: w.ticker, nav: w.nav })),
      };

    // 7. Pay x402 for the data.
    const usdcWei = 5_000_000; // 5 USDC — a standard demo price.
    const x402 = await x402Client.pay(usdcWei, {
      intent_hash:    intent.intentHash,
      settlement_ref: `stockkeeper/${owner}/${agent}`,
    });

    // 8. Return to the UI; the UI drives the owner's wallet to sign:
    //       StockKeeper.payX402(x402 tx's service addr, usdcWei, x402.txHash)
    //       StockKeeper.rebalance(intent.usdcWei, intent.intentHash)
    return {
      intent,
      x402,
      policyOk: true,
      error: null,
      positions: weights.map(w => ({ ticker: w.ticker, nav: w.nav })),
    };
  }
}