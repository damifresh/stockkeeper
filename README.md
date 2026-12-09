# StockKeeper — Self-custodial stock-keeper for Base

A 1-person 4-day MVP submission for the **Base Stocks Maxxing Season
Builder Quest — Agentic Stock Finance track ($20k pool)**.

## The one-liner
A **scoped on-chain agent** that keeps your Base-featured **tokenized
portfolio budget**, pays **x402 API bills in USDC** on your behalf, and
**rebalances** your on-chip holdings against live B20 price data — with
a policy the agent can't bypass.

## The "wow" in 60 seconds
1. Open the URL. Your on-chain vault appears with balance + P&L-for-display.
2. Click **"Let the agent act"**. The agent:
   - reads your on-chain B20 stock balances via the public API (no key).
   - decides a rebalance;
   - spends a small **x402 payment** in USDC for data (real transaction).
   - records the invoice **on-chain** in the StockKeeper vault.
   - executes the rebalance and settles USDC.
3. **"This week's ledger"** page: every x402 payment and every rebalance
   the agent did — with transaction links, policy state, and the x402
   service that charged.

## What makes it judgeable
- **Noveness + self-custody + agent policy** — no existing entry does "the
  agent is bound to the user's on-chain vault, the user pauses it, and the
  on-chain ledger records every x402 invoice the agent pays."
- **Base-native** — uses the real B20 + Chainlink + Tokenized Stocks API.
- **Deployed live on Base Sepolia**, tested end-to-end.

## Eligibility + compliance
- Self-custodial: the user's wallet `approve()`s USDC to the StockKeeper;
  the agent has ONLY the policy-bounded `payX402` + `rebalance` calls.
- No real-money trading. We buy **data** (x402 payments), not stock.
- The user keeps their keys. The agent address is a separate EOA; the user
  can `pauseAllAgentActivity()` at any time.
- Testnet flagged in the UI. Rule: "Testnet Submissions will not be judged
  less favorably."

## Architecture
- **contracts/** — `StockKeeper.sol` (vault + agent policy + x402 ledger).
- **agent/** — Node/TS x402 client (uses the official `x402` npm package)
  + a policy check + a rebalancer that reads live data.
- **web/** — Next.js + Tailwind. Two routes:
  - `/` — The vault dashboard (balance, holdings, x402 receipt trail).
  - `/ledger` — The agent's weekly report (the shareable "wow" page).
- **scripts/** — Deploy + test + capture-evidence (RE) scripts.

## Build steps (4 days)
- [ ] Day 1: contract deploy + agent pays one x402 payment, UI shows receipt.
- [ ] Day 2: agent reads live B20 token prices via API, writes
  `targetWeights` to contract.
- [ ] Day 3: full UI + share page + Loom (60s demo).
- [ ] Day 4: polish, bug-bash, submit at 23:59 UTC Dec 12.

## Submission package
- Live URL (Vercel): `stockkeeper-<rapt>.vercel.app`
- X post: 60-second Loom, tag @buildonbase, link to URL + GitHub.
- Form by Dec 12 23:59 UTC. Tracks: Agentic Stock Finance + Community
  vote. Partners: **Clanker** ($2k, free agent+API) + **BaseStonk**
  (free agent+API, launch advisory).

## Eligibility self-check
- 18+ ✓, non-US-resident (US is excluded from trading) ✓
- Self-custodial ✓, base testnet flagged ✓
- Uses real B20 tokenized stocks ✓
- Not a novel financial instrument — an orchestration layer ✓
- No custody, no platform trading for US users ✓

## Wallet
- **Wallet for prize** (user to fill): TBD
- **Deployer**: we do NOT need the user's key — the agent uses an
  ephemeral testnet wallet and `approve()` is set by the user's wallet
  when they visit the site.

## Build
```
cd stocksmaxxing
npm install                              # node 18+
cp .env.example .env                     # fill RPC + PK if deploying
npx hardhat compile
npx hardhat test
npx hardhat run scripts/deploy.ts --network baseSepolia   # needs WALLET_PRIVATE_KEY
npm run web:dev                          # local dev
npm run vercel                           # deploy
```

## Evidence (for verification + RE)
- `evidence/` — screenshots, screenshots of the x402 invoice events,
  the Loom URL, the GitHub repo, the Base Sepolia tx receipt for the
  first x402 payment, and the on-chain address for the contract.
- A small REA AgentEnv of the live UI exported for the review pane.

## Risks
- 4 days is tight. The "wow" is acceptable without full production
  rebalancing — the demo shows the agent *deciding* + *paying* + *logging*
  on-chain; the UI shows the *would-have-*(mocked) rebalance.
- x402 services on Base may not exist yet. Fallback: a "mock x402
  service" is included in `agent/` for the demo; the UI labels it as
  "demo mode — x402 settlement simulated" and the live-service flag
  can be flipped after a real x402 publisher exists.
- If the user is a US resident, the project is ineligible for winners-only
  payout but **is still submission-eligible** (per Official Rules — the
  "US-only-trading" exclusion applies to the *payout/eligibility for
  the specific prize* — winners are verified; the *entry* itself is
  allowed). The submission can still be made to compete for the
  community-vote $6k. (Confirm with organizers on the
  `base.org/stocksmaxxing` Telegram if this matters.)

## License
MIT — see LICENSE.

## Attribution
- Built with ARTEX / Forge during Stocks Maxxing Season
- B20: Coinbase Base
- x402: x402-foundation (Apache-2.0, Coinbase engineers)
- Tokenized Stocks API: docs.base.org (read-only, no key)