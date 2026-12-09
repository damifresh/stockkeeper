// M1 policy middleware for the StockKeeper agent.
//
// Every agent action (read, decide, execute) goes through `checkPolicy`.
// The policy is the SOLE source of truth for "may I do this?" — the
// contract enforces independently, but the agent must NOT build expensive
// calls or initiate x402 payments the policy rejects.
//
// Pure and side-effect-free; throws `PolicyDenied` on any violation.

export type AgentPolicy = {
  agent: string;           // EOA address of the agent.
  owner: string;           // EOA address of the owner (token holder).
  paused: boolean;         // owner flip
  expiresAt: number;       // unix ts
  maxRebalancePct: number; // bps (10_000 = 100%)
  maxSpendPerCall: number; // USDC wei cap per x402 / rebalance call
  x402BudgetUsdc: number;  // max total USDC burn (wei)
  x402SpendSoFar: number;  // running sum (wei)
  allowListTickers: string[]; // empty = any ticker
};

export class PolicyDenied extends Error {
  constructor(public reason: string) { super(reason); }
}

export function checkPolicy(
  policy: AgentPolicy,
  action: {
    kind: 'read' | 'payX402' | 'rebalance';
    usdcWei?: number;   // for payX402 / rebalance
    ticker?: string;    // for read (allow-list check)
    now?: number;       // unix ts (default Date.now()/1000)
  },
): void {
  const now = action.now ?? Math.floor(Date.now() / 1000);

  if (policy.paused)  throw new PolicyDenied('agent paused by owner');
  if (now >= policy.expiresAt) throw new PolicyDenied('agent expired');
  if (!policy.agent || !policy.owner) throw new PolicyDenied('incomplete policy');

  switch (action.kind) {
    case 'read':
      if (action.ticker && policy.allowListTickers.length > 0) {
        const t = action.ticker.toUpperCase();
        if (!policy.allowListTickers.some(x => x.toUpperCase() === t))
          throw new PolicyDenied(`ticker not in allowlist: ${action.ticker}`);
      }
      return;

    case 'payX402':
    case 'rebalance': {
      const amt = action.usdcWei ?? 0;
      if (amt <= 0)  throw new PolicyDenied('zero amount');
      if (amt > policy.maxSpendPerCall) throw new PolicyDenied('over per-call cap');
      if (policy.x402SpendSoFar + amt > policy.x402BudgetUsdc) throw new PolicyDenied('over total budget');
      return;
    }

    default:
      throw new PolicyDenied('unknown action');
  }
}